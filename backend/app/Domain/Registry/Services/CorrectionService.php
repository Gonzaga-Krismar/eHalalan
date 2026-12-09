<?php

namespace App\Domain\Registry\Services;

use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Models\Election;
use App\Models\User;
use App\Models\Voter;
use App\Models\VoterCorrection;
use Illuminate\Support\Facades\DB;

/** Voter list corrections (FR-16, FR-17, A.8). After the freeze, only the Chief Commissioner can approve. */
class CorrectionService
{
    public const FIELDS = ['full_name', 'college', 'program', 'year_level', 'enrollment_status'];

    public function frozen(): bool
    {
        return (bool) Election::current()?->isFrozen();
    }

    public function create(array $data): VoterCorrection
    {
        $frozen = $this->frozen();
        $correction = VoterCorrection::query()->create($data + [
            'requires_chief_approval' => $frozen,
            'status' => $frozen ? 'needs_approval' : 'pending',
        ]);
        Audit::log("Voter correction requested for {$correction->student_id} ({$correction->change_type})", 'registry', $correction);

        return $correction;
    }

    /** Student request: changes = [field => new value]. */
    public function request(Voter $voter, array $changes, ?string $note, ?string $evidencePath): VoterCorrection
    {
        $diff = [];
        foreach (array_intersect_key($changes, array_flip(self::FIELDS)) as $field => $to) {
            if ($to !== null && (string) $voter->{$field} !== (string) $to) {
                $diff[$field] = ['from' => $voter->{$field}, 'to' => $to];
            }
        }
        if (! $diff && empty($changes['remove'])) {
            throw new DomainError('no_changes', 'Nothing to change. Edit at least one field.', 422);
        }

        return $this->create([
            'student_id' => $voter->student_id,
            'change_type' => empty($changes['remove']) ? 'update' : 'remove',
            'changes' => $diff,
            'source' => 'student_request',
            'note' => $note,
            'evidence_path' => $evidencePath,
        ]);
    }

    public function approve(VoterCorrection $c, User $by, ?string $note = null): VoterCorrection
    {
        $this->assertReviewable($c, $by);

        return DB::transaction(function () use ($c, $by, $note) {
            $this->apply($c);
            $c->update(['status' => 'applied', 'reviewed_by' => $by->id, 'reviewed_at' => now(), 'review_note' => $note, 'applied_at' => now()]);
            Audit::log("Approved and applied voter correction for {$c->student_id}", 'registry', $c);

            return $c;
        });
    }

    public function reject(VoterCorrection $c, User $by, string $note): VoterCorrection
    {
        $this->assertReviewable($c, $by);
        $c->update(['status' => 'rejected', 'reviewed_by' => $by->id, 'reviewed_at' => now(), 'review_note' => $note]);
        Audit::log("Rejected voter correction for {$c->student_id}: {$note}", 'registry', $c);

        return $c;
    }

    private function assertReviewable(VoterCorrection $c, User $by): void
    {
        Election::current()?->assertBallotUnlocked();
        if (! in_array($c->status, ['pending', 'needs_approval'], true)) {
            throw new DomainError('invalid_state', 'This correction was already decided.', 409);
        }
        if (($c->requires_chief_approval || $this->frozen()) && ! $by->can('registry.corrections.frozen')) {
            throw new DomainError('chief_required', 'The voter list is frozen. Only the Chief Commissioner can approve changes now.', 403);
        }
        if ($by->hasRole('college_rep')) {
            $college = $c->voter?->college ?? ($c->changes['college']['to'] ?? $c->changes['college'] ?? null);
            if ($college !== $by->college) {
                throw new DomainError('wrong_college', 'This correction belongs to another college.', 403);
            }
        }
    }

    private function apply(VoterCorrection $c): void
    {
        match ($c->change_type) {
            'add' => Voter::query()->updateOrCreate(['student_id' => $c->student_id], array_intersect_key($c->changes, array_flip(self::FIELDS)) + ['removed_at' => null]),
            'remove' => Voter::query()->whereKey($c->student_id)->update(['removed_at' => now()]),
            default => Voter::query()->whereKey($c->student_id)->update(array_map(fn ($v) => $v['to'], $c->changes)),
        };
    }
}

<?php

namespace App\Domain\Voting\Services;

use App\Domain\Shared\Enums\ElectionStatus;
use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Models\BallotSelection;
use App\Models\Election;
use App\Models\LiveTallySnapshot;
use App\Models\User;
use App\Models\VotingApprovalRequest;
use App\Models\VotingControlEvent;
use App\Notifications\PlainNotice;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;

class LiveTally
{
    public function requestEnable(Election $election, User $by, string $reason): VotingApprovalRequest
    {
        $this->assertCanPublish($by);
        if ($election->status !== ElectionStatus::Open || $election->recovery_mode) {
            throw new DomainError('invalid_state', 'Live tally can only be requested while voting is open.', 409);
        }

        return DB::transaction(function () use ($election, $by, $reason) {
            $locked = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            if ($locked->live_tally_status !== 'off') {
                throw new DomainError('invalid_state', 'Live tally is already on or has a pending approval.', 409);
            }

            $request = VotingApprovalRequest::query()->create([
                'election_id' => $locked->id,
                'action' => 'live_tally',
                'reason' => $reason,
                'requested_by' => $by->id,
                'status' => 'pending',
                'requested_at' => now(),
            ]);
            $locked->update(['live_tally_status' => 'pending']);
            $this->log($locked, 'live_tally_requested', $reason, $by);
            DB::afterCommit(fn () => $this->notifyApprovers($by, 'Live tally approval needed', $locked));

            return $request;
        });
    }

    public function approveEnable(Election $election, User $by): VotingApprovalRequest
    {
        $this->assertCanPublish($by);

        return DB::transaction(function () use ($election, $by) {
            $locked = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            $request = VotingApprovalRequest::query()
                ->where('election_id', $locked->id)
                ->where('action', 'live_tally')
                ->where('status', 'pending')
                ->lockForUpdate()
                ->first();
            if (! $request) {
                throw new DomainError('not_found', 'There is no live tally request waiting for approval.', 404);
            }
            if ($request->requested_by === $by->id) {
                throw new DomainError('same_person', 'A different authorized person must approve the live tally.', 409);
            }
            if ($locked->status !== ElectionStatus::Open || $locked->recovery_mode) {
                throw new DomainError('invalid_state', 'Live tally cannot be enabled unless voting is open.', 409);
            }

            $mapping = $this->makeMapping($locked);
            $locked->update([
                'live_tally_status' => 'on',
                'live_tally_mapping' => Crypt::encryptString(json_encode($mapping, JSON_THROW_ON_ERROR)),
            ]);
            $request->update(['status' => 'approved', 'approved_by' => $by->id, 'approved_at' => now()]);
            $this->log($locked, 'live_tally_enabled', $request->reason, $by);
            $this->refresh($locked);

            return $request->fresh();
        });
    }

    public function cancelRequest(Election $election, User $by): void
    {
        $this->assertCanPublish($by);
        DB::transaction(function () use ($election, $by) {
            $locked = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            $request = VotingApprovalRequest::query()
                ->where('election_id', $locked->id)
                ->where('action', 'live_tally')
                ->where('status', 'pending')
                ->lockForUpdate()
                ->first();
            if (! $request) {
                throw new DomainError('not_found', 'There is no live tally request to cancel.', 404);
            }

            $request->update(['status' => 'cancelled']);
            $locked->update(['live_tally_status' => 'off']);
            $this->log($locked, 'live_tally_request_cancelled', $request->reason, $by);
        });
    }

    public function changeState(Election $election, User $by, string $action, string $reason): void
    {
        $this->assertCanPublish($by);
        if ($election->recovery_mode || ! in_array($election->status, [ElectionStatus::Open, ElectionStatus::Paused], true)) {
            throw new DomainError('invalid_state', 'Live tally controls are unavailable outside active voting.', 409);
        }
        $next = match ($action) {
            'pause' => 'paused',
            'resume' => 'on',
            'off' => 'off',
            default => throw new DomainError('unknown_action', 'Unknown live tally action.', 422),
        };
        DB::transaction(function () use ($election, $by, $action, $next, $reason) {
            $locked = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            $allowed = match ($action) {
                'pause' => ['on'],
                'resume' => ['paused'],
                'off' => ['on', 'paused'],
            };
            if ($locked->recovery_mode
                || ! in_array($locked->status, [ElectionStatus::Open, ElectionStatus::Paused], true)
                || ($action === 'resume' && $locked->status !== ElectionStatus::Open)
                || ! in_array($locked->live_tally_status, $allowed, true)) {
                throw new DomainError('invalid_state', 'This live tally action is not available in its current state.', 409);
            }
            $locked->update([
                'live_tally_status' => $next,
                'live_tally_paused_reason' => $action === 'pause' ? $reason : null,
                'live_tally_mapping' => $action === 'off' ? null : $locked->live_tally_mapping,
            ]);
            $this->log($locked, 'live_tally_'.$action, $reason, $by);
        });
        if ($action === 'resume') {
            $this->refresh($election->fresh());
        }
    }

    public function refreshIfDue(Election $election): void
    {
        if ($election->live_tally_status !== 'on' || $election->recovery_mode || $election->status !== ElectionStatus::Open) {
            return;
        }
        $lastRefresh = LiveTallySnapshot::query()->where('election_id', $election->id)->value('refreshed_at');
        if ($lastRefresh && now()->lt(Carbon::parse($lastRefresh)->addMinutes(30))) {
            return;
        }

        $this->refresh($election);
    }

    public function refresh(Election $election): void
    {
        if (! $election->live_tally_mapping) {
            throw new DomainError('mapping_missing', 'Live tally labels are unavailable; switch the tally off and request it again.', 503);
        }
        $mapping = json_decode(Crypt::decryptString($election->live_tally_mapping), true, flags: JSON_THROW_ON_ERROR);
        $candidateIds = collect($mapping)->flatMap(fn (array $position) => array_keys($position['labels']))->values();
        $counts = $candidateIds->isEmpty() ? collect() : BallotSelection::query()
            ->join('ballots', 'ballots.id', '=', 'ballot_selections.ballot_id')
            ->where('ballots.election_id', $election->id)
            ->whereIn('ballot_selections.candidate_id', $candidateIds)
            ->selectRaw('ballot_selections.candidate_id, COUNT(*) AS votes')
            ->groupBy('ballot_selections.candidate_id')
            ->pluck('votes', 'candidate_id');
        $positions = collect($mapping)->map(function (array $position) use ($counts) {
            $candidates = collect($position['labels'])->map(fn (string $label, string $candidateId) => [
                'label' => $label,
                'votes' => (int) ($counts[$candidateId] ?? 0),
            ])->sortBy(fn (array $candidate) => (int) Str::after($candidate['label'], 'Candidate '))->values();

            return ['position' => $position['title'], 'candidates' => $candidates];
        })->values()->all();
        LiveTallySnapshot::query()->updateOrCreate(
            ['election_id' => $election->id],
            ['snapshot' => ['positions' => $positions], 'refreshed_at' => now()],
        );
    }

    public function publicState(Election $election): array
    {
        $snapshot = LiveTallySnapshot::query()->where('election_id', $election->id)->first();
        $status = match (true) {
            $election->recovery_mode => 'recovery',
            $election->status === ElectionStatus::Closed && $election->live_tally_status !== 'off' => 'frozen',
            $election->status === ElectionStatus::Paused && $election->live_tally_status === 'on' => 'paused',
            default => $election->live_tally_status,
        };

        return [
            'status' => $status,
            'positions' => in_array($status, ['on', 'frozen'], true) ? ($snapshot?->snapshot['positions'] ?? []) : [],
            'updatedAt' => $snapshot?->refreshed_at?->toIso8601String(),
            'pausedReason' => $status === 'paused' ? ($election->live_tally_paused_reason ?? 'All voting is suspended.') : null,
        ];
    }

    public function freeze(Election $election): void
    {
        if (in_array($election->live_tally_status, ['on', 'paused'], true)) {
            $election->update(['live_tally_status' => 'frozen']);
            $this->log($election, 'live_tally_frozen', 'Voting closed; last snapshot retained.', null);
        } elseif ($election->live_tally_status === 'pending') {
            VotingApprovalRequest::query()
                ->where('election_id', $election->id)
                ->where('action', 'live_tally')
                ->where('status', 'pending')
                ->update(['status' => 'cancelled']);
            $election->update(['live_tally_status' => 'off']);
            $this->log($election, 'live_tally_request_cancelled', 'Voting closed before approval.', null);
        }
    }

    private function makeMapping(Election $election): array
    {
        return $election->positions()->withCount(['candidates as qualified_count' => fn ($q) => $q->where('status', 'qualified')])->get()
            ->filter(fn ($position) => $position->qualified_count > 1)
            ->mapWithKeys(function ($position) {
                $ids = $position->candidates()->where('status', 'qualified')->pluck('id')->all();
                for ($index = count($ids) - 1; $index > 0; $index--) {
                    $other = random_int(0, $index);
                    [$ids[$index], $ids[$other]] = [$ids[$other], $ids[$index]];
                }
                $labels = [];
                foreach ($ids as $index => $candidateId) {
                    $labels[$candidateId] = 'Candidate '.($index + 1);
                }

                return [$position->id => [
                    'title' => $position->college ? $position->title.', '.$position->college : $position->title,
                    'labels' => $labels,
                ]];
            })->all();
    }

    private function assertCanPublish(User $user): void
    {
        if (! $user->can('tally.publish')) {
            throw new DomainError('forbidden', 'You are not authorized to manage the live tally.', 403);
        }
    }

    private function notifyApprovers(User $by, string $subject, Election $election): void
    {
        $approvers = User::query()->where('is_active', true)->get()->filter(fn (User $user) => $user->can('tally.publish') && $user->id !== $by->id);
        if ($approvers->isNotEmpty()) {
            Notification::send($approvers, new PlainNotice($subject, ['A live tally approval is waiting for '.$election->name.'. Sign in to review the request.']));
        }
    }

    private function log(Election $election, string $action, string $reason, ?User $by): void
    {
        VotingControlEvent::query()->create([
            'election_id' => $election->id,
            'action' => $action,
            'reason' => $reason,
            'actor_id' => $by?->id,
            'actor_label' => $by?->auditLabel() ?? 'System',
            'created_at' => now(),
        ]);
        Audit::log($action.', '.$reason, 'voting', $election, 'success', [], $by);
    }
}

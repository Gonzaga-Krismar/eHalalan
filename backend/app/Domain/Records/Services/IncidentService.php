<?php

namespace App\Domain\Records\Services;

use App\Domain\Shared\Enums\CandidateStatus;
use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Domain\Tally\Services\CanvassService;
use App\Models\Candidate;
use App\Models\DueProcessStep;
use App\Models\Election;
use App\Models\Incident;
use App\Models\Sanction;
use App\Models\User;
use App\Models\Voter;

/** Complaints, recount motions, offenses and technical incidents (FR-39, FR-40, A.21). */
class IncidentService
{
    public function __construct(private CanvassService $canvass) {}

    public function withinWindow(Election $election): bool
    {
        $end = $election->complaintWindowEndsAt();

        return $end !== null && now()->between($election->results_published_at, $end);
    }

    public function file(array $data, User|Voter $by): Incident
    {
        $election = isset($data['election_id']) ? Election::query()->find($data['election_id']) : Election::current();
        $timed = in_array($data['type'], ['complaint', 'recount_motion'], true);
        $within = $timed && $election ? $this->withinWindow($election) : null;
        if ($by instanceof Voter && (! $timed || ! $within)) {
            throw new DomainError('window_closed', 'Complaints and recount motions can be filed only within 24 hours after results are announced.', 403);
        }
        $incident = Incident::query()->create([
            'election_id' => $election?->id,
            'type' => $data['type'],
            'subject' => $data['subject'],
            'description' => $data['description'] ?? null,
            'respondent_type' => $data['respondent_type'] ?? null,
            'respondent_id' => $data['respondent_id'] ?? null,
            'position_id' => $data['position_id'] ?? null,
            'component' => $data['component'] ?? null,
            'cause' => $data['cause'] ?? null,
            'recovery_steps' => $data['recovery_steps'] ?? null,
            'occurred_at' => $data['occurred_at'] ?? null,
            'reported_by_type' => $by instanceof Voter ? 'voter' : 'staff',
            'reported_by_id' => $by->getKey(),
            'filed_at' => now(),
            'within_deadline' => $within,
        ]);
        Audit::log('Logged '.strtolower(Incident::TYPES[$incident->type])." \"{$incident->subject}\"", 'records', $incident, 'success', [], $by);

        return $incident;
    }

    public function completeStep(Incident $incident, string $step, User $by, ?string $note): Incident
    {
        $order = array_keys(Incident::DUE_PROCESS);
        $done = $incident->steps()->pluck('step')->all();
        $next = $order[count($done)] ?? null;
        if ($step !== $next) {
            throw new DomainError('out_of_order', $next ? 'Complete "'.Incident::DUE_PROCESS[$next].'" first.' : 'All due process steps are done.', 409);
        }
        DueProcessStep::query()->create(['incident_id' => $incident->id, 'step' => $step, 'completed_at' => now(), 'completed_by' => $by->id, 'note' => $note]);
        if ($incident->status === 'open') {
            $incident->update(['status' => 'due_process']);
        }
        Audit::log('Due process: '.Incident::DUE_PROCESS[$step]." ({$incident->subject})", 'records', $incident, 'success', [], $by);

        return $incident;
    }

    /** Minor offenses already sanctioned for this respondent (party, or the candidate when independent). */
    public function minorOffenseCount(Incident $incident): int
    {
        if (! $incident->respondent_id) {
            return 0;
        }
        $col = $incident->respondent_type === 'party' ? 'party_id' : 'candidate_id';

        return Sanction::query()->where($col, $incident->respondent_id)->where('offense_level', 'minor')->count();
    }

    /** Record ELECOM's decision. Offenses need all three Art. VI §7 steps first. The 3rd minor offense disqualifies. */
    public function decide(Incident $incident, string $outcome, string $decision, User $by): Incident
    {
        if (in_array($incident->status, ['resolved', 'sanctioned', 'dismissed'], true)) {
            throw new DomainError('invalid_state', 'This case is already decided.', 409);
        }
        if ($incident->isOffense() && $incident->steps()->count() < count(Incident::DUE_PROCESS)) {
            throw new DomainError('due_process_incomplete', 'Complete all three due process steps (Art. VI §7) before recording a decision.', 409);
        }

        if ($outcome === 'sanction') {
            if (! $incident->isOffense() || ! $incident->respondent_id) {
                throw new DomainError('invalid_outcome', 'Only an offense with a respondent can be sanctioned.', 422);
            }
            $level = $incident->type === 'grave_offense' ? 'grave' : 'minor';
            $number = $level === 'minor' ? $this->minorOffenseCount($incident) + 1 : 1;
            $disqualified = $level === 'grave' || $number >= 3;
            Sanction::query()->create([
                'incident_id' => $incident->id,
                'party_id' => $incident->respondent_type === 'party' ? $incident->respondent_id : null,
                'candidate_id' => $incident->respondent_type === 'candidate' ? $incident->respondent_id : null,
                'offense_level' => $level,
                'offense_number' => $number,
                'decision' => $decision,
                'disqualified' => $disqualified,
                'decided_by' => $by->id,
                'created_at' => now(),
            ]);
            if ($disqualified && $incident->respondent_type === 'candidate') {
                Candidate::query()->whereKey($incident->respondent_id)->update(['status' => CandidateStatus::Rejected, 'reviewer_remarks' => 'Disqualified: '.$decision]);
            }
            $incident->update(['status' => 'sanctioned', 'resolution' => $decision, 'resolved_at' => now()]);
            Audit::log("Recorded ELECOM decision: {$level} offense #{$number}".($disqualified ? ', disqualification' : ''), 'records', $incident, 'success', [], $by);
        } else {
            $incident->update(['status' => $outcome === 'dismiss' ? 'dismissed' : 'resolved', 'resolution' => $decision, 'resolved_at' => now()]);
            Audit::log('Recorded ELECOM decision ('.($outcome === 'dismiss' ? 'dismissed' : 'resolved').')', 'records', $incident, 'success', [], $by);
        }

        return $incident;
    }

    public function recount(Incident $incident, User $by): array
    {
        if (! $incident->election) {
            throw new DomainError('no_election', 'This case is not linked to an election.', 422);
        }
        $result = $this->canvass->recount($incident->election);
        $summary = ! $result['certified_found'] ? 'Recount run, but no certified report exists yet.'
            : ($result['matches'] ? 'Recount matches the certified report.' : count($result['differences']).' differences from the certified report.');
        $incident->update(['resolution' => trim(($incident->resolution ? $incident->resolution."\n" : '').$summary)]);
        Audit::log("Ran recount: {$summary}", 'tally', $incident, $result['matches'] ? 'success' : 'failed', ['differences' => count($result['differences'])], $by);

        return $result + ['summary' => $summary];
    }
}

<?php

namespace App\Domain\Voting\Services;

use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Domain\Shared\Services\CodeService;
use App\Models\Election;
use App\Models\Incident;
use App\Models\KioskDevice;
use App\Models\LoginCode;
use App\Models\Setting;
use App\Models\User;
use App\Models\Voter;

/** On-site voting (FR-22): officer checks the CMU ID, issues a single-use code; the kiosk redeems it. */
class OnsiteCodes
{
    public function __construct(private CodeService $codes) {}

    public function lookup(User $officer, Election $election, string $studentId): Voter
    {
        $this->assertAssignedOfficer($officer);
        $voter = Voter::query()->find(strtoupper(trim($studentId)));
        if (! $voter || ! $voter->isEligible()) {
            throw new DomainError('not_eligible', 'This student ID is not on the approved voter list.', 404);
        }
        if ($officer->college !== $voter->college) {
            throw new DomainError('wrong_polling_place', "This student votes at the {$voter->college} polling place.", 403);
        }

        return $voter;
    }

    /** @return array{0: LoginCode, 1: string} */
    public function issue(User $officer, Election $election, string $studentId): array
    {
        $this->assertNotRecovering($election);
        $voter = $this->lookup($officer, $election, $studentId);
        if (! $election->channelOpen('onsite', $voter->college)) {
            throw new DomainError('voting_closed', 'On-site voting is not open at this polling place right now.', 403);
        }
        if ($voter->hasVoted($election)) {
            Audit::log("On-site code refused, {$voter->student_id} already voted", 'voting', $voter, 'rejected');
            throw new DomainError('already_voted', 'This student has already voted.', 409);
        }

        [$record, $code] = $this->codes->issue('voter', $voter->student_id, 'onsite_voting', (int) Setting::get('onsite_code_ttl_minutes', 5), $officer->id, $election->id);
        Audit::log("Issued on-site code to {$voter->student_id}", 'voting', $voter);

        return [$record, $code];
    }

    public function cancel(User $officer, LoginCode $code): void
    {
        $this->assertAssignedOfficer($officer);
        if ($code->issued_by !== $officer->id && ! $officer->can('voting.control')) {
            throw new DomainError('forbidden', 'You can only cancel codes you issued.', 403);
        }
        if ($code->displayStatus() !== 'waiting') {
            throw new DomainError('not_waiting', 'Only a waiting code can be cancelled.', 409);
        }
        $code->update(['status' => 'cancelled']);
        Audit::log("Cancelled on-site code for {$code->owner_id}", 'voting');
    }

    public function reportMismatch(User $officer, Election $election, string $studentId, string $details): Incident
    {
        $this->assertAssignedOfficer($officer);
        $incident = Incident::query()->create([
            'election_id' => $election->id,
            'type' => 'technical_incident',
            'subject' => "Voter record mismatch at {$officer->college} polling place",
            'description' => "Student ID {$studentId}: {$details}",
            'component' => 'Voter registry',
            'reported_by_type' => 'staff',
            'reported_by_id' => $officer->id,
            'filed_at' => now(),
            'occurred_at' => now(),
        ]);
        Audit::log('Reported a voter record mismatch', 'voting', $incident);

        return $incident;
    }

    /** Kiosk side: student enters ID + code. Returns the voter to sign in for this one ballot. */
    public function redeem(KioskDevice $device, Election $election, string $studentId, string $code): Voter
    {
        $this->assertNotRecovering($election);
        if (! $election->channelOpen('onsite', $device->college)) {
            throw new DomainError('voting_closed', 'On-site voting is not open right now.', 403);
        }
        $voter = Voter::query()->find(strtoupper(trim($studentId)));
        // A kiosk serves only its own polling place, and only codes issued for this election.
        // One message for every failure, so the kiosk cannot be used to discover valid student IDs.
        $result = $voter && $voter->college === $device->college
            ? $this->codes->verify('voter', $voter->student_id, 'onsite_voting', $code, $election->id)
            : 'invalid';
        if ($result !== 'ok') {
            Audit::log('On-site code rejected at kiosk '.$device->name, 'voting', null, 'rejected', ['reason' => $result]);
            throw new DomainError('invalid_code', 'The student ID or code is not right, or the code expired. Check it, or ask the polling officer for a new code.', 401);
        }
        if ($voter->hasVoted($election)) {
            throw new DomainError('already_voted', 'This student has already voted.', 409);
        }
        Audit::log('On-site ballot started at kiosk '.$device->name, 'voting', null, 'success', [], $voter);

        return $voter;
    }

    private function assertNotRecovering(Election $election): void
    {
        if ($election->recovery_mode) {
            throw new DomainError('recovery', 'On-site voting is temporarily closed while the election is in recovery mode.', 423);
        }
    }

    private function assertAssignedOfficer(User $officer): void
    {
        if (! $officer->is_active || ! $officer->hasRole('polling_officer') || ! $officer->college) {
            throw new DomainError('unassigned_officer', 'An active, assigned polling officer is required for this action.', 403);
        }
    }
}

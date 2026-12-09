<?php

namespace App\Domain\Voting\Services;

use App\Domain\Shared\Enums\ElectionStatus;
use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Models\BallotUnlockRequest;
use App\Models\Election;
use App\Models\ElectionReadinessCheck;
use App\Models\User;
use App\Models\VoterImport;
use Illuminate\Support\Facades\DB;

class BallotLock
{
    public function lock(Election $election, User $by): Election
    {
        $this->assertCanManage($by);

        return DB::transaction(function () use ($election, $by) {
            $election = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            $this->assertBeforeVoting($election);
            if ($election->isBallotLocked()) {
                throw new DomainError('already_locked', 'The ballot is already locked.', 409);
            }
            if (VoterImport::query()->whereIn('status', ['processing'])->exists()) {
                throw new DomainError('import_processing', 'Wait for voter-list imports to finish before locking the ballot.', 409);
            }

            $election->update(['ballot_locked_at' => now(), 'ballot_locked_by' => $by->id]);
            Audit::log('Locked ballot configuration', 'voting', $election, 'success', [], $by);

            return $election->fresh();
        });
    }

    public function requestUnlock(Election $election, User $by, string $reason): BallotUnlockRequest
    {
        $this->assertCanApprove($by);
        $reason = trim($reason);
        if (mb_strlen($reason) < 10) {
            throw new DomainError('reason_too_short', 'Give a reason of at least 10 characters.', 422);
        }

        return DB::transaction(function () use ($election, $by, $reason) {
            $election = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            $this->assertBeforeVoting($election);
            if (! $election->isBallotLocked()) {
                throw new DomainError('not_locked', 'The ballot is not locked.', 409);
            }
            if (BallotUnlockRequest::query()->where('election_id', $election->id)->where('status', 'pending')->exists()) {
                throw new DomainError('pending_request', 'An unlock request is already waiting.', 409);
            }

            $request = BallotUnlockRequest::query()->create([
                'election_id' => $election->id,
                'requested_by' => $by->id,
                'reason' => $reason,
                'requested_at' => now(),
                'status' => 'pending',
            ]);
            Audit::log('Requested ballot unlock: '.$reason, 'voting', $request, 'success', ['election_id' => $election->id], $by);

            return $request;
        });
    }

    public function approveUnlock(Election $election, User $by): BallotUnlockRequest
    {
        $this->assertCanApprove($by);

        return DB::transaction(function () use ($election, $by) {
            $election = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            $this->assertBeforeVoting($election);
            $request = BallotUnlockRequest::query()
                ->where('election_id', $election->id)
                ->where('status', 'pending')
                ->lockForUpdate()
                ->first();

            if (! $request) {
                throw new DomainError('no_request', 'There is no unlock request waiting.', 409);
            }
            if ($request->requested_by === $by->id) {
                throw new DomainError('same_person', 'A different authorized staff member must approve this request.', 409);
            }
            if (! $election->isBallotLocked()) {
                throw new DomainError('not_locked', 'The ballot is not locked.', 409);
            }

            $election->update(['ballot_locked_at' => null, 'ballot_locked_by' => null]);
            $request->update(['status' => 'approved', 'approved_by' => $by->id, 'approved_at' => now()]);
            ElectionReadinessCheck::query()->where('election_id', $election->id)->where('key', 'test_ballot')->delete();
            Audit::log('Approved ballot unlock requested by '.$request->requester?->auditLabel().': '.$request->reason, 'voting', $request, 'success', ['election_id' => $election->id], $by);

            return $request->fresh();
        });
    }

    public function cancelUnlock(Election $election, User $by): BallotUnlockRequest
    {
        $this->assertCanApprove($by);

        return DB::transaction(function () use ($election, $by) {
            $election = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            $request = BallotUnlockRequest::query()
                ->where('election_id', $election->id)
                ->where('status', 'pending')
                ->lockForUpdate()
                ->first();

            if (! $request) {
                throw new DomainError('no_request', 'There is no unlock request waiting.', 409);
            }

            $request->update(['status' => 'cancelled', 'cancelled_by' => $by->id, 'cancelled_at' => now()]);
            Audit::log('Cancelled ballot unlock request: '.$request->reason, 'voting', $request, 'success', ['election_id' => $election->id], $by);

            return $request->fresh();
        });
    }

    private function assertBeforeVoting(Election $election): void
    {
        if ($election->status !== ElectionStatus::Draft) {
            throw new DomainError('voting_opened', 'The ballot cannot be unlocked after voting has opened.', 423);
        }
    }

    private function assertCanManage(User $user): void
    {
        if (! $user->can('voting.manage') || $user->hasAnyRole(['college_rep', 'polling_officer'])) {
            throw new DomainError('forbidden', 'You are not authorized to lock this ballot.', 403);
        }
    }

    private function assertCanApprove(User $user): void
    {
        if (! $user->can('voting.approve') || ! $user->can('voting.control') || $user->hasAnyRole(['college_rep', 'polling_officer'])) {
            throw new DomainError('forbidden', 'You are not authorized to approve ballot unlocks.', 403);
        }
    }
}

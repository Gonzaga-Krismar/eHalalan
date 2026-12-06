<?php

namespace App\Domain\Voting\Services;

use App\Domain\Shared\Enums\ElectionStatus;
use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Models\Election;
use App\Models\User;
use App\Models\VotingApprovalRequest;
use App\Models\VotingControlEvent;
use App\Notifications\PlainNotice;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

class VotingRecovery
{
    public function __construct(private LiveTally $liveTally) {}

    public function start(Election $election, User $by, string $reason): void
    {
        if (! $by->can('voting.control.critical')) {
            throw new DomainError('forbidden', 'Only the Chief Commissioner can start recovery mode.', 403);
        }

        DB::transaction(function () use ($election, $by, $reason) {
            $locked = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            if ($locked->recovery_mode || ! in_array($locked->status, [ElectionStatus::Open, ElectionStatus::Paused], true)) {
                throw new DomainError('invalid_state', 'Recovery mode can only start during open or paused voting.', 409);
            }
            $locked->update([
                'recovery_mode' => true,
                'recovery_previous_state' => [
                    'status' => $locked->status->value,
                    'online_enabled' => $locked->online_enabled,
                    'onsite_enabled' => $locked->onsite_enabled,
                    'live_tally_status' => $locked->live_tally_status,
                ],
                'recovery_started_at' => now(),
                'recovery_started_by' => $by->id,
                'status' => ElectionStatus::Paused,
                'online_enabled' => false,
                'onsite_enabled' => false,
            ]);
            if ($locked->live_tally_status === 'pending') {
                VotingApprovalRequest::query()
                    ->where('election_id', $locked->id)
                    ->where('action', 'live_tally')
                    ->where('status', 'pending')
                    ->update(['status' => 'cancelled']);
                $locked->update(['live_tally_status' => 'off']);
                $this->event($locked, 'live_tally_request_cancelled', 'Cancelled because recovery mode started.', $by);
            }
            $this->event($locked, 'recovery_started', $reason, $by);
        });
    }

    public function requestReopen(Election $election, User $by, string $reason): VotingApprovalRequest
    {
        $this->assertController($by);

        return DB::transaction(function () use ($election, $by, $reason) {
            $locked = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            if (! $locked->recovery_mode) {
                throw new DomainError('not_in_recovery', 'Voting is not in recovery mode.', 409);
            }
            if (now()->lt($locked->start_at) || now()->gte($locked->end_at)) {
                throw new DomainError('not_in_voting_stage', 'Voting can only reopen within the scheduled voting period.', 409);
            }
            if ($this->pendingRequest($locked)) {
                throw new DomainError('request_pending', 'A reopen request is already waiting for approval.', 409);
            }
            $request = VotingApprovalRequest::query()->create([
                'election_id' => $locked->id,
                'action' => 'reopen',
                'reason' => $reason,
                'requested_by' => $by->id,
                'status' => 'pending',
                'requested_at' => now(),
            ]);
            $this->event($locked, 'reopen_requested', $reason, $by);
            DB::afterCommit(fn () => $this->notifyApprovers($by, $locked));

            return $request;
        });
    }

    public function approveReopen(Election $election, User $by): VotingApprovalRequest
    {
        $this->assertController($by);

        return DB::transaction(function () use ($election, $by) {
            $locked = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            $request = $this->pendingRequest($locked, lock: true);
            if (! $locked->recovery_mode || ! $request) {
                throw new DomainError('not_in_recovery', 'There is no recovery-mode reopen request to approve.', 409);
            }
            if (now()->lt($locked->start_at) || now()->gte($locked->end_at)) {
                throw new DomainError('not_in_voting_stage', 'Voting can only reopen within the scheduled voting period.', 409);
            }
            if ($request->requested_by === $by->id) {
                throw new DomainError('same_person', 'A different authorized controller must approve the reopen request.', 409);
            }

            $previous = $locked->recovery_previous_state ?? [];
            $locked->update([
                'recovery_mode' => false,
                'recovery_previous_state' => null,
                'status' => ElectionStatus::Open,
                'online_enabled' => (bool) ($previous['online_enabled'] ?? true),
                'onsite_enabled' => (bool) ($previous['onsite_enabled'] ?? true),
                'live_tally_status' => in_array($previous['live_tally_status'] ?? 'off', ['on', 'paused'], true)
                    ? $previous['live_tally_status']
                    : 'off',
            ]);
            $request->update(['status' => 'approved', 'approved_by' => $by->id, 'approved_at' => now()]);
            $this->event($locked, 'reopened_after_recovery', $request->reason, $by);
            if ($locked->live_tally_status === 'on') {
                $this->liveTally->refresh($locked);
            }

            return $request->fresh();
        });
    }

    public function cancelReopen(Election $election, User $by): void
    {
        $this->assertController($by);
        DB::transaction(function () use ($election, $by) {
            $locked = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            $request = $this->pendingRequest($locked, lock: true);
            if (! $request) {
                throw new DomainError('not_found', 'There is no reopen request to cancel.', 404);
            }

            $request->update(['status' => 'cancelled']);
            $this->event($locked, 'reopen_request_cancelled', $request->reason, $by);
        });
    }

    private function pendingRequest(Election $election, bool $lock = false): ?VotingApprovalRequest
    {
        $query = VotingApprovalRequest::query()
            ->where('election_id', $election->id)
            ->where('action', 'reopen')
            ->where('status', 'pending');
        if ($lock) {
            $query->lockForUpdate();
        }

        return $query->first();
    }

    private function assertController(User $user): void
    {
        if (! $user->can('voting.approve') || ! $user->can('voting.control') || $user->hasAnyRole(['college_rep', 'polling_officer'])) {
            throw new DomainError('forbidden', 'You are not authorized to approve voting recovery.', 403);
        }
    }

    private function notifyApprovers(User $by, Election $election): void
    {
        $approvers = User::query()->where('is_active', true)->get()->filter(fn (User $user) => $user->id !== $by->id
            && $user->can('voting.approve') && $user->can('voting.control')
            && ! $user->hasAnyRole(['college_rep', 'polling_officer']));
        if ($approvers->isNotEmpty()) {
            Notification::send($approvers, new PlainNotice('Voting reopen approval needed', ['A recovery-mode reopen request is waiting for '.$election->name.'. Sign in to review the request.']));
        }
    }

    private function event(Election $election, string $action, string $reason, User $by): void
    {
        VotingControlEvent::query()->create([
            'election_id' => $election->id,
            'action' => $action,
            'reason' => $reason,
            'actor_id' => $by->id,
            'actor_label' => $by->auditLabel(),
            'created_at' => now(),
        ]);
        Audit::log($action.', '.$reason, 'voting', $election, 'success', [], $by);
    }
}

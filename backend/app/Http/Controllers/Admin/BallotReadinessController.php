<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Voting\Services\BallotLock;
use App\Http\Controllers\Controller;
use App\Models\BallotUnlockRequest;
use App\Models\Election;
use App\Models\User;
use App\Support\Context;
use Illuminate\Http\Request;
use Inertia\Inertia;

class BallotReadinessController extends Controller
{
    public function index(Request $request)
    {
        $election = Context::adminElectionOrFail();
        $actor = $request->user();
        $canApprove = $this->canApprove($actor);
        $pending = BallotUnlockRequest::query()
            ->where('election_id', $election->id)
            ->where('status', 'pending')
            ->with('requester:id,full_name,title')
            ->first();
        $approvers = User::query()->where('is_active', true)->get()
            ->filter(fn (User $user) => $this->canApprove($user))
            ->when($pending, fn ($users) => $users->reject(fn (User $user) => $user->id === $pending->requested_by))
            ->map(fn (User $user) => $user->auditLabel().': '.$user->full_name)
            ->values();
        $beforeVoting = $election->status->value === 'draft';

        return Inertia::render('admin/voting/Readiness', [
            'election' => $election->only(['id', 'name', 'status', 'start_at', 'ballot_locked_at']),
            'lockOwner' => $election->ballotLocker?->only(['full_name', 'title']),
            'pendingUnlock' => $pending ? [
                'id' => $pending->id,
                'reason' => $pending->reason,
                'requested_at' => $pending->requested_at?->toIso8601String(),
                'requester_id' => $pending->requested_by,
                'requester_name' => $pending->requester?->auditLabel().($pending->requester ? ': '.$pending->requester->full_name : ''),
            ] : null,
            'eligibleApprovers' => $approvers,
            'can' => [
                'manage' => $beforeVoting && $actor->can('voting.manage') && ! $actor->hasAnyRole(['college_rep', 'polling_officer']),
                'requestUnlock' => $beforeVoting && $election->isBallotLocked() && ! $pending && $canApprove,
                'approveUnlock' => $beforeVoting && $pending && $pending->requested_by !== $actor->id && $canApprove,
                'cancelUnlock' => $pending && $canApprove,
            ],
        ]);
    }

    public function lock(Request $request, BallotLock $locks)
    {
        $request->validate(['confirmed' => ['accepted']]);
        $locks->lock(Context::adminElectionOrFail(), $request->user());

        return back()->with('success', 'Ballot locked. Election positions, candidate entries, and voter-list changes are now restricted.');
    }

    public function requestUnlock(Request $request, BallotLock $locks)
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:10', 'max:500']]);
        $locks->requestUnlock(Context::adminElectionOrFail(), $request->user(), $data['reason']);

        return back()->with('success', 'Unlock request sent for a second authorized approval.');
    }

    public function approveUnlock(Request $request, BallotLock $locks)
    {
        $locks->approveUnlock(Context::adminElectionOrFail(), $request->user());

        return back()->with('success', 'Unlock approved by a second staff member. Run a fresh ballot test before locking again.');
    }

    public function cancelUnlock(Request $request, BallotLock $locks)
    {
        $locks->cancelUnlock(Context::adminElectionOrFail(), $request->user());

        return back()->with('success', 'Unlock request cancelled.');
    }

    private function canApprove(User $user): bool
    {
        return $user->can('voting.approve')
            && $user->can('voting.control')
            && ! $user->hasAnyRole(['college_rep', 'polling_officer']);
    }
}

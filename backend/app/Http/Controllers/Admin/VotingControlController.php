<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Voting\Services\LiveTally;
use App\Domain\Voting\Services\VotingControl;
use App\Domain\Voting\Services\VotingRecovery;
use App\Http\Controllers\Controller;
use App\Models\Ballot;
use App\Models\College;
use App\Models\ElectionPollingControl;
use App\Models\User;
use App\Models\VoterParticipation;
use App\Models\VotingApprovalRequest;
use App\Support\Context;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Voting control (A.16, FR-29). */
class VotingControlController extends Controller
{
    public function index(Request $request)
    {
        $election = Context::adminElectionOrFail();
        $pendingLiveTally = VotingApprovalRequest::query()->where('election_id', $election->id)->where('action', 'live_tally')->where('status', 'pending')->with('requester:id,full_name,title')->first();
        $pendingReopen = VotingApprovalRequest::query()->where('election_id', $election->id)->where('action', 'reopen')->where('status', 'pending')->with('requester:id,full_name,title')->first();
        $actor = $request->user();
        $colleges = College::query()
            ->when($election->scope === 'college', fn ($query) => $query->where('code', $election->college))
            ->when($actor->hasRole('college_rep'), fn ($query) => $query->where('code', $actor->college))
            ->orderBy('sort_order')
            ->get();
        $placeControls = $election->pollingControls()->get()->keyBy('college');
        $globalOnsiteOpen = $election->status->value === 'open' && $election->onsite_enabled && ! $election->recovery_mode;
        $pollingPlaces = $colleges->map(function (College $college) use ($election, $placeControls, $globalOnsiteOpen) {
            /** @var ElectionPollingControl|null $control */
            $control = $placeControls->get($college->code);
            $closesAt = $control?->onsite_ends_at ?? $election->onsite_end_at ?? $election->end_at;
            $status = match (true) {
                $election->recovery_mode => 'global_paused',
                $election->status->value === 'closed' => 'closed',
                $election->status->value === 'paused', ! $election->onsite_enabled => 'global_paused',
                $election->status->value !== 'open' => 'scheduled',
                $control?->closed_at !== null => 'closed',
                $control && ! $control->onsite_enabled => 'paused',
                $closesAt->lte(now()) => 'closed',
                default => 'open',
            };

            return [
                'code' => $college->code,
                'name' => $college->name,
                'place' => $college->polling_place ?: $college->name,
                'status' => $status,
                'reason' => $control?->reason,
                'updated_at' => $control?->updated_at?->toIso8601String(),
                'closes_at' => $closesAt->toIso8601String(),
                'can_pause' => $globalOnsiteOpen && $status === 'open',
                'can_resume' => $globalOnsiteOpen && $status === 'paused' && $closesAt->gt(now()),
                'can_extend' => $globalOnsiteOpen && ! $control?->closed_at,
                'can_close' => $globalOnsiteOpen && in_array($status, ['open', 'paused'], true),
            ];
        })->values();
        $liveApprovers = User::query()->where('is_active', true)->get()->filter(fn (User $user) => $user->can('tally.publish') && $user->id !== $pendingLiveTally?->requested_by)->map(fn (User $user) => $user->auditLabel().': '.$user->full_name)->values();
        $reopenApprovers = User::query()->where('is_active', true)->get()->filter(fn (User $user) => $user->can('voting.approve') && $user->can('voting.control') && ! $user->hasAnyRole(['college_rep', 'polling_officer']) && $user->id !== $pendingReopen?->requested_by)->map(fn (User $user) => $user->auditLabel().': '.$user->full_name)->values();

        return Inertia::render('admin/voting/Control', [
            'ballots' => Ballot::query()->where('election_id', $election->id)->count(),
            'byChannel' => VoterParticipation::query()->where('election_id', $election->id)->selectRaw('channel, COUNT(*) as n')->groupBy('channel')->pluck('n', 'channel'),
            'log' => $election->controlEvents()->limit(50)->get(['id', 'action', 'reason', 'actor_label', 'meta', 'created_at']),
            'pollingPlaces' => $pollingPlaces,
            'actions' => VotingControl::ACTIONS + [
                'live_tally_requested' => 'Requested live tally approval',
                'live_tally_enabled' => 'Enabled live tally',
                'live_tally_request_cancelled' => 'Cancelled live tally request',
                'live_tally_pause' => 'Paused live tally',
                'live_tally_resume' => 'Resumed live tally',
                'live_tally_off' => 'Switched off live tally',
                'live_tally_frozen' => 'Froze live tally at close',
                'recovery_started' => 'Started recovery mode',
                'reopen_requested' => 'Requested voting reopen',
                'reopened_after_recovery' => 'Reopened voting after recovery',
                'reopen_request_cancelled' => 'Cancelled reopen request',
            ],
            'critical' => VotingControl::CRITICAL,
            'recovery' => [
                'enabled' => $election->recovery_mode,
                'started_at' => $election->recovery_started_at?->toIso8601String(),
            ],
            'liveTally' => ['status' => $election->live_tally_status, 'pausedReason' => $election->live_tally_paused_reason],
            'pendingLiveTally' => $pendingLiveTally ? [
                'id' => $pendingLiveTally->id,
                'reason' => $pendingLiveTally->reason,
                'requested_at' => $pendingLiveTally->requested_at?->toIso8601String(),
                'requester_id' => $pendingLiveTally->requested_by,
                'requester_name' => $pendingLiveTally->requester ? $pendingLiveTally->requester->auditLabel().': '.$pendingLiveTally->requester->full_name : 'Former staff member',
            ] : null,
            'pendingReopen' => $pendingReopen ? [
                'id' => $pendingReopen->id,
                'reason' => $pendingReopen->reason,
                'requested_at' => $pendingReopen->requested_at?->toIso8601String(),
                'requester_id' => $pendingReopen->requested_by,
                'requester_name' => $pendingReopen->requester ? $pendingReopen->requester->auditLabel().': '.$pendingReopen->requester->full_name : 'Former staff member',
            ] : null,
            'liveApprovers' => $liveApprovers,
            'reopenApprovers' => $reopenApprovers,
            'permissions' => [
                'control' => $actor->can('voting.control') && ! $actor->hasAnyRole(['college_rep', 'polling_officer']),
                'pollingPlaceControl' => $actor->can('polling.manage'),
                'critical' => $actor->can('voting.control.critical'),
                'liveTally' => $actor->can('tally.publish'),
                'reopen' => $actor->can('voting.approve') && $actor->can('voting.control') && ! $actor->hasAnyRole(['college_rep', 'polling_officer']),
                'requestLiveTally' => $actor->can('tally.publish') && $election->status->value === 'open' && $election->live_tally_status === 'off',
                'approveLiveTally' => (bool) ($actor->can('tally.publish') && $election->status->value === 'open' && $pendingLiveTally && $pendingLiveTally->requested_by !== $actor->id),
                'approveReopen' => (bool) ($actor->can('voting.approve') && $actor->can('voting.control') && ! $actor->hasAnyRole(['college_rep', 'polling_officer']) && $election->recovery_mode && $pendingReopen && $pendingReopen->requested_by !== $actor->id),
                'changeLiveTally' => $actor->can('tally.publish') && in_array($election->status->value, ['open', 'paused'], true),
            ],
        ]);
    }

    public function act(Request $request, VotingControl $control)
    {
        $data = $request->validate([
            'action' => ['required', 'in:'.implode(',', array_diff(array_keys(VotingControl::ACTIONS), VotingControl::PLACE_ACTIONS))],
            'reason' => ['required', 'string', 'min:5', 'max:500'],
            'until' => ['nullable', 'required_if:action,extend', 'date'],
        ]);
        $control->act(Context::adminElectionOrFail(), $data['action'], $data['reason'], $request->user(), $data);

        return back()->with('success', VotingControl::ACTIONS[$data['action']].'.');
    }

    public function actForPlace(Request $request, VotingControl $control)
    {
        $data = $request->validate([
            'action' => ['required', 'in:'.implode(',', VotingControl::PLACE_ACTIONS)],
            'college' => ['required', 'string', 'exists:colleges,code'],
            'reason' => ['required', 'string', 'min:10', 'max:500'],
            'minutes' => ['nullable', 'required_if:action,extend_place', 'integer', 'min:5', 'max:120'],
        ]);
        $control->actForPlace(
            Context::adminElectionOrFail(),
            $data['college'],
            $data['action'],
            $data['reason'],
            $request->user(),
            $data,
        );

        return back()->with('success', VotingControl::ACTIONS[$data['action']].'.');
    }

    public function startRecovery(Request $request, VotingRecovery $recovery)
    {
        $data = $request->validate([
            'reason' => ['required', 'string', 'min:10', 'max:500'],
            'confirmed' => ['accepted'],
        ]);
        $recovery->start(Context::adminElectionOrFail(), $request->user(), $data['reason']);

        return back()->with('success', 'Recovery mode started. Voting, on-site codes, and live tally are suspended.');
    }

    public function requestReopen(Request $request, VotingRecovery $recovery)
    {
        $data = $request->validate([
            'reason' => ['required', 'string', 'min:10', 'max:500'],
            'confirmed' => ['accepted'],
        ]);
        $recovery->requestReopen(Context::adminElectionOrFail(), $request->user(), $data['reason']);

        return back()->with('success', 'Reopen request sent for a different authorized controller to approve.');
    }

    public function approveReopen(Request $request, VotingRecovery $recovery)
    {
        $recovery->approveReopen(Context::adminElectionOrFail(), $request->user());

        return back()->with('success', 'Recovery mode ended. Voting reopened after second-person approval.');
    }

    public function cancelReopen(Request $request, VotingRecovery $recovery)
    {
        $recovery->cancelReopen(Context::adminElectionOrFail(), $request->user());

        return back()->with('success', 'Reopen request cancelled.');
    }

    public function requestLiveTally(Request $request, LiveTally $liveTally)
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:10', 'max:500']]);
        $liveTally->requestEnable(Context::adminElectionOrFail(), $request->user(), $data['reason']);

        return back()->with('success', 'Live tally request sent for a second authorized approval.');
    }

    public function approveLiveTally(Request $request, LiveTally $liveTally)
    {
        $liveTally->approveEnable(Context::adminElectionOrFail(), $request->user());

        return back()->with('success', 'Live tally enabled with shuffled candidate labels.');
    }

    public function cancelLiveTally(Request $request, LiveTally $liveTally)
    {
        $liveTally->cancelRequest(Context::adminElectionOrFail(), $request->user());

        return back()->with('success', 'Live tally request cancelled.');
    }

    public function changeLiveTally(Request $request, LiveTally $liveTally)
    {
        $data = $request->validate([
            'action' => ['required', 'in:pause,resume,off'],
            'reason' => ['required', 'string', 'min:10', 'max:500'],
        ]);
        $liveTally->changeState(Context::adminElectionOrFail(), $request->user(), $data['action'], $data['reason']);

        return back()->with('success', 'Live tally '.$data['action'].' action recorded.');
    }
}

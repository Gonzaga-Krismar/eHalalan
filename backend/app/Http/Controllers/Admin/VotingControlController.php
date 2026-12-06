<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Voting\Services\VotingControl;
use App\Http\Controllers\Controller;
use App\Models\Ballot;
use App\Models\VoterParticipation;
use App\Support\Context;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Voting control (A.16, FR-29). */
class VotingControlController extends Controller
{
    public function index()
    {
        $election = Context::adminElectionOrFail();

        return Inertia::render('admin/voting/Control', [
            'ballots' => Ballot::query()->where('election_id', $election->id)->count(),
            'byChannel' => VoterParticipation::query()->where('election_id', $election->id)->selectRaw('channel, COUNT(*) as n')->groupBy('channel')->pluck('n', 'channel'),
            'log' => $election->controlEvents()->limit(50)->get(['id', 'action', 'reason', 'actor_label', 'meta', 'created_at']),
            'actions' => VotingControl::ACTIONS,
            'critical' => VotingControl::CRITICAL,
        ]);
    }

    public function act(Request $request, VotingControl $control)
    {
        $data = $request->validate([
            'action' => ['required', 'in:'.implode(',', array_keys(VotingControl::ACTIONS))],
            'reason' => ['required', 'string', 'min:5', 'max:500'],
            'until' => ['nullable', 'required_if:action,extend', 'date'],
        ]);
        $control->act(Context::adminElectionOrFail(), $data['action'], $data['reason'], $request->user(), $data);

        return back()->with('success', VotingControl::ACTIONS[$data['action']].'.');
    }
}

<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Http\Controllers\Controller;
use App\Models\College;
use App\Models\PaperTally;
use App\Support\Context;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

/** Paper / ZipGrade contingency tallies, encoded and verified by two different officers (four-eyes). */
class PaperTallyController extends Controller
{
    public function index(Request $request)
    {
        $election = Context::adminElectionOrFail();
        $place = $request->query('place');

        return Inertia::render('admin/tally/Paper', [
            'colleges' => College::query()->orderBy('sort_order')->get(['code', 'name']),
            'place' => $place,
            'positions' => $election->positions()->with(['qualifiedCandidates:id,position_id,full_name'])->get(['id', 'title', 'college', 'seats']),
            'entries' => PaperTally::query()->where('election_id', $election->id)->when($place, fn ($q) => $q->where('polling_place', $place))
                ->with(['encoder:id,full_name', 'verifier:id,full_name'])->get(),
            'electronicMode' => $election->electronic_ballot_enabled,
            'votingClosed' => $election->status->isAfterVoting(),
        ]);
    }

    public function store(Request $request)
    {
        $election = Context::adminElectionOrFail();
        if (! $election->status->isAfterVoting() || $election->certified_at) {
            throw new DomainError('invalid_state', 'Paper tallies are encoded after voting closes and before certification.', 409);
        }
        $data = $request->validate([
            'polling_place' => ['required', 'exists:colleges,code'],
            'position_id' => ['required', 'uuid'],
            'rows' => ['required', 'array'],
            'rows.*.candidate_id' => ['nullable', 'uuid'],
            'rows.*.votes' => ['required', 'integer', 'min:0', 'max:100000'],
        ]);
        $position = $election->positions()->findOrFail($data['position_id']);
        DB::transaction(function () use ($data, $election, $position, $request) {
            PaperTally::query()->where(['election_id' => $election->id, 'polling_place' => $data['polling_place'], 'position_id' => $position->id])->delete();
            foreach ($data['rows'] as $row) {
                PaperTally::query()->create([
                    'election_id' => $election->id, 'polling_place' => $data['polling_place'], 'position_id' => $position->id,
                    'candidate_id' => $row['candidate_id'] ?? null, 'votes' => $row['votes'], 'encoded_by' => $request->user()->id,
                ]);
            }
        });
        Audit::log("Encoded paper tally for {$position->title} at {$data['polling_place']}", 'tally', $position);

        return back()->with('success', 'Encoded. Another officer must verify it before it counts.');
    }

    public function verify(Request $request)
    {
        $election = Context::adminElectionOrFail();
        $data = $request->validate(['polling_place' => ['required', 'string'], 'position_id' => ['required', 'uuid']]);
        $rows = PaperTally::query()->where(['election_id' => $election->id] + $data)->get();
        abort_if($rows->isEmpty(), 404);
        if ($rows->contains('encoded_by', $request->user()->id)) {
            throw new DomainError('four_eyes', 'The officer who encoded this tally cannot verify it.', 403);
        }
        PaperTally::query()->whereIn('id', $rows->pluck('id'))->update(['verified_by' => $request->user()->id, 'verified_at' => now()]);
        Audit::log("Verified paper tally at {$data['polling_place']}", 'tally', $rows->first());

        return back()->with('success', 'Verified. It is now part of the canvass.');
    }
}

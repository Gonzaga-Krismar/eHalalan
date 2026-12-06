<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\College;
use App\Models\Voter;
use App\Support\Context;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Staff voter search: eligibility, activation, has-voted. Never ballot content (FR-18, FR-28). */
class VoterController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $election = Context::adminElection();
        $q = trim((string) $request->query('q'));

        $voters = Voter::query()
            ->when($user->hasRole('college_rep'), fn ($x) => $x->where('college', $user->college))
            ->when($q, fn ($x) => $x->where(fn ($x) => $x->where('student_id', 'like', strtoupper($q).'%')->orWhere('full_name', 'like', "%$q%")))
            ->when($request->query('college') && ! $user->hasRole('college_rep'), fn ($x) => $x->where('college', $request->query('college')))
            ->when($request->query('activation') === 'active', fn ($x) => $x->whereNotNull('activated_at'))
            ->when($request->query('activation') === 'waiting', fn ($x) => $x->whereNotNull('email_verified_at')->whereNull('activated_at'))
            ->withExists(['participations as has_voted' => fn ($x) => $x->where('election_id', $election?->id)])
            ->orderBy('student_id')
            ->paginate(25)->withQueryString()
            ->through(fn (Voter $v) => $v->only(['student_id', 'full_name', 'college', 'program', 'year_level', 'enrollment_status']) + [
                'eligible' => $v->isEligible(),
                'activation' => $v->activationStatus(),
                'has_voted' => (bool) $v->has_voted,
                'removed' => $v->removed_at !== null,
            ]);

        return Inertia::render('admin/registry/Voters', [
            'voters' => $voters,
            'filters' => $request->only(['q', 'college', 'activation']),
            'colleges' => College::query()->orderBy('sort_order')->get(['code', 'name']),
        ]);
    }
}

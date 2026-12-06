<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Tally\Services\TallyService;
use App\Http\Controllers\Controller;
use App\Models\Candidate;
use App\Models\Incident;
use App\Models\Voter;
use App\Models\VoterCorrection;
use App\Support\Context;
use Illuminate\Http\Request;
use Inertia\Inertia;

class DashboardController extends Controller
{
    public function index(Request $request, TallyService $tally)
    {
        $election = Context::adminElection();
        $user = $request->user();
        $college = $user->hasRole('college_rep') ? $user->college : null;
        $turnout = $election ? $tally->turnout($election, $college) : null;

        return Inertia::render('admin/Dashboard', [
            'kpis' => $election ? [
                'applications' => Candidate::query()->where('election_id', $election->id)->whereNot('status', 'withdrawn')->count(),
                'to_screen' => Candidate::query()->where('election_id', $election->id)->whereIn('status', ['pending', 'in_review'])->count(),
                'activated' => Voter::query()->whereNotNull('activated_at')->when($college, fn ($q) => $q->where('college', $college))->count(),
                'awaiting_approval' => Voter::query()->whereNotNull('email_verified_at')->whereNull('activated_at')->when($college, fn ($q) => $q->where('college', $college))->count(),
                'eligible' => $turnout['eligible'] ?? 0,
                'voted' => $turnout['voted'] ?? 0,
                'turnout_pct' => $turnout['pct'] ?? 0,
                'open_cases' => Incident::query()->where('election_id', $election->id)->whereIn('status', ['open', 'due_process'])->count(),
                'pending_corrections' => VoterCorrection::query()->whereIn('status', ['pending', 'needs_approval'])->count(),
            ] : null,
            'phases' => $election ? $election->phases()->get()->map(fn ($p) => [
                'key' => $p->phase, 'label' => Context::phaseLabel($p->phase),
                'starts_at' => $p->starts_at->toIso8601String(), 'ends_at' => $p->ends_at?->toIso8601String(),
            ]) : [],
        ]);
    }

    public function switchElection(Request $request)
    {
        $data = $request->validate(['election_id' => ['required', 'uuid', 'exists:elections,id']]);
        $request->session()->put('admin_election_id', $data['election_id']);

        return back();
    }
}

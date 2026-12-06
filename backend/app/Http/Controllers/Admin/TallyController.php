<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Tally\Services\CanvassService;
use App\Domain\Tally\Services\TallyService;
use App\Http\Controllers\Controller;
use App\Models\CanvassReport;
use App\Models\Position;
use App\Support\Context;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Turnout monitor (A.18) and canvass report (A.19). Candidate totals never leave the server while voting is open. */
class TallyController extends Controller
{
    public function __construct(private TallyService $tally, private CanvassService $canvass) {}

    public function turnout(Request $request)
    {
        return Inertia::render('admin/tally/Turnout', ['turnout' => $this->turnoutData($request)]);
    }

    public function turnoutJson(Request $request)
    {
        return response()->json($this->turnoutData($request));
    }

    private function turnoutData(Request $request): array
    {
        $user = $request->user();
        $college = $user->hasRole('college_rep') ? $user->college : null;

        return $this->tally->turnout(Context::adminElectionOrFail(), $college) + ['scoped_college' => $college];
    }

    public function canvass()
    {
        $election = Context::adminElectionOrFail();
        $report = CanvassReport::query()->where('election_id', $election->id)->whereNot('status', 'superseded')->latest('version')
            ->with(['preparer:id,full_name,title', 'reviewer:id,full_name,title', 'certifier:id,full_name,title'])->first();

        return Inertia::render('admin/tally/Canvass', [
            'report' => $report ? [
                'id' => $report->id,
                'version' => $report->version,
                'status' => $report->status,
                'generated_at' => $report->generated_at->toIso8601String(),
                'totals' => $report->totals,
                'receipts' => $report->receipts_count,
                'ballots' => $report->ballots_count,
                'participations' => $report->participation_count,
                'eligible' => $report->eligible_count,
                'reconciled' => $report->reconciled,
                'prepared_by' => $report->preparer?->auditLabel().($report->preparer ? ' · '.$report->preparer->full_name : ''),
                'prepared_by_id' => $report->prepared_by,
                'reviewed_by' => $report->reviewer?->auditLabel(),
                'certified_by' => $report->certifier?->auditLabel(),
                'certified_at' => $report->certified_at?->toIso8601String(),
            ] : null,
            'versions' => CanvassReport::query()->where('election_id', $election->id)->latest('version')->get(['id', 'version', 'status', 'generated_at', 'reconciled']),
            'votingClosed' => $election->status->isAfterVoting(),
        ]);
    }

    public function generate(Request $request)
    {
        $this->canvass->generate(Context::adminElectionOrFail(), $request->user());

        return back()->with('success', 'Canvass generated from the ballots.');
    }

    public function send(Request $request, CanvassReport $report)
    {
        $this->canvass->sendForProclamation($report, $request->user());

        return back()->with('success', 'Sent for proclamation.');
    }

    /** Contract #11: 403 · 409 still open · 409 already certified. */
    public function certify(Request $request)
    {
        $data = $request->validate(['report_id' => ['nullable', 'uuid']]);
        $election = Context::adminElectionOrFail();
        $report = $data['report_id'] ?? null
            ? CanvassReport::query()->where('election_id', $election->id)->findOrFail($data['report_id'])
            : CanvassReport::query()->where('election_id', $election->id)->whereNot('status', 'superseded')->latest('version')->first();
        if (! $report) {
            throw new DomainError($election->status->isAfterVoting() ? 'no_report' : 'still_open', $election->status->isAfterVoting() ? 'Generate the canvass report first.' : 'Voting is still open.', 409);
        }
        $report = $this->canvass->certify($report, $request->user());

        return $request->expectsJson() && ! $request->header('X-Inertia')
            ? response()->json(['status' => 'certified', 'certified_at' => $report->certified_at->toIso8601String()])
            : back()->with('success', 'Results certified and published.');
    }

    public function resolveTie(Request $request)
    {
        $data = $request->validate([
            'position_id' => ['required', 'uuid'],
            'winner_ids' => ['required', 'array', 'min:1'],
            'winner_ids.*' => ['uuid'],
            'method' => ['required', 'string', 'max:60'],
            'notes' => ['required', 'string', 'max:1000'],
        ]);
        $election = Context::adminElectionOrFail();
        $position = Position::query()->where('election_id', $election->id)->findOrFail($data['position_id']);
        $this->canvass->resolveTie($election, $position, $data['winner_ids'], $data['method'], $data['notes'], $request->user());

        return back()->with('success', 'Tie resolution recorded. The draft was regenerated.');
    }

    public function pdf(CanvassReport $report)
    {
        abort_unless($report->election->status->isAfterVoting(), 409);

        return $this->canvass->pdf($report)->download("canvass-{$report->election->name}-v{$report->version}-watcher-copy.pdf");
    }
}

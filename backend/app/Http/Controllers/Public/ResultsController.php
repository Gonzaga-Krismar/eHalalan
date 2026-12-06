<?php

namespace App\Http\Controllers\Public;

use App\Domain\Shared\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Models\CanvassReport;
use App\Models\Election;
use App\Models\VoteReceipt;
use App\Support\Context;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;

/** Official results (A.17). Only certified results are public (FR-36, TC-11): 403 before certification. */
class ResultsController extends Controller
{
    public function index(Request $request)
    {
        $election = Election::current();
        $id = $request->query('election');
        if ($id) {
            $election = Election::query()->whereKey($id)->whereIn('status', ['certified', 'archived'])->first() ?? $election;
        }
        if (! $election || ! $election->certified_at) {
            throw new DomainError('not_certified', 'Official results are published here once ELECOM certifies the canvass.', 403);
        }

        $data = Cache::remember(Context::cacheKey("results:{$election->id}"), 60, function () use ($election) {
            $report = CanvassReport::query()->where('election_id', $election->id)->where('status', 'certified')->latest('version')->firstOrFail();
            $positions = collect($report->totals['positions'])->map(fn ($p) => [
                'id' => $p['id'],
                'title' => $p['title'],
                'seats' => $p['seats'],
                'college' => $p['college'],
                'blank' => $p['blank'],
                'tie' => $p['tie'] && ! $p['tie']['resolved'],
                'candidates' => collect($p['candidates'])->map(fn ($c) => array_intersect_key($c, array_flip(['id', 'full_name', 'party', 'votes', 'status'])))->values(),
            ]);

            return [
                'positions' => $positions->filter(fn ($p) => count($p['candidates']) > 0)->values(), // positions nobody ran for are not results
                'turnout' => array_intersect_key($report->totals['turnout'], array_flip(['eligible', 'voted', 'pct'])),
                'certified_at' => $report->certified_at?->toIso8601String(),
                'proclamation_by' => $election->phases()->where('phase', 'proclamation')->first()?->ends_at?->toIso8601String()
                    ?? $election->phases()->where('phase', 'proclamation')->first()?->starts_at?->toIso8601String(),
            ];
        });

        $data['window'] = [
            'opens_at' => $election->results_published_at?->toIso8601String(),
            'closes_at' => $election->complaintWindowEndsAt()?->toIso8601String(),
        ];
        $data['electionName'] = $election->name;
        $data['canFile'] = Auth::guard('voter')->check();

        return $request->expectsJson() && ! $request->header('X-Inertia') ? response()->json($data) : Inertia::render('public/Results', $data);
    }

    public function receiptForm()
    {
        return Inertia::render('public/ReceiptCheck', ['result' => session('receipt_result')]);
    }

    /** Confirms a receipt exists. Reveals no name, ID or choices (FR-27). */
    public function receiptCheck(Request $request)
    {
        $data = $request->validate(['receipt_code' => ['required', 'string', 'max:16']]);
        $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $data['receipt_code']));
        $code = strlen($code) === 8 ? substr($code, 0, 3).'-'.substr($code, 3, 3).'-'.substr($code, 6) : $code;
        $receipt = VoteReceipt::query()->where('receipt_code', $code)->with('participation.election:id,name')->first();
        $result = $receipt
            ? ['found' => true, 'code' => $code, 'election' => $receipt->participation->election->name, 'date' => $receipt->created_at->toDateString()]
            : ['found' => false, 'code' => $code];

        return $request->expectsJson() && ! $request->header('X-Inertia') ? response()->json($result) : back()->with('receipt_result', $result);
    }
}

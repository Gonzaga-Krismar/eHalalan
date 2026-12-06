<?php

use App\Domain\Tally\Services\TallyService;
use App\Models\Ballot;
use App\Models\CanvassReport;
use App\Models\Incident;
use Illuminate\Support\Str;

function castBallots(array $e, array $choices): void
{
    foreach ($choices as [$presIdx, $councilIdxs]) {
        $s = validSelections($e);
        $s[$e['president']->id] = $presIdx === null ? [] : [$e['candidates']['president'][$presIdx]->id];
        $s[$e['councilor']->id] = array_map(fn ($i) => $e['candidates']['councilor'][$i]->id, $councilIdxs);
        test()->actingAs(voter(), 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => $s])->assertCreated();
        app('auth')->forgetGuards();
    }
}

// TC-10: counts and turnout match independently computed values.
it('computes totals, blanks and turnout that match the ballots cast', function () {
    $e = openElection();
    castBallots($e, [[0, [0, 1]], [0, [0, 2]], [1, [0]], [null, []]]);
    voter(); // eligible but did not vote
    $e['election']->update(['status' => 'closed']);

    $totals = collect(app(TallyService::class)->totals($e['election']))->keyBy('title');
    $pres = collect($totals['President']['candidates'])->keyBy('id');
    $council = collect($totals['Councilor']['candidates'])->keyBy('id');

    expect($pres[$e['candidates']['president'][0]->id]['votes'])->toBe(2)
        ->and($pres[$e['candidates']['president'][1]->id]['votes'])->toBe(1)
        ->and($totals['President']['blank'])->toBe(1)
        ->and($council[$e['candidates']['councilor'][0]->id]['votes'])->toBe(3)
        ->and($totals['Councilor']['blank'])->toBe(1)
        ->and($pres[$e['candidates']['president'][0]->id]['status'])->toBe('winner');

    // 4 voted + candidates (7, all CISC eligible) + 1 extra voter
    $turnout = app(TallyService::class)->turnout($e['election'], fresh: true);
    expect($turnout['voted'])->toBe(4)->and($turnout['eligible'])->toBe(4 + 7 + 1)->and($turnout['pct'])->toBe(round(4 * 100 / 12, 1));
});

it('flags a tie and requires an ELECOM resolution before proclamation', function () {
    $e = openElection();
    castBallots($e, [[0, [0, 1]], [1, [0, 1]]]); // President tied 1–1; councilors 2, 2, 0 (no tie)
    $e['election']->update(['status' => 'closed']);
    $canvasser = staff('canvassing_head');
    actingAsStaff($canvasser)->post('/admin/tally/canvass')->assertSessionHas('success');
    $report = CanvassReport::first();
    $pres = collect($report->totals['positions'])->firstWhere('title', 'President');
    expect($pres['tie'])->not->toBeNull()->and($pres['tie']['resolved'])->toBeFalse();

    actingAsStaff($canvasser)->post("/admin/tally/canvass/{$report->id}/send")->assertSessionHas('error');
    actingAsStaff($canvasser)->post('/admin/tally/ties', ['position_id' => $e['president']->id, 'winner_ids' => [$e['candidates']['president'][1]->id], 'method' => 'Drawing of lots', 'notes' => 'Held in public at the ELECOM office.'])->assertSessionHas('success');
    $latest = CanvassReport::where('status', 'draft')->latest('version')->first();
    expect(collect($latest->totals['positions'])->firstWhere('title', 'President')['tie']['resolved'])->toBeTrue();
    actingAsStaff($canvasser)->post("/admin/tally/canvass/{$latest->id}/send")->assertSessionHas('success');
});

// TC-11 + four-eyes + contract #11.
it('publishes results only after four-eyes certification, never while voting is open', function () {
    $e = openElection();
    castBallots($e, [[0, [0, 1]], [0, [1, 2]], [1, [0]]]);
    $preparer = staff('canvassing_head');
    $chief = staff('chief_commissioner');

    $this->getJson('/results')->assertStatus(403)->assertJson(['error' => 'not_certified']);
    actingAsStaff($chief)->postJson('/admin/results/certify')->assertStatus(409)->assertJson(['error' => 'still_open']);

    $e['election']->update(['status' => 'closed']);
    actingAsStaff($preparer)->post('/admin/tally/canvass');
    $report = CanvassReport::first();
    expect($report->reconciled)->toBeTrue()->and($report->receipts_count)->toBe(3)->and($report->ballots_count)->toBe(3);
    actingAsStaff($preparer)->post("/admin/tally/canvass/{$report->id}/send")->assertSessionHas('success');

    // The preparer holds no certify permission; give it to test four-eyes directly.
    $preparer->givePermissionTo('tally.certify');
    actingAsStaff($preparer)->postJson('/admin/results/certify', ['report_id' => $report->id])->assertStatus(403)->assertJson(['error' => 'four_eyes']);
    actingAsStaff(staff('elecom_officer'))->postJson('/admin/results/certify', ['report_id' => $report->id])->assertStatus(403);

    actingAsStaff($chief)->postJson('/admin/results/certify', ['report_id' => $report->id])->assertOk()->assertJson(['status' => 'certified']);
    actingAsStaff($chief)->postJson('/admin/results/certify', ['report_id' => $report->id])->assertStatus(409)->assertJson(['error' => 'already_certified']);
    expect($e['election']->fresh()->status->value)->toBe('certified')->and($report->fresh()->pdf_path)->not->toBeNull();

    $this->app['auth']->forgetGuards();
    $results = $this->getJson('/results')->assertOk()->json();
    expect($results['turnout']['voted'])->toBe(3)
        ->and(collect($results['positions'])->firstWhere('title', 'President')['candidates'][0]['votes'])->toBe(2);
});

it('holds results and opens an incident when receipts, ballots and participations differ', function () {
    $e = openElection();
    castBallots($e, [[0, [0]], [1, [1]]]);
    $e['election']->update(['status' => 'closed']);
    Ballot::query()->insert(['id' => (string) Str::uuid(), 'election_id' => $e['election']->id, 'college' => 'CISC', 'submitted_at' => now()->startOfHour()]);

    actingAsStaff(staff('canvassing_head'))->post('/admin/tally/canvass');
    $report = CanvassReport::first();
    expect($report->reconciled)->toBeFalse()
        ->and(Incident::where('subject', 'like', 'Canvass reconciliation mismatch%')->exists())->toBeTrue();
    actingAsStaff(staff('canvassing_head'))->post("/admin/tally/canvass/{$report->id}/send")->assertSessionHas('error');
});

it('requires a different officer to verify a paper tally before it counts', function () {
    $e = openElection();
    $e['election']->update(['status' => 'closed']);
    $a = staff('elecom_officer');
    $b = staff('elecom_officer');
    $c0 = $e['candidates']['president'][0];
    actingAsStaff($a)->post('/admin/tally/paper', ['polling_place' => 'CISC', 'position_id' => $e['president']->id, 'rows' => [['candidate_id' => $c0->id, 'votes' => 5], ['candidate_id' => null, 'votes' => 1]]])->assertSessionHas('success');
    $votes = fn () => collect(collect(app(TallyService::class)->totals($e['election']->fresh()))->firstWhere('title', 'President')['candidates'])->firstWhere('id', $c0->id)['votes'];
    expect($votes())->toBe(0);
    actingAsStaff($a)->post('/admin/tally/paper/verify', ['polling_place' => 'CISC', 'position_id' => $e['president']->id])->assertSessionHas('error');
    actingAsStaff($b)->post('/admin/tally/paper/verify', ['polling_place' => 'CISC', 'position_id' => $e['president']->id])->assertSessionHas('success');
    expect($votes())->toBe(5);
});

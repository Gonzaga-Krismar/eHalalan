<?php

use App\Domain\Voting\Services\LiveTally;
use App\Models\Ballot;
use App\Models\BallotSelection;
use App\Models\VotingApprovalRequest;

it('requires a different authorized publisher and exposes shuffled labels, never candidate names', function () {
    $e = openElection(['status' => 'open', 'start_at' => now()->subHour(), 'end_at' => now()->addHour()]);
    $chief = staff('chief_commissioner');
    $head = staff('canvassing_head');
    $ballot = Ballot::query()->create(['election_id' => $e['election']->id, 'college' => 'CISC', 'submitted_at' => now()->startOfDay()]);
    BallotSelection::query()->create([
        'ballot_id' => $ballot->id,
        'position_id' => $e['president']->id,
        'candidate_id' => $e['candidates']['president'][0]->id,
    ]);
    actingAsStaff($chief)->post('/admin/voting/control/live-tally', ['reason' => 'Publish anonymous totals for students'])->assertSessionHas('success');
    expect(VotingApprovalRequest::query()->where('action', 'live_tally')->sole()->status)->toBe('pending');
    actingAsStaff($chief)->post('/admin/voting/control/live-tally/approve')->assertSessionHas('error');
    actingAsStaff($head)->post('/admin/voting/control/live-tally/approve')->assertSessionHas('success');

    $state = app(LiveTally::class)->publicState($e['election']->fresh());
    $serialized = json_encode($state, JSON_THROW_ON_ERROR);
    expect($state['status'])->toBe('on')
        ->and(collect(collect($state['positions'])->firstWhere('position', 'President')['candidates'])->sum('votes'))->toBe(1)
        ->and($serialized)->not->toContain($e['candidates']['president'][0]->full_name)
        ->and($e['election']->fresh()->live_tally_mapping)->not->toContain($e['candidates']['president'][0]->full_name);

    $this->get('/live-tally')->assertOk()->assertInertia(fn ($page) => $page
        ->component('public/LiveTally')
        ->where('liveTally.status', 'on')
        ->has('liveTally.positions.0.candidates.0.label')
        ->missing('liveTally.positions.0.candidates.0.id')
        ->missing('liveTally.positions.0.candidates.0.full_name'));
});

it('pauses and switches off the live tally with an audited reason', function () {
    $e = openElection(['status' => 'open', 'start_at' => now()->subHour(), 'end_at' => now()->addHour()]);
    $chief = staff('chief_commissioner');
    $head = staff('canvassing_head');
    actingAsStaff($chief)->post('/admin/voting/control/live-tally', ['reason' => 'Publish anonymous totals for students']);
    actingAsStaff($head)->post('/admin/voting/control/live-tally/approve');

    actingAsStaff($chief)->post('/admin/voting/control/live-tally/state', ['action' => 'pause', 'reason' => 'Pause during a tally review'])->assertSessionHas('success');
    expect(app(LiveTally::class)->publicState($e['election']->fresh())['status'])->toBe('paused');
    actingAsStaff($chief)->post('/admin/voting/control/live-tally/state', ['action' => 'off', 'reason' => 'Turn off the live tally now'])->assertSessionHas('success');

    expect($e['election']->fresh()->live_tally_status)->toBe('off')
        ->and($e['election']->fresh()->live_tally_mapping)->toBeNull();
});

it('freezes the last live tally snapshot when voting closes', function () {
    $e = openElection(['status' => 'open', 'start_at' => now()->subHour(), 'end_at' => now()->addHour()]);
    $chief = staff('chief_commissioner');
    $head = staff('canvassing_head');
    actingAsStaff($chief)->post('/admin/voting/control/live-tally', ['reason' => 'Publish anonymous totals for students']);
    actingAsStaff($head)->post('/admin/voting/control/live-tally/approve');

    actingAsStaff($chief)->post('/admin/voting/control', ['action' => 'close', 'reason' => 'Voting period ended'])->assertSessionHas('success');

    expect($e['election']->fresh()->live_tally_status)->toBe('frozen')
        ->and(app(LiveTally::class)->publicState($e['election']->fresh())['status'])->toBe('frozen');
});

it('cancels a pending live tally request when voting closes', function () {
    $e = openElection(['status' => 'open', 'start_at' => now()->subHour(), 'end_at' => now()->addHour()]);
    $chief = staff('chief_commissioner');

    actingAsStaff($chief)->post('/admin/voting/control/live-tally', ['reason' => 'Publish anonymous totals for students'])->assertSessionHas('success');
    actingAsStaff($chief)->post('/admin/voting/control', ['action' => 'close', 'reason' => 'Voting period ended'])->assertSessionHas('success');

    expect($e['election']->fresh()->live_tally_status)->toBe('off')
        ->and(VotingApprovalRequest::query()->where('action', 'live_tally')->sole()->status)->toBe('cancelled');
});

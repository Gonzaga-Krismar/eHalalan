<?php

use App\Models\BallotUnlockRequest;
use App\Models\ElectionReadinessCheck;

it('locks the ballot and prevents changes to election positions and settings', function () {
    $e = openElection(['status' => 'draft', 'start_at' => now()->addHour(), 'end_at' => now()->addHours(2)]);
    $officer = staff('chief_commissioner');

    actingAsStaff($officer)->post('/admin/voting/readiness/lock', ['confirmed' => true])->assertSessionHas('success');

    expect($e['election']->fresh()->isBallotLocked())->toBeTrue();

    actingAsStaff($officer)->put("/admin/positions/{$e['president']->id}", [
        'title' => 'President',
        'seats' => 2,
        'sort_order' => 0,
    ])->assertSessionHas('error');

    actingAsStaff($officer)->put("/admin/elections/{$e['election']->id}", [
        'name' => 'Changed election name',
        'scope' => 'university',
        'start_at' => now()->addHour()->toDateTimeString(),
        'end_at' => now()->addHours(2)->toDateTimeString(),
    ])->assertSessionHas('error');

    expect($e['president']->fresh()->seats)->toBe(1)
        ->and($e['election']->fresh()->name)->not->toBe('Changed election name');
});

it('requires a different authorized staff member to approve an unlock before voting opens', function () {
    $e = openElection(['status' => 'draft', 'start_at' => now()->addHour(), 'end_at' => now()->addHours(2)]);
    $chief = staff('chief_commissioner');
    $head = staff('canvassing_head');
    ElectionReadinessCheck::query()->create([
        'election_id' => $e['election']->id,
        'key' => 'test_ballot',
        'passed' => true,
        'detail' => 'Test check passed.',
        'checked_at' => now(),
    ]);

    actingAsStaff($chief)->post('/admin/voting/readiness/lock', ['confirmed' => true])->assertSessionHas('success');
    actingAsStaff($chief)->post('/admin/voting/readiness/unlock', ['reason' => 'Correct a position order'])->assertSessionHas('success');

    $request = BallotUnlockRequest::query()->sole();
    expect($e['election']->fresh()->isBallotLocked())->toBeTrue()
        ->and($request->status)->toBe('pending');

    actingAsStaff($chief)->post('/admin/voting/readiness/approve-unlock')->assertSessionHas('error');
    expect($request->fresh()->status)->toBe('pending');

    actingAsStaff($head)->post('/admin/voting/readiness/approve-unlock')->assertSessionHas('success');

    expect($e['election']->fresh()->isBallotLocked())->toBeFalse()
        ->and($request->fresh()->status)->toBe('approved')
        ->and($request->fresh()->approved_by)->toBe($head->id)
        ->and(ElectionReadinessCheck::query()->where('election_id', $e['election']->id)->where('key', 'test_ballot')->exists())->toBeFalse();
});

it('does not open an election before the ballot is locked', function () {
    $e = openElection(['status' => 'draft', 'start_at' => now()->subMinute(), 'end_at' => now()->addHour()]);

    $this->artisan('ehalalan:tick')->assertSuccessful();

    expect($e['election']->fresh()->status->value)->toBe('draft');

    actingAsStaff(staff('elecom_officer'))->post('/admin/voting/control', [
        'action' => 'open',
        'reason' => 'Start voting after final approval',
    ])->assertSessionHas('error');
});

it('blocks unlock approval after voting has opened', function () {
    $e = openElection(['status' => 'draft', 'start_at' => now()->addHour(), 'end_at' => now()->addHours(2)]);
    $chief = staff('chief_commissioner');

    actingAsStaff($chief)->post('/admin/voting/readiness/lock', ['confirmed' => true])->assertSessionHas('success');
    actingAsStaff($chief)->post('/admin/voting/readiness/unlock', ['reason' => 'Review a ballot issue'])->assertSessionHas('success');
    $e['election']->update(['status' => 'open']);

    actingAsStaff(staff('canvassing_head'))->post('/admin/voting/readiness/approve-unlock')->assertSessionHas('error');

    expect($e['election']->fresh()->isBallotLocked())->toBeTrue();
});

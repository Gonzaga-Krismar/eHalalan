<?php

use App\Models\Ballot;
use App\Models\ElectionReadinessCheck;
use App\Models\Voter;
use App\Models\VoterParticipation;
use App\Notifications\PlainNotice;
use Illuminate\Support\Facades\Notification;

it('runs a test submission and rolls back every temporary voting record', function () {
    $e = openElection([
        'status' => 'draft',
        'start_at' => now()->addHour(),
        'end_at' => now()->addHours(2),
        'ballot_locked_at' => now()->subMinute(),
    ]);
    $chief = staff('chief_commissioner');
    $votersBefore = Voter::query()->count();
    $participationsBefore = VoterParticipation::query()->count();
    $ballotsBefore = Ballot::query()->count();

    actingAsStaff($chief)->post('/admin/voting/readiness/test-ballot')->assertSessionHas('success');

    expect(Voter::query()->count())->toBe($votersBefore)
        ->and(VoterParticipation::query()->count())->toBe($participationsBefore)
        ->and(Ballot::query()->count())->toBe($ballotsBefore)
        ->and(ElectionReadinessCheck::query()->where('election_id', $e['election']->id)->where('key', 'test_ballot')->first()?->passed)->toBeTrue();
});

it('records and audits a synchronous email service check', function () {
    $e = openElection(['status' => 'draft', 'start_at' => now()->addHour(), 'end_at' => now()->addHours(2)]);
    $chief = staff('chief_commissioner');
    Notification::fake();

    actingAsStaff($chief)->post('/admin/voting/readiness/email-check')->assertSessionHas('success');

    Notification::assertSentTo($chief, PlainNotice::class);
    expect(ElectionReadinessCheck::query()->where('election_id', $e['election']->id)->where('key', 'email_check')->first()?->passed)->toBeTrue();
});

it('requires all seven readiness checks before manual or scheduled opening', function () {
    $e = openElection([
        'status' => 'draft',
        'start_at' => now()->subMinute(),
        'end_at' => now()->addHour(),
        'ballot_locked_at' => now()->subMinute(),
    ]);
    $chief = staff('chief_commissioner');

    actingAsStaff($chief)->post('/admin/voting/control', [
        'action' => 'open',
        'reason' => 'Open after the readiness review',
    ])->assertSessionHas('error');
    $this->artisan('ehalalan:tick')->assertSuccessful();
    expect($e['election']->fresh()->status->value)->toBe('draft');

    completeVotingReadiness($e['election']);
    $this->artisan('ehalalan:tick')->assertSuccessful();
    expect($e['election']->fresh()->status->value)->toBe('open');
});

it('shows all seven checks to voting viewers without exposing management actions', function () {
    $e = openElection(['status' => 'draft', 'start_at' => now()->addHour(), 'end_at' => now()->addHours(2)]);
    $viewer = staff('college_rep');

    actingAsStaff($viewer)->get('/admin/voting/readiness')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/voting/Readiness')
            ->has('items', 7)
            ->where('can.manage', false)
            ->where('can.runTestBallot', false)
            ->where('can.runEmailCheck', false));

    actingAsStaff($viewer)->get('/admin/voting/control')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/voting/Control')
            ->where('permissions.control', false)
            ->where('permissions.liveTally', false));
});

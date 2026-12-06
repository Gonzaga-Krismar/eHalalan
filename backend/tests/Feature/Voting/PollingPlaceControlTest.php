<?php

use App\Domain\Voting\Services\VotingControl;
use App\Models\ElectionPollingControl;

it('pauses one polling place without affecting other colleges or online voting', function () {
    $e = openElection(['status' => 'open', 'start_at' => now()->subHour(), 'end_at' => now()->addHour(), 'onsite_end_at' => now()->addHour()]);
    $chief = staff('chief_commissioner');
    $ciscOfficer = staff('polling_officer', ['college' => 'CISC']);
    $casOfficer = staff('polling_officer', ['college' => 'CAS']);

    actingAsStaff($chief)->post('/admin/voting/control/place', [
        'action' => 'pause_place',
        'college' => 'CISC',
        'reason' => 'Campus network outage at CISC polling place.',
    ])->assertSessionHas('success');

    expect($e['election']->fresh()->channelOpen('onsite', 'CISC'))->toBeFalse()
        ->and($e['election']->fresh()->channelOpen('onsite', 'CAS'))->toBeTrue()
        ->and($e['election']->fresh()->channelOpen('online'))->toBeTrue();

    actingAsPollingOfficer($ciscOfficer)
        ->postJson('/polling/codes', ['student_id' => voter(['college' => 'CISC'])->student_id])
        ->assertStatus(403)
        ->assertJsonPath('error', 'voting_closed');
    actingAsPollingOfficer($casOfficer)
        ->postJson('/polling/codes', ['student_id' => voter(['college' => 'CAS'])->student_id])
        ->assertCreated();
});

it('resumes a paused place and permanently closes a place when requested', function () {
    $e = openElection(['status' => 'open', 'start_at' => now()->subHour(), 'end_at' => now()->addHour(), 'onsite_end_at' => now()->addHour()]);
    $chief = staff('chief_commissioner');

    actingAsStaff($chief)->post('/admin/voting/control/place', [
        'action' => 'pause_place',
        'college' => 'CISC',
        'reason' => 'Temporary connectivity problem.',
    ])->assertSessionHas('success');
    actingAsStaff($chief)->post('/admin/voting/control/place', [
        'action' => 'resume_place',
        'college' => 'CISC',
        'reason' => 'Connectivity has been restored.',
    ])->assertSessionHas('success');
    expect($e['election']->fresh()->channelOpen('onsite', 'CISC'))->toBeTrue();

    actingAsStaff($chief)->post('/admin/voting/control/place', [
        'action' => 'close_place',
        'college' => 'CISC',
        'reason' => 'The polling place has completed check-in.',
    ])->assertSessionHas('success');
    expect($e['election']->fresh()->channelOpen('onsite', 'CISC'))->toBeFalse()
        ->and($e['election']->fresh()->channelOpen('onsite', 'CAS'))->toBeTrue();
    actingAsStaff($chief)->post('/admin/voting/control/place', [
        'action' => 'resume_place',
        'college' => 'CISC',
        'reason' => 'Attempting to reopen a closed place.',
    ])->assertSessionHas('error');
});

it('lets a college representative control only their own polling place', function () {
    $e = openElection(['status' => 'open', 'start_at' => now()->subHour(), 'end_at' => now()->addHour(), 'onsite_end_at' => now()->addHour()]);
    $representative = staff('college_rep');

    actingAsStaff($representative)->post('/admin/voting/control/place', [
        'action' => 'pause_place',
        'college' => 'CISC',
        'reason' => 'Temporary connectivity problem at CISC polling place.',
    ])->assertSessionHas('success');

    actingAsStaff($representative)->postJson('/admin/voting/control/place', [
        'action' => 'pause_place',
        'college' => 'CAS',
        'reason' => 'Attempting to control another college polling place.',
    ])->assertForbidden();

    expect($e['election']->fresh()->channelOpen('onsite', 'CISC'))->toBeFalse()
        ->and($e['election']->fresh()->channelOpen('onsite', 'CAS'))->toBeTrue();

    actingAsStaff($representative)->get('/admin/voting/control')
        ->assertInertia(fn ($page) => $page
            ->has('pollingPlaces', 1)
            ->where('pollingPlaces.0.code', 'CISC')
            ->where('permissions.pollingPlaceControl', true));
});

it('keeps an election open for an extended polling place and closes after its extension expires', function () {
    $e = openElection([
        'status' => 'open',
        'start_at' => now()->subHour(),
        'end_at' => now()->subMinute(),
        'onsite_end_at' => now()->subMinute(),
    ]);
    $chief = staff('chief_commissioner');

    actingAsStaff($chief)->post('/admin/voting/control/place', [
        'action' => 'extend_place',
        'college' => 'CISC',
        'minutes' => 30,
        'reason' => 'Allow the final voters at this place to finish.',
    ])->assertSessionHas('success');

    app(VotingControl::class)->tick();
    expect($e['election']->fresh()->status->value)->toBe('open')
        ->and($e['election']->fresh()->channelOpen('onsite', 'CISC'))->toBeTrue()
        ->and($e['election']->fresh()->channelOpen('onsite', 'CAS'))->toBeFalse();

    $this->travel(31)->minutes();
    app(VotingControl::class)->tick();
    expect($e['election']->fresh()->status->value)->toBe('closed')
        ->and(ElectionPollingControl::query()->where('college', 'CISC')->value('onsite_ends_at'))->not->toBeNull();

    actingAsStaff($chief)->get('/admin/voting/control')
        ->assertInertia(fn ($page) => $page
            ->where('pollingPlaces.0.status', 'closed')
            ->where('pollingPlaces.1.status', 'closed'));
});

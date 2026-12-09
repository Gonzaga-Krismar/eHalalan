<?php

use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Voting\Services\BallotSubmission;
use App\Domain\Voting\Services\OnsiteCodes;
use App\Models\Voter;
use Illuminate\Support\Str;

it('blocks all voting controls and on-site code issuance during recovery mode', function () {
    $e = openElection(['status' => 'open', 'start_at' => now()->subHour(), 'end_at' => now()->addHour()]);
    $chief = staff('chief_commissioner');
    $officer = staff('polling_officer');

    actingAsStaff($chief)->post('/admin/voting/control/recovery', [
        'reason' => 'Restore confirmed inconsistent election records.',
        'confirmed' => true,
    ])->assertSessionHas('success');

    expect($e['election']->fresh()->recovery_mode)->toBeTrue()
        ->and($e['election']->fresh()->channelOpen('online'))->toBeFalse()
        ->and($e['election']->fresh()->channelOpen('onsite'))->toBeFalse();
    actingAsStaff($chief)->post('/admin/voting/control', [
        'action' => 'resume_all',
        'reason' => 'Resume from recovery',
    ])->assertSessionHas('error');
    expect(fn () => app(OnsiteCodes::class)->issue($officer, $e['election']->fresh(), '2023-00001'))
        ->toThrow(DomainError::class, 'recovery');
    $voter = Voter::factory()->create(['activated_at' => now(), 'college' => 'CISC']);
    expect(fn () => app(BallotSubmission::class)->submit($voter, $e['election']->fresh(), validSelections($e), (string) Str::uuid(), 'online'))
        ->toThrow(DomainError::class, 'recovery');
    $this->get('/')->assertOk()->assertInertia(fn ($page) => $page->where('election.recovery_mode', true));
});

it('requires a different controller to approve a reopen after reconciliation confirmation', function () {
    $e = openElection(['status' => 'open', 'start_at' => now()->subHour(), 'end_at' => now()->addHour()]);
    $chief = staff('chief_commissioner');
    $head = staff('canvassing_head');
    actingAsStaff($chief)->post('/admin/voting/control/recovery', [
        'reason' => 'Restore confirmed inconsistent election records.',
        'confirmed' => true,
    ])->assertSessionHas('success');
    actingAsStaff($chief)->post('/admin/voting/control/reopen', [
        'reason' => 'Reconciliation confirmed against verified backup.',
        'confirmed' => true,
    ])->assertSessionHas('success');
    actingAsStaff($chief)->post('/admin/voting/control/reopen/approve')->assertSessionHas('error');
    expect($e['election']->fresh()->recovery_mode)->toBeTrue();

    actingAsStaff($head)->post('/admin/voting/control/reopen/approve')->assertSessionHas('success');
    expect($e['election']->fresh()->recovery_mode)->toBeFalse()
        ->and($e['election']->fresh()->status->value)->toBe('open')
        ->and($e['election']->fresh()->online_enabled)->toBeTrue()
        ->and($e['election']->fresh()->onsite_enabled)->toBeTrue()
        ->and($e['election']->fresh()->channelOpen('online'))->toBeTrue();
});

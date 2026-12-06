<?php

use App\Models\AuditLog;
use App\Models\VotingControlEvent;

it('requires a reason, logs every action, and limits suspend/close to the Chief Commissioner', function () {
    $e = openElection();
    $officer = staff('elecom_officer');
    $chief = staff('chief_commissioner', ['title' => 'Chief Commissioner']);

    actingAsStaff($officer)->post('/admin/voting/control', ['action' => 'pause_onsite'])->assertSessionHasErrors('reason');
    actingAsStaff($officer)->post('/admin/voting/control', ['action' => 'pause_onsite', 'reason' => 'Campus link down'])->assertSessionHas('success');
    expect($e['election']->fresh()->onsite_enabled)->toBeFalse();

    actingAsStaff($officer)->post('/admin/voting/control', ['action' => 'close', 'reason' => 'End of day'])->assertSessionHas('error');
    expect($e['election']->fresh()->status->value)->toBe('open');

    actingAsStaff($chief)->post('/admin/voting/control', ['action' => 'suspend_all', 'reason' => 'Power outage at the data center'])->assertSessionHas('success');
    expect($e['election']->fresh()->status->value)->toBe('paused');
    actingAsStaff($chief)->post('/admin/voting/control', ['action' => 'resume_all', 'reason' => 'Power restored'])->assertSessionHas('success');
    actingAsStaff($chief)->post('/admin/voting/control', ['action' => 'extend', 'reason' => 'Long queues', 'until' => now()->addHours(10)->toDateTimeString()])->assertSessionHas('success');
    actingAsStaff($chief)->post('/admin/voting/control', ['action' => 'close', 'reason' => 'Scheduled close'])->assertSessionHas('success');

    expect($e['election']->fresh()->status->value)->toBe('closed')
        ->and(VotingControlEvent::count())->toBe(5)
        ->and(AuditLog::where('module', 'voting')->where('action', 'like', 'Paused on-site voting, Campus link down')->exists())->toBeTrue();
});

it('opens and closes voting on schedule', function () {
    $e = openElection([
        'status' => 'draft',
        'start_at' => now()->subMinute(),
        'end_at' => now()->addHour(),
        'ballot_locked_at' => now()->subMinute(),
    ]);
    completeVotingReadiness($e['election']);
    $this->artisan('ehalalan:tick')->assertSuccessful();
    expect($e['election']->fresh()->status->value)->toBe('open');
    $e['election']->update(['end_at' => now()->subMinute()]);
    $this->artisan('ehalalan:tick')->assertSuccessful();
    expect($e['election']->fresh()->status->value)->toBe('closed');
});

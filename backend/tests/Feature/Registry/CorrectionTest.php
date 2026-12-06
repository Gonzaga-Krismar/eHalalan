<?php

use App\Models\VoterCorrection;

it('lets a student request a correction and ELECOM apply it before the freeze', function () {
    openElection();
    $v = voter(['year_level' => 2]);
    $this->actingAs($v, 'voter')->post('/me/corrections', ['year_level' => 3, 'note' => 'I am now in third year (COR attached).'])->assertSessionHas('success');
    $c = VoterCorrection::first();
    expect($c->status)->toBe('pending')->and($c->changes)->toBe(['year_level' => ['from' => 2, 'to' => 3]]);
    $this->app['auth']->forgetGuards();

    actingAsStaff(staff('elecom_officer'))->post("/admin/registry/corrections/{$c->id}/approve")->assertSessionHas('success');
    expect($v->fresh()->year_level)->toBe(3)->and($c->fresh()->status)->toBe('applied');
});

it('requires the Chief Commissioner after the voter list freeze', function () {
    $e = openElection(['voter_list_frozen_at' => now()->subDay()]);
    $v = voter(['program' => 'BSIT']);
    $this->actingAs($v, 'voter')->post('/me/corrections', ['program' => 'BSCS', 'note' => 'Shifted program last semester.']);
    $c = VoterCorrection::first();
    expect($c->status)->toBe('needs_approval')->and($c->requires_chief_approval)->toBeTrue();
    $this->app['auth']->forgetGuards();

    actingAsStaff(staff('elecom_officer'))->post("/admin/registry/corrections/{$c->id}/approve")->assertSessionHas('error');
    expect($v->fresh()->program)->toBe('BSIT');
    actingAsStaff(staff('chief_commissioner'))->post("/admin/registry/corrections/{$c->id}/approve")->assertSessionHas('success');
    expect($v->fresh()->program)->toBe('BSCS');
});

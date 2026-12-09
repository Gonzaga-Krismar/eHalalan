<?php

it('shows polling places and scopes college representatives to their college', function () {
    staff('polling_officer');
    staff('polling_officer', ['college' => 'CAS']);

    actingAsStaff(staff('elecom_officer'))
        ->get('/admin/voting/polling-places')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/voting/PollingPlaces')
            ->has('places', 2)
            ->where('assigned', 2));

    actingAsStaff(staff('college_rep'))
        ->get('/admin/voting/polling-places')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('places', 1)
            ->where('places.0.code', 'CISC'));
});

it('assigns and removes active polling officers and reflects the assignment in readiness', function () {
    $officer = staff('polling_officer', ['college' => null]);

    actingAsStaff(staff('chief_commissioner'))
        ->post('/admin/voting/polling-places/CAS/officers', ['user_id' => $officer->id])
        ->assertSessionHas('success');

    expect($officer->fresh()->college)->toBe('CAS')
        ->and($officer->fresh()->polling_place)->toBe('CAS Lobby');

    actingAsStaff(staff('chief_commissioner'))
        ->delete("/admin/voting/polling-places/CAS/officers/{$officer->id}")
        ->assertSessionHas('success');

    expect($officer->fresh()->college)->toBeNull()
        ->and($officer->fresh()->polling_place)->toBeNull();
});

it('prevents assigning an officer across colleges and scopes college representatives', function () {
    $officer = staff('polling_officer', ['college' => 'CISC']);

    actingAsStaff(staff('chief_commissioner'))
        ->postJson('/admin/voting/polling-places/CAS/officers', ['user_id' => $officer->id])
        ->assertStatus(422);

    actingAsStaff(staff('college_rep'))
        ->postJson('/admin/voting/polling-places/CAS/officers', ['user_id' => $officer->id])
        ->assertForbidden();

    expect($officer->fresh()->college)->toBe('CISC');
});

it('rejects on-site code issuance by an unassigned polling officer', function () {
    openElection();
    $officer = staff('polling_officer', ['college' => null]);
    $voter = voter();

    actingAsStaff($officer)
        ->postJson('/polling/codes', ['student_id' => $voter->student_id])
        ->assertForbidden();
});

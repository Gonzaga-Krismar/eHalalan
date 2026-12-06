<?php

use Illuminate\Support\Facades\Hash;

it('requires a polling PIN after staff sign-in and stores only a hash', function () {
    openElection();
    $officer = staff('polling_officer');

    actingAsStaff($officer)
        ->get('/admin/polling')
        ->assertRedirect('/admin/polling/pin');

    actingAsStaff($officer)
        ->get('/admin/polling/pin')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('admin/voting/PollingPin')->where('hasPin', false));

    actingAsStaff($officer)
        ->post('/admin/polling/pin/set', ['pin' => '286419', 'pin_confirmation' => '286419'])
        ->assertRedirect('/admin/polling');

    expect($officer->fresh()->polling_pin_hash)
        ->not->toBe('286419')
        ->and(Hash::check('286419', $officer->fresh()->polling_pin_hash))->toBeTrue();

    actingAsStaff($officer)->get('/admin/polling')->assertOk();
});

it('rejects weak PINs and locks the screen after repeated failures', function () {
    $officer = staff('polling_officer');

    actingAsStaff($officer)
        ->post('/admin/polling/pin/set', ['pin' => '123456', 'pin_confirmation' => '123456'])
        ->assertSessionHasErrors('pin');

    actingAsStaff($officer)
        ->post('/admin/polling/pin/set', ['pin' => '286419', 'pin_confirmation' => '286419'])
        ->assertRedirect('/admin/polling');
    actingAsStaff($officer)->post('/admin/polling/pin/lock')->assertRedirect('/admin/polling/pin');

    for ($attempt = 1; $attempt < 5; $attempt++) {
        actingAsStaff($officer)
            ->post('/admin/polling/pin/verify', ['pin' => '000000'])
            ->assertSessionHasErrors('pin');
    }

    actingAsStaff($officer)
        ->post('/admin/polling/pin/verify', ['pin' => '000000'])
        ->assertRedirect('/admin/login');

    expect(auth('web')->check())->toBeFalse();
});

it('requires an assigned polling officer before PIN setup', function () {
    $officer = staff('polling_officer', ['college' => null]);

    actingAsStaff($officer)->get('/admin/polling/pin')->assertForbidden();
    actingAsStaff($officer)
        ->post('/admin/polling/pin/set', ['pin' => '286419', 'pin_confirmation' => '286419'])
        ->assertForbidden();
});

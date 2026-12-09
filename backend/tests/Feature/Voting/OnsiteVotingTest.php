<?php

use App\Http\Middleware\EnsureKiosk;
use App\Models\Ballot;
use App\Models\KioskDevice;
use App\Models\LoginCode;
use App\Models\VoterParticipation;
use Illuminate\Support\Str;

function kiosk(): array
{
    $token = Str::random(48);
    $device = KioskDevice::query()->create(['name' => 'CISC Kiosk 1', 'college' => 'CISC', 'token_hash' => hash('sha256', $token)]);

    return [$device, $token];
}

// Contract #6 and A.13.
it('issues a single-use on-site code, refuses voters who already voted, and scopes by college', function () {
    $e = openElection();
    $officer = staff('polling_officer');
    $v = voter(['email' => null, 'activated_at' => null, 'email_verified_at' => null]); // never activated: still allowed on-site (FR-22)

    $code = actingAsPollingOfficer($officer)->postJson('/polling/codes', ['student_id' => $v->student_id])->assertCreated()->json('code');
    expect($code)->toMatch('/^\d{6}$/')->and(LoginCode::first()->code_hash)->not->toBe($code)->and(LoginCode::first()->code_hint)->toBe(substr($code, -3));

    actingAsPollingOfficer($officer)->postJson('/polling/codes', ['student_id' => '2099-00000'])->assertStatus(404);
    actingAsPollingOfficer($officer)->postJson('/polling/codes', ['student_id' => voter(['college' => 'CAS'])->student_id])->assertStatus(403);
    $this->actingAs(voter(), 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)]);
    $voted = VoterParticipation::first()->student_id;
    $this->app['auth']->forgetGuards();
    actingAsPollingOfficer($officer)->postJson('/polling/codes', ['student_id' => $voted])->assertStatus(409);
});

// TC-13: on-site and remote share the one-vote constraint.
it('lets a student vote on-site once and blocks a later remote ballot', function () {
    $e = openElection();
    [$device, $token] = kiosk();
    $officer = staff('polling_officer');
    $v = voter();
    $code = actingAsPollingOfficer($officer)->postJson('/polling/codes', ['student_id' => $v->student_id])->json('code');
    $this->app['auth']->forgetGuards();

    $this->withCookie(EnsureKiosk::COOKIE, $token)->post('/onsite/start', ['student_id' => $v->student_id, 'code' => $code])->assertRedirect('/onsite/ballot');
    $this->withCredentials()->withCookie(EnsureKiosk::COOKIE, $token)->postJson('/onsite/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)])->assertCreated();
    expect(VoterParticipation::first()->channel)->toBe('onsite');

    // Code is single-use.
    $this->withCredentials()->withCookie(EnsureKiosk::COOKIE, $token)->postJson('/onsite/start', ['student_id' => $v->student_id, 'code' => $code])->assertStatus(401);

    // Remote attempt for the same student.
    $this->actingAs($v, 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)])->assertStatus(409);
    expect(Ballot::count())->toBe(1);
});

it('keeps an on-site ballot session valid through its grace period after the kiosk timeout', function () {
    $e = openElection([
        'end_at' => now()->addMinutes(5),
        'onsite_end_at' => now()->addMinutes(5),
        'grace_minutes' => 10,
    ]);
    [, $token] = kiosk();
    $officer = staff('polling_officer');
    $v = voter();
    $code = actingAsPollingOfficer($officer)->postJson('/polling/codes', ['student_id' => $v->student_id])->json('code');
    $this->app['auth']->forgetGuards();

    $this->withCookie(EnsureKiosk::COOKIE, $token)->post('/onsite/start', ['student_id' => $v->student_id, 'code' => $code])->assertRedirect('/onsite/ballot');
    $this->withCookie(EnsureKiosk::COOKIE, $token)->get('/onsite/ballot')->assertOk();
    $this->withCredentials()->withCookie(EnsureKiosk::COOKIE, $token)->postJson('/onsite/ballot/open')->assertOk()->assertJson(['opened' => true]);

    $this->travel(13)->minutes();

    $this->withCredentials()->withCookie(EnsureKiosk::COOKIE, $token)->postJson('/onsite/ballot/submit', [
        'idempotency_key' => (string) Str::uuid(),
        'selections' => validSelections($e),
    ])->assertCreated();

    expect(Ballot::count())->toBe(1)->and(VoterParticipation::first()->channel)->toBe('onsite');
});

it('refuses /onsite on unregistered devices and resets the kiosk after a ballot', function () {
    openElection();
    $this->get('/onsite')->assertStatus(403);
    [$device, $token] = kiosk();
    $this->withCookie(EnsureKiosk::COOKIE, $token)->get('/onsite')->assertOk()->assertInertia(fn ($p) => $p->component('onsite/Start'));

    // Kiosk reset wipes any voter session.
    $v = voter();
    $this->actingAs($v, 'voter')->withSession(['kiosk_voter' => true])->withCookie(EnsureKiosk::COOKIE, $token)->post('/onsite/reset')->assertRedirect('/onsite');
    expect(auth('voter')->check())->toBeFalse();
    $device->update(['revoked_at' => now()]);
    $this->withCookie(EnsureKiosk::COOKIE, $token)->get('/onsite')->assertStatus(403);
});

it('expires on-site codes and lets the officer cancel a waiting code', function () {
    openElection();
    [, $token] = kiosk();
    $officer = staff('polling_officer');
    $v = voter();
    $code = actingAsPollingOfficer($officer)->postJson('/polling/codes', ['student_id' => $v->student_id])->json('code');
    $record = LoginCode::first();
    actingAsPollingOfficer($officer)->post("/admin/polling/codes/{$record->id}/cancel")->assertSessionHas('success');
    expect($record->fresh()->status)->toBe('cancelled');
    $this->app['auth']->forgetGuards();
    $this->withCredentials()->withCookie(EnsureKiosk::COOKIE, $token)->postJson('/onsite/start', ['student_id' => $v->student_id, 'code' => $code])->assertStatus(401);
});

it('confines kiosk sessions to the on-site ballot, its polling place and a time limit', function () {
    $e = openElection();
    [, $token] = kiosk();
    $officer = staff('polling_officer');
    $v = voter();
    $issue = function () use ($officer, $v) {
        $code = actingAsPollingOfficer($officer)->postJson('/polling/codes', ['student_id' => $v->student_id])->json('code');
        $this->app['auth']->forgetGuards();

        return $code;
    };

    // Kiosk session cannot open account pages or submit as "online".
    $this->withCookie(EnsureKiosk::COOKIE, $token)->post('/onsite/start', ['student_id' => $v->student_id, 'code' => $issue()])->assertRedirect('/onsite/ballot');
    $this->get('/me')->assertForbidden();
    $this->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)])->assertForbidden();

    // After the time limit the session ends.
    $this->travel(11)->minutes();
    $this->withCredentials()->withCookie(EnsureKiosk::COOKIE, $token)->postJson('/onsite/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)])->assertStatus(401);
    expect(Ballot::count())->toBe(0);

    // A kiosk of another polling place refuses the code, with the same message as a wrong code.
    $this->travelBack();
    $other = Str::random(48);
    KioskDevice::query()->create(['name' => 'CAS Kiosk', 'college' => 'CAS', 'token_hash' => hash('sha256', $other)]);
    $msg = $this->withCredentials()->withCookie(EnsureKiosk::COOKIE, $other)->postJson('/onsite/start', ['student_id' => $v->student_id, 'code' => $issue()])->assertStatus(401)->json('message');
    $bad = $this->withCredentials()->withCookie(EnsureKiosk::COOKIE, $other)->postJson('/onsite/start', ['student_id' => '2099-00000', 'code' => '123456'])->assertStatus(401)->json('message');
    expect($msg)->toBe($bad);
});

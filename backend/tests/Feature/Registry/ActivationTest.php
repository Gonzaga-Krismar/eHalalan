<?php

use App\Domain\Shared\Services\CodeService;
use App\Models\LoginCode;
use App\Models\Voter;
use App\Notifications\OneTimeCode;
use Illuminate\Support\Facades\Notification;

function sentCode(Voter $v): string
{
    $code = null;
    Notification::assertSentTo($v, OneTimeCode::class, function ($n) use (&$code) {
        $code = $n->code;

        return true;
    });

    return $code;
}

// TC-21: activation + login code; account activates only after approval; expired or reused codes rejected.
it('activates only after email verification and in-person approval, then signs in with an emailed code', function () {
    Notification::fake();
    openElection();
    $v = voter(['email' => null, 'email_verified_at' => null, 'activated_at' => null, 'consent_at' => null]);

    $this->postJson('/voter/activate', ['student_id' => '2099-11111', 'email' => 'x@cmu.edu.ph', 'consent' => true])->assertStatus(404);
    $this->postJson('/voter/activate', ['student_id' => $v->student_id, 'email' => 'ana@cmu.edu.ph', 'consent' => false])->assertStatus(422);
    $this->postJson('/voter/activate', ['student_id' => $v->student_id, 'email' => 'ana@cmu.edu.ph', 'consent' => true])->assertOk();
    $code = sentCode($v->fresh());
    expect(LoginCode::first()->code_hash)->not->toContain($code);

    $this->postJson('/voter/activate/verify', ['student_id' => $v->student_id, 'code' => $code === '000000' ? '111111' : '000000'])->assertStatus(401);
    $this->postJson('/voter/activate/verify', ['student_id' => $v->student_id, 'code' => $code])->assertOk()->assertJson(['status' => 'awaiting_approval']);
    $this->postJson('/voter/activate/verify', ['student_id' => $v->student_id, 'code' => $code])->assertStatus(401); // reused

    // Not yet approved: cannot sign in.
    $this->postJson('/login/code', ['student_id' => $v->student_id])->assertStatus(403)->assertJson(['error' => 'not_activated']);

    // College rep approves after the in-person CMU ID check.
    $rep = staff('college_rep');
    actingAsStaff($rep)->postJson("/admin/voters/{$v->student_id}/approve", [])->assertStatus(422);
    actingAsStaff($rep)->postJson("/admin/voters/{$v->student_id}/approve", ['id_checked' => true])->assertOk();
    actingAsStaff($rep)->postJson("/admin/voters/{$v->student_id}/approve", ['id_checked' => true])->assertStatus(409);
    expect($v->fresh()->activated_at)->not->toBeNull()->and($v->fresh()->approved_by)->toBe($rep->id);
    $this->app['auth']->forgetGuards();

    Notification::fake();
    $this->travel(11)->minutes(); // earlier attempts used up this ID's code-request window
    $this->postJson('/login/code', ['student_id' => $v->student_id])->assertOk()->assertJson(['status' => 'code_sent']);
    $login = sentCode($v->fresh());
    $this->postJson('/login/verify', ['student_id' => $v->student_id, 'code' => $login])->assertOk()->assertJson(['redirect' => '/ballot']);
    expect(auth('voter')->id())->toBe($v->student_id);
});

it('rejects an expired sign-in code with 401', function () {
    Notification::fake();
    openElection();
    $v = voter();
    $this->postJson('/login/code', ['student_id' => $v->student_id])->assertOk();
    $code = sentCode($v);
    $this->travel(11)->minutes();
    $this->postJson('/login/verify', ['student_id' => $v->student_id, 'code' => $code])->assertStatus(401);
});

it('locks a code after too many wrong attempts', function () {
    $v = voter();
    $codes = app(CodeService::class);
    [, $code] = $codes->issue('voter', $v->student_id, 'login');
    foreach (range(1, 5) as $i) {
        $codes->verify('voter', $v->student_id, 'login', '99999'.$i === $code ? '888888' : '99999'.$i);
    }
    expect($codes->verify('voter', $v->student_id, 'login', $code))->toBe('expired');
});

it('rate-limits code requests per student ID (429)', function () {
    Notification::fake();
    openElection();
    $v = voter();
    foreach (range(1, 3) as $i) {
        $this->postJson('/login/code', ['student_id' => $v->student_id])->assertOk();
    }
    $this->postJson('/login/code', ['student_id' => $v->student_id])->assertStatus(429)->assertJson(['error' => 'rate_limited']);
});

it('returns 409 for an already-activated account and blocks approvals from another college (403)', function () {
    $v = voter();
    $this->postJson('/voter/activate', ['student_id' => $v->student_id, 'email' => 'new@cmu.edu.ph', 'consent' => true])->assertStatus(409);
    $other = voter(['college' => 'CAS', 'activated_at' => null]);
    actingAsStaff(staff('college_rep'))->postJson("/admin/voters/{$other->student_id}/approve", ['id_checked' => true])->assertStatus(403);
    actingAsStaff(staff('college_rep'))->postJson('/admin/voters/2099-00000/approve', ['id_checked' => true])->assertStatus(404);
});

it('pauses sign-in with 503 when email cannot be sent, without skipping the code', function () {
    openElection();
    $v = voter();
    config(['mail.default' => 'failing']);
    config(['mail.mailers.failing' => ['transport' => 'smtp', 'host' => '127.0.0.1', 'port' => 1, 'timeout' => 1]]);
    $this->postJson('/login/code', ['student_id' => $v->student_id])->assertStatus(503)->assertJson(['error' => 'email_unavailable']);
    expect(auth('voter')->check())->toBeFalse();
});

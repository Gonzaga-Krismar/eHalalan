<?php

use App\Domain\Voting\Services\VotingControl;
use App\Models\AuditLog;
use App\Models\Ballot;
use App\Models\BallotSelection;
use App\Models\SubmissionToken;
use App\Models\VoteReceipt;
use App\Models\VoterParticipation;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

// TC-06: eligible ballot accepted, one ballot saved, voter marked, receipt shown (FR-20, FR-23..27).
it('accepts one valid ballot and returns a receipt without choices', function () {
    $e = openElection();
    $v = voter();

    $this->actingAs($v, 'voter')->get('/ballot')->assertOk()->assertInertia(fn ($p) => $p->component('voter/Ballot')->has('positions', 3));

    $res = $this->actingAs($v, 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)])
        ->assertCreated()->assertJsonStructure(['receipt_code', 'message']);

    expect($res->json('receipt_code'))->toMatch('/^[2-9A-HJ-NP-Z]{3}-[2-9A-HJ-NP-Z]{3}-[2-9A-HJ-NP-Z]{2}$/')
        ->and(VoterParticipation::count())->toBe(1)
        ->and(Ballot::count())->toBe(1)
        ->and(VoteReceipt::count())->toBe(1)
        ->and(BallotSelection::count())->toBe(4) // 1 president + 2 councilors + 1 blank
        ->and(BallotSelection::whereNull('candidate_id')->count())->toBe(1);

    // FR-27: the receipt response lists no candidates.
    $json = json_encode($res->json());
    foreach ($e['candidates'] as $group) {
        foreach ($group as $c) {
            expect($json)->not->toContain($c->id)->not->toContain($c->full_name);
        }
    }
    // Session ended after submission.
    expect(auth('voter')->check())->toBeFalse();
});

it('rounds the ballot time down to the day and stores the ballot style only', function () {
    $e = openElection();
    $v = voter();
    $this->actingAs($v, 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)])->assertCreated();

    $b = Ballot::first();
    expect($b->submitted_at->format('H:i:s'))->toBe('00:00:00')->and($b->college)->toBe('CISC');
});

// TC-07: repeat ballot rejected and audited (FR-26, FR-30).
it('rejects a second ballot with 409 and audits the attempt', function () {
    $e = openElection();
    $v = voter();
    $this->actingAs($v, 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)])->assertCreated();

    $this->actingAs($v, 'voter')->getJson('/ballot')->assertStatus(409)->assertJson(['error' => 'already_voted']);
    $this->actingAs($v, 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)])
        ->assertStatus(409)->assertJson(['error' => 'already_voted']);

    expect(Ballot::count())->toBe(1)
        ->and(AuditLog::where('action', 'like', 'Repeat submit rejected%')->where('outcome', 'rejected')->count())->toBe(1);
});

// TC-14: interrupted submit retried with the same key → the same receipt, never a second ballot.
it('returns the original receipt for a retried idempotency key, even after the session ended', function () {
    $e = openElection();
    $v = voter();
    $key = (string) Str::uuid();
    $first = $this->actingAs($v, 'voter')->postJson('/ballot/submit', ['idempotency_key' => $key, 'selections' => validSelections($e)])->assertCreated()->json('receipt_code');

    // Session was invalidated; the browser retries with the same key.
    $this->app['auth']->forgetGuards();
    $retry = $this->postJson('/ballot/submit', ['idempotency_key' => $key, 'selections' => validSelections($e)])->assertOk()->json();

    expect($retry['receipt_code'])->toBe($first)->and($retry['replayed'])->toBeTrue()->and(Ballot::count())->toBe(1);
});

it('reports a committed receipt through the read-only status check after the voter session ends', function () {
    $e = openElection();
    $v = voter();
    $key = (string) Str::uuid();
    $headers = ['X-Election-Id' => $e['election']->id, 'X-Idempotency-Key' => $key];

    $this->withHeaders($headers)->getJson('/ballot/status')
        ->assertOk()->assertExactJson(['status' => 'unknown']);

    $receipt = $this->actingAs($v, 'voter')
        ->postJson('/ballot/submit', ['idempotency_key' => $key, 'selections' => validSelections($e)])
        ->assertCreated()->json('receipt_code');

    $status = $this->withHeaders($headers)->getJson('/ballot/status')
        ->assertOk()->assertExactJson(['status' => 'recorded', 'receipt_code' => $receipt]);

    expect($status->headers->get('Cache-Control'))->toContain('no-store');
});

it('allows a ballot opened before closing to submit within its configured grace period', function () {
    $e = openElection(['end_at' => now()->addMinute(), 'grace_minutes' => 10]);
    $v = voter();
    $key = (string) Str::uuid();

    $this->actingAs($v, 'voter')->get('/ballot')->assertOk();
    $this->actingAs($v, 'voter')->postJson('/ballot/open')
        ->assertOk()->assertJson(['opened' => true]);

    $this->travel(2)->minutes();

    $this->actingAs($v, 'voter')->get('/ballot')->assertOk();
    $this->actingAs($v, 'voter')->postJson('/ballot/submit', [
        'idempotency_key' => $key,
        'selections' => validSelections($e),
    ])->assertCreated();

    expect(Ballot::count())->toBe(1);
});

it('does not reopen a ballot after closing or extend its original opening time', function () {
    $e = openElection(['end_at' => now()->addMinute(), 'grace_minutes' => 10]);
    $v = voter();
    $key = (string) Str::uuid();

    $sessionKey = "ballot.opened.online.{$e['election']->id}";
    $this->actingAs($v, 'voter')->postJson('/ballot/open')->assertOk()->assertJson(['opened' => true]);
    $openedAt = $this->app['session.store']->get($sessionKey);
    $this->travel(9)->minutes();
    $this->actingAs($v, 'voter')->postJson('/ballot/open')->assertOk()->assertJson(['opened' => true]);
    $originalOpen = $this->app['session.store']->get($sessionKey);

    $this->travel(2)->minutes();
    $this->actingAs($v, 'voter')->postJson('/ballot/submit', [
        'idempotency_key' => $key,
        'selections' => validSelections($e),
    ])->assertStatus(403)->assertJson(['error' => 'voting_closed']);

    expect(Ballot::count())->toBe(0)->and($originalOpen)->toBe($openedAt);
});

it('does not allow a ballot to be opened or submitted after closing without an earlier opening', function () {
    $e = openElection(['end_at' => now()->subMinute(), 'grace_minutes' => 10]);
    $v = voter();

    $this->actingAs($v, 'voter')->get('/ballot')->assertStatus(403);
    $this->actingAs($v, 'voter')->postJson('/ballot/open')->assertStatus(403)->assertJson(['error' => 'voting_closed']);
    $this->actingAs($v, 'voter')->postJson('/ballot/submit', [
        'idempotency_key' => (string) Str::uuid(),
        'selections' => validSelections($e),
    ])->assertStatus(403)->assertJson(['error' => 'voting_closed']);

    expect(Ballot::count())->toBe(0);
});

it('allows an opened ballot to use its grace period after staff closes voting early', function () {
    $e = openElection(['end_at' => now()->addHour(), 'onsite_end_at' => now()->addHours(2), 'grace_minutes' => 10]);
    $v = voter();
    $this->travelTo(now()->startOfSecond());
    $this->actingAs($v, 'voter')->postJson('/ballot/open')->assertOk();
    $openedAt = $this->app['session.store']->get("ballot.opened.online.{$e['election']->id}");

    app(VotingControl::class)->act($e['election'], 'close', 'Emergency closure', staff('chief_commissioner'));

    $this->travel(2)->minutes();
    $closedElection = $e['election']->fresh();
    expect($openedAt)->not->toBeNull()
        ->and($closedElection->status->value)->toBe('closed')
        ->and($closedElection->gracePeriodOpen('online', Carbon::parse($openedAt)))->toBeTrue();

    $this->actingAs($v, 'voter')->postJson('/ballot/submit', [
        'idempotency_key' => (string) Str::uuid(),
        'selections' => validSelections($e),
    ])->assertCreated();

    expect(Ballot::count())->toBe(1)
        ->and($closedElection->onsite_end_at->equalTo($closedElection->end_at))->toBeTrue();
});

it('lets election managers configure a bounded grace period', function () {
    $election = openElection()['election']->fresh();
    expect($election->grace_minutes)->toBe(10);

    $data = [
        'name' => $election->name,
        'scope' => $election->scope,
        'college' => $election->college,
        'start_at' => $election->start_at->toDateTimeString(),
        'end_at' => $election->end_at->toDateTimeString(),
        'onsite_end_at' => null,
        'grace_minutes' => 15,
        'online_enabled' => true,
        'onsite_enabled' => true,
        'electronic_ballot_enabled' => true,
        'is_mock' => true,
    ];

    actingAsStaff(staff('system_admin'))->put("/admin/elections/{$election->id}", $data)->assertSessionHas('success');
    expect($election->fresh()->grace_minutes)->toBe(15);

    $data['grace_minutes'] = 61;
    actingAsStaff(staff('system_admin'))->put("/admin/elections/{$election->id}", $data)->assertSessionHasErrors('grace_minutes');
});

// FR-25: server-side validation of every selection.
it('rejects invalid selections with 422 and saves nothing', function (string $case) {
    $e = openElection();
    $v = voter();
    $s = validSelections($e);
    match ($case) {
        'too_many' => $s[$e['president']->id] = [$e['candidates']['president'][0]->id, $e['candidates']['president'][1]->id],
        'wrong_position' => $s[$e['president']->id] = [$e['candidates']['councilor'][0]->id],
        'not_qualified' => $e['candidates']['president'][0]->update(['status' => 'rejected']),
        'duplicate' => $s[$e['councilor']->id] = [$e['candidates']['councilor'][0]->id, $e['candidates']['councilor'][0]->id],
        'other_college' => $s[(string) Str::uuid()] = [],
    };
    $this->actingAs($v, 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => $s])
        ->assertStatus(422);
    expect(VoterParticipation::count())->toBe(0)->and(Ballot::count())->toBe(0)->and(VoteReceipt::count())->toBe(0);
})->with(['too_many', 'wrong_position', 'not_qualified', 'duplicate', 'other_college']);

// FR-23: only university positions and the student's own college positions.
it('shows a CAS student no CISC positions and rejects a CISC selection from them', function () {
    $e = openElection();
    $v = voter(['college' => 'CAS']);
    $this->actingAs($v, 'voter')->get('/ballot')->assertInertia(fn ($p) => $p->has('positions', 2));
    $s = validSelections($e);
    $this->actingAs($v, 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => $s])->assertStatus(422);
});

// TC-15: database failure mid-transaction → nothing saved, no receipt, 503.
it('saves nothing and returns 503 when the database fails mid-transaction', function () {
    $e = openElection();
    $v = voter();
    Ballot::creating(fn () => throw new QueryException('mysql', 'insert into ballots', [], new PDOException('Lost connection')));

    $this->actingAs($v, 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)])
        ->assertStatus(503)->assertJson(['error' => 'service_unavailable'])->assertJsonMissing(['receipt_code']);

    expect(VoterParticipation::count())->toBe(0)->and(VoteReceipt::count())->toBe(0)->and(Ballot::count())->toBe(0);
    Ballot::flushEventListeners();
});

// TC-05: a student not on the approved list is denied with guidance.
it('denies a student who is not on the approved masterlist', function () {
    openElection();
    $this->postJson('/login/code', ['student_id' => '2099-99999'])->assertStatus(403)->assertJson(['error' => 'not_eligible'])
        ->assertJsonFragment(['message' => 'This student ID is not on the approved voter list. If you think this is wrong, ask your college electoral representative or request a correction.']);

    $removed = voter(['removed_at' => now()]);
    $this->actingAs($removed, 'voter')->getJson('/ballot')->assertStatus(403)->assertJson(['error' => 'not_eligible']);
});

it('refuses ballots when voting is closed or suspended', function () {
    $e = openElection();
    $v = voter();
    $e['election']->update(['status' => 'paused']);
    $this->actingAs($v, 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)])->assertStatus(403);
    $e['election']->update(['status' => 'open', 'online_enabled' => false]);
    $this->actingAs($v, 'voter')->getJson('/ballot')->assertStatus(403)->assertJson(['error' => 'voting_closed']);
    expect(Ballot::count())->toBe(0);
});

it('does not tell a voter "already voted" when a different unique key collided', function () {
    $e = openElection();
    $v = voter();
    SubmissionToken::creating(fn () => throw new UniqueConstraintViolationException('mysql', 'insert into submission_tokens', [], new PDOException('Duplicate entry')));

    $this->actingAs($v, 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)])
        ->assertStatus(503)->assertJson(['error' => 'service_unavailable']);
    expect(VoterParticipation::count())->toBe(0)->and(Ballot::count())->toBe(0);
    SubmissionToken::flushEventListeners();
});

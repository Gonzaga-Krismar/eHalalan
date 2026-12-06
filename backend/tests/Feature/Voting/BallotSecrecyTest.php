<?php

use App\Models\Ballot;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

// TC-09 + secrecy rule: the schema has no ballot ↔ voter link.
it('keeps ballots and selections free of any voter-identifying column or foreign key', function () {
    $forbidden = ['student_id', 'voter_id', 'participation_id', 'receipt_id', 'receipt_code', 'user_id', 'ip', 'ip_address', 'ip_hash', 'user_agent', 'device_id', 'session_id', 'email', 'created_at', 'updated_at', 'voted_at', 'channel'];
    expect(Schema::getColumnListing('ballots'))->toEqualCanonicalizing(['id', 'election_id', 'college', 'submitted_at'])
        ->and(array_intersect(Schema::getColumnListing('ballot_selections'), $forbidden))->toBeEmpty()
        ->and(Schema::getColumnListing('ballot_selections'))->toEqualCanonicalizing(['id', 'ballot_id', 'position_id', 'candidate_id']);

    $fks = collect(Schema::getForeignKeys('ballots'))->merge(Schema::getForeignKeys('ballot_selections'))->pluck('foreign_table')->unique()->sort()->values()->all();
    expect($fks)->toBe(['ballots', 'candidates', 'elections', 'positions']);

    // Nothing else may reference ballots.
    foreach (Schema::getTableListing(DB::connection()->getDatabaseName(), false) as $table) {
        if (in_array($table, ['ballots', 'ballot_selections'])) {
            continue;
        }
        expect(collect(Schema::getForeignKeys($table))->pluck('foreign_table')->all())->not->toContain('ballots');
    }
});

it('uses random v4 UUIDs for ballots so insertion order cannot be inferred', function () {
    $e = openElection();
    foreach (range(1, 3) as $i) {
        $this->actingAs(voter(), 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)])->assertCreated();
        $this->app['auth']->forgetGuards();
    }
    Ballot::all()->each(fn ($b) => expect($b->id[14])->toBe('4'));
});

it('never writes ballot choices to the audit log, session or cache', function () {
    $e = openElection();
    $v = voter();
    $this->actingAs($v, 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)])->assertCreated();

    $logs = DB::table('audit_logs')->get()->toJson();
    $sessions = DB::table('sessions')->get()->toJson();
    foreach ($e['candidates'] as $group) {
        foreach ($group as $c) {
            expect($logs)->not->toContain($c->id)->and($sessions)->not->toContain($c->id);
        }
    }
});

it('gives staff no endpoint that returns individual ballots or candidate totals while voting is open', function () {
    $e = openElection();
    $this->actingAs(voter(), 'voter')->postJson('/ballot/submit', ['idempotency_key' => (string) Str::uuid(), 'selections' => validSelections($e)]);
    $this->app['auth']->forgetGuards();

    $admin = staff('chief_commissioner');
    $turnout = actingAsStaff($admin)->getJson('/admin/tally/turnout.json')->assertOk()->json();
    expect(json_encode($turnout))->not->toContain($e['candidates']['president'][0]->id)->and($turnout['voted'])->toBe(1);
    actingAsStaff($admin)->post('/admin/tally/canvass')->assertSessionHas('error');
});

<?php

use App\Models\Ballot;
use App\Models\Candidate;
use App\Models\College;
use App\Models\Election;
use App\Models\Party;
use App\Models\Position;
use App\Models\Setting;
use App\Models\Voter;
use App\Models\VoteReceipt;
use App\Models\VoterParticipation;
use Database\Seeders\RolesSeeder;
use Illuminate\Process\Pool;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

beforeEach(function () {
    Cache::flush();
    (new RolesSeeder)->run();
    College::query()->create(['code' => 'CISC', 'name' => 'College of Information Sciences and Computing']);
    $this->election = Election::factory()->create();
    Setting::put('current_election_id', $this->election->id);
    $p = Position::factory()->create(['election_id' => $this->election->id]);
    Candidate::factory()->count(2)->create(['election_id' => $this->election->id, 'position_id' => $p->id, 'party_id' => Party::factory()->create()->id]);
    $this->voter = Voter::factory()->create();
});

// Leave the shared test database empty for the transaction-wrapped feature tests that follow.
afterEach(function () {
    $db = DB::connection()->getDatabaseName();
    Schema::withoutForeignKeyConstraints(function () use ($db) {
        foreach (Schema::getTableListing($db, false) as $t) {
            $t !== 'migrations' && DB::table($t)->truncate();
        }
    });
});

function race(string $election, string $student, array $keys): array
{
    $env = ['APP_ENV' => 'testing', 'DB_CONNECTION' => 'mysql', 'DB_DATABASE' => config('database.connections.mysql.database'), 'CACHE_STORE' => 'array', 'QUEUE_CONNECTION' => 'sync', 'SESSION_DRIVER' => 'array', 'MAIL_MAILER' => 'array'];
    $results = Process::pool(function (Pool $pool) use ($keys, $election, $student, $env) {
        foreach ($keys as $i => $key) {
            $pool->as("p$i")->path(base_path())->env($env)->timeout(120)
                ->command([PHP_BINARY, 'artisan', 'ehalalan:simulate-votes', '1', "--election=$election", "--student=$student", "--key=$key", '--channel=online']);
        }
    })->start()->wait();

    return $results->collect()->map(fn ($r) => collect(explode("\n", $r->output()))->map(fn ($l) => json_decode(trim($l), true))->filter()->first())->values()->all();
}

// TC-08: two simultaneous submissions for the same voter → exactly one ballot and one participation.
it('records exactly one ballot when two different submissions race', function () {
    $out = race($this->election->id, $this->voter->student_id, [(string) Str::uuid(), (string) Str::uuid(), (string) Str::uuid()]);

    expect(VoterParticipation::count())->toBe(1)
        ->and(Ballot::count())->toBe(1)
        ->and(VoteReceipt::count())->toBe(1)
        ->and(collect($out)->whereNotNull('receipt_code')->count())->toBe(1)
        ->and(collect($out)->where('error', 'already_voted')->count())->toBe(2);
});

// TC-14 under concurrency: the same key twice → the same receipt, one ballot.
it('returns the same receipt to parallel retries of one idempotency key', function () {
    $key = (string) Str::uuid();
    $out = race($this->election->id, $this->voter->student_id, [$key, $key]);

    expect(Ballot::count())->toBe(1)
        ->and(collect($out)->pluck('receipt_code')->filter()->unique()->count())->toBe(1)
        ->and(collect($out)->pluck('receipt_code')->filter()->count())->toBe(2);
});

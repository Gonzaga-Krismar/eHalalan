<?php

use App\Models\Candidate;
use App\Models\College;
use App\Models\Election;
use App\Models\ElectionReadinessCheck;
use App\Models\Party;
use App\Models\Position;
use App\Models\Setting;
use App\Models\User;
use App\Models\Voter;
use Database\Seeders\RolesSeeder;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->beforeEach(function () {
        Cache::flush();
        (new RolesSeeder)->run();
        foreach ([['CISC', 'College of Information Sciences and Computing'], ['CAS', 'College of Arts and Sciences']] as $i => [$code, $name]) {
            College::query()->create(['code' => $code, 'name' => $name, 'polling_place' => "$code Lobby", 'sort_order' => $i]);
        }
    })
    ->in('Feature');

/** A staff user with a role, signed in with the second factor passed. */
function staff(string $role, array $attrs = []): User
{
    $user = User::factory()->create($attrs + (in_array($role, ['college_rep', 'polling_officer']) ? ['college' => 'CISC'] : []));
    $user->syncRoles([$role]);

    return $user;
}

function actingAsStaff(User $user): TestCase
{
    return test()->actingAs($user, 'web')->withSession(['staff_2fa_passed' => true, 'staff_last_seen' => time()]);
}

function actingAsPollingOfficer(User $user): TestCase
{
    if (! $user->polling_pin_hash) {
        $user->forceFill(['polling_pin_hash' => Hash::make('286419')])->save();
    }

    return actingAsStaff($user)->withSession(['polling_pin_unlocked' => true]);
}

function voter(array $attrs = []): Voter
{
    return Voter::factory()->create($attrs);
}

/**
 * An open election with President (1 seat, 2 qualified), Councilor (2 seats, 3 qualified) and a CISC College Councilor (1 seat, 2 qualified).
 *
 * @return array{election: Election, president: Position, councilor: Position, cisc: Position, candidates: array<string, Candidate[]>}
 */
function openElection(array $attrs = []): array
{
    $election = Election::factory()->create($attrs);
    Setting::put('current_election_id', $election->id);
    $party = Party::factory()->create();
    $president = Position::factory()->create(['election_id' => $election->id, 'title' => 'President', 'seats' => 1, 'sort_order' => 0]);
    $councilor = Position::factory()->create(['election_id' => $election->id, 'title' => 'Councilor', 'seats' => 2, 'sort_order' => 1]);
    $cisc = Position::factory()->create(['election_id' => $election->id, 'title' => 'College Councilor', 'seats' => 1, 'college' => 'CISC', 'sort_order' => 2]);
    $make = fn (Position $p, int $n) => Candidate::factory()->count($n)->create(['election_id' => $election->id, 'position_id' => $p->id, 'party_id' => $party->id])->all();

    return [
        'election' => $election,
        'president' => $president,
        'councilor' => $councilor,
        'cisc' => $cisc,
        'candidates' => ['president' => $make($president, 2), 'councilor' => $make($councilor, 3), 'cisc' => $make($cisc, 2)],
    ];
}

function completeVotingReadiness(Election $election): void
{
    $election->update(['voter_list_frozen_at' => now()]);
    staff('polling_officer', ['college' => 'CISC']);
    staff('polling_officer', ['college' => 'CAS']);
    staff('chief_commissioner');
    staff('canvassing_head');

    foreach (['test_ballot', 'email_check'] as $key) {
        ElectionReadinessCheck::query()->updateOrCreate(
            ['election_id' => $election->id, 'key' => $key],
            ['passed' => true, 'detail' => 'Test check passed.', 'checked_at' => now()],
        );
    }
}

/** Valid selections for a CISC voter. */
function validSelections(array $e): array
{
    return [
        $e['president']->id => [$e['candidates']['president'][0]->id],
        $e['councilor']->id => [$e['candidates']['councilor'][0]->id, $e['candidates']['councilor'][1]->id],
        $e['cisc']->id => [],
    ];
}

// TC-08 runs real parallel PHP processes, so its data must be committed (no wrapping transaction).
pest()->extend(TestCase::class)
    ->use(DatabaseTruncation::class)
    ->in('Concurrency');

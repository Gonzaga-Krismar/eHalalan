<?php

use App\Models\Candidate;
use Inertia\Testing\AssertableInertia as Assert;

it('previews the positions and qualified candidates for the selected college', function () {
    $e = openElection();
    Candidate::factory()->create([
        'election_id' => $e['election']->id,
        'position_id' => $e['president']->id,
        'status' => 'pending',
    ]);
    $url = "/admin/elections/{$e['election']->id}/preview";

    actingAsStaff(staff('elecom_officer'))->get($url.'?college=CISC')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/elections/Preview')
            ->where('selectedCollege', 'CISC')
            ->has('positions', 3)
            ->where('positions.0.title', 'President')
            ->has('positions.0.candidates', 2)
            ->where('positions.2.title', 'College Councilor')
            ->has('positions.2.candidates', 2));

    actingAsStaff(staff('elecom_officer'))->get($url.'?college=CAS')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('selectedCollege', 'CAS')
            ->has('positions', 2)
            ->where('positions.1.title', 'Councilor'));
});

it('keeps a college election preview within its configured college', function () {
    $e = openElection(['scope' => 'college', 'college' => 'CISC']);
    $url = "/admin/elections/{$e['election']->id}/preview";

    actingAsStaff(staff('elecom_officer'))->get($url)
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('selectedCollege', 'CISC')
            ->has('positions', 3));

    actingAsStaff(staff('elecom_officer'))->get($url.'?college=CAS')->assertForbidden();
});

it('allows college representatives to preview only their own college ballot', function () {
    $e = openElection();
    $url = "/admin/elections/{$e['election']->id}/preview";

    actingAsStaff(staff('college_rep', ['college' => 'CISC']))->get($url)
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('selectedCollege', 'CISC')
            ->has('positions', 3));

    actingAsStaff(staff('college_rep', ['college' => 'CISC']))->get($url.'?college=CAS')->assertForbidden();

    $otherCollegeElection = openElection(['scope' => 'college', 'college' => 'CAS']);
    actingAsStaff(staff('college_rep', ['college' => 'CISC']))
        ->get("/admin/elections/{$otherCollegeElection['election']->id}/preview")
        ->assertForbidden();
});

it('requires voting view permission to see a ballot preview', function () {
    $e = openElection();

    actingAsStaff(staff('system_admin'))->get("/admin/elections/{$e['election']->id}/preview")->assertForbidden();
});

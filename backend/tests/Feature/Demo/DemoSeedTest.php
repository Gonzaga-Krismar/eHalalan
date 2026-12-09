<?php

use App\Domain\Voting\Services\ReadinessChecklist;
use App\Models\College;
use App\Models\Election;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;

it('seeds candidates and polling officers for every college in the demo election', function () {
    $this->seed(DatabaseSeeder::class);

    $election = Election::query()->where('name', 'HALALAN 2027')->firstOrFail();
    $checks = collect(app(ReadinessChecklist::class)->items($election))->keyBy('key');
    $qualifiedCandidatesByCollege = $election->positions()
        ->whereNotNull('college')
        ->withCount(['candidates as qualified_candidates_count' => fn ($query) => $query->where('status', 'qualified')])
        ->get();
    $assignedColleges = User::query()->role('polling_officer')
        ->where('is_active', true)
        ->whereIn('college', College::query()->select('code'))
        ->distinct()
        ->count('college');

    expect($checks->get('positions_have_candidates')['done'])->toBeTrue()
        ->and($checks->get('officers_assigned')['done'])->toBeTrue()
        ->and($qualifiedCandidatesByCollege->every(fn ($position) => $position->qualified_candidates_count >= 2))->toBeTrue()
        ->and($assignedColleges)->toBe(College::query()->count());
});

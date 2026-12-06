<?php

namespace Database\Factories;

use App\Models\Voter;
use Illuminate\Database\Eloquent\Factories\Factory;

class CandidateFactory extends Factory
{
    public function definition(): array
    {
        return [
            'student_id' => fn () => Voter::factory()->create()->student_id,
            'full_name' => fake()->name(),
            'status' => 'qualified',
            'platform' => 'A plan of action for every student, with open forums and transparent budgets.',
            'submitted_at' => now()->subDays(10),
        ];
    }
}

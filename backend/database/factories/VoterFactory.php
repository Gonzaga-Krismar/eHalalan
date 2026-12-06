<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

class VoterFactory extends Factory
{
    public function definition(): array
    {
        $id = sprintf('%d-%05d', fake()->numberBetween(2022, 2026), fake()->unique()->numberBetween(1, 99999));

        return [
            'student_id' => $id,
            'full_name' => fake()->name(),
            'college' => 'CISC',
            'program' => 'BS Information Technology',
            'year_level' => fake()->numberBetween(1, 4),
            'enrollment_status' => 'enrolled',
            'email' => strtolower($id).'@student.cmu.test',
            'email_verified_at' => now(),
            'consent_at' => now(),
            'activated_at' => now(),
        ];
    }

    public function notActivated(): static
    {
        return $this->state(['email' => null, 'email_verified_at' => null, 'activated_at' => null, 'consent_at' => null]);
    }
}

<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

class ElectionFactory extends Factory
{
    public function definition(): array
    {
        return [
            'name' => 'HALALAN TEST',
            'scope' => 'university',
            'start_at' => now()->subHour(),
            'end_at' => now()->addHours(8),
            'status' => 'open',
            'is_mock' => true,
        ];
    }

    public function closed(): static
    {
        return $this->state(['status' => 'closed', 'start_at' => now()->subHours(10), 'end_at' => now()->subHour()]);
    }
}

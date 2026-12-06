<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

class CollegeFactory extends Factory
{
    public function definition(): array
    {
        return ['code' => strtoupper(fake()->unique()->lexify('C???')), 'name' => 'College of '.fake()->word(), 'polling_place' => 'Lobby'];
    }
}

<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

class PositionFactory extends Factory
{
    public function definition(): array
    {
        return ['title' => 'President', 'seats' => 1, 'sort_order' => 0];
    }
}

<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

class IncidentFactory extends Factory
{
    public function definition(): array
    {
        return ['type' => 'minor_offense', 'subject' => 'Posters outside approved areas', 'filed_at' => now(), 'status' => 'open', 'reported_by_type' => 'staff'];
    }
}

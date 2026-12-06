<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

class AnnouncementFactory extends Factory
{
    public function definition(): array
    {
        $title = fake()->sentence(4);

        return ['type' => 'announcement', 'title' => $title, 'slug' => Str::slug($title).'-'.Str::random(4), 'body' => '<p>Body</p>', 'status' => 'published', 'published_at' => now()];
    }
}

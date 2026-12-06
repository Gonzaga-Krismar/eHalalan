<?php

use App\Domain\Shared\Enums\ElectionStatus;
use App\Models\Election;
use Illuminate\Support\Facades\Schedule;

// Open/close voting on time and publish scheduled posts.
Schedule::command('ehalalan:tick')->everyMinute()->withoutOverlapping();

// Backups (NFR-18, NFR-20): daily, and every 15 minutes while voting is open (RPO ≤ 15 min).
Schedule::command('backup:run --only-db')->dailyAt('01:30');
Schedule::command('backup:run --only-db')->everyFifteenMinutes()
    ->when(fn () => Election::query()->whereIn('status', [ElectionStatus::Open->value, ElectionStatus::Paused->value])->exists());
Schedule::command('backup:clean')->dailyAt('02:00');

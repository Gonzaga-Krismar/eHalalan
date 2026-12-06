<?php

namespace App\Console\Commands;

use App\Domain\Shared\Services\Audit;
use App\Models\Election;
use App\Models\ElectionPhase;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

/** Moves the MOCK election's calendar so "now" falls in a chosen stage. Demos only; refuses real elections. */
class DemoStage extends Command
{
    protected $signature = 'ehalalan:demo-stage {stage : filing|campaign|voting|closed|april}';

    protected $description = 'Shift the mock election calendar so the chosen stage is happening now (demo only).';

    public function handle(): int
    {
        $election = Election::current();
        if (! $election?->is_mock) {
            $this->error('Refused: the current election is not a mock election.');

            return self::FAILURE;
        }
        $stage = $this->argument('stage');
        $now = now();
        // V = voting day. Offsets in days, matching the A.3 calendar shape.
        [$v, $status, $start, $end] = match ($stage) {
            'filing' => [$now->copy()->addDays(25)->startOfDay(), 'draft', null, null],
            'campaign' => [$now->copy()->addDays(10)->startOfDay(), 'draft', null, null],
            'voting' => [$now->copy()->startOfDay(), 'open', $now->copy()->subHour(), $now->copy()->addHours(8)],
            'closed' => [$now->copy()->startOfDay(), 'closed', $now->copy()->subHours(10), $now->copy()->subMinutes(30)],
            'april' => [Carbon::parse('2027-04-29'), 'draft', null, null],
            default => [null, null, null, null],
        };
        if (! $v) {
            $this->error('Unknown stage.');

            return self::FAILURE;
        }
        $start ??= $v->copy()->setTime(8, 0);
        $end ??= $v->copy()->setTime(17, 0);
        $d = fn (int $days, int $h = 0, int $m = 0) => $v->copy()->addDays($days)->setTime($h, $m);
        $phases = [
            'election_period' => [$d(-28), $d(6, 23, 59)],
            'filing' => [$d(-28, 8), $d(-22, 23, 59)],
            'screening' => [$d(-21, 8), $d(-20, 17)],
            'campaign' => [$d(-19), $d(-1, 23, 59)],
            'voter_list_freeze' => [$d(-7), null],
            'miting_de_avance' => [$d(-3, 15), $d(-3, 21)],
            'voting' => [$start, $end],
            'proclamation' => [$end->copy()->addHour(), $d(4, 17)],
            'complaints' => [$end->copy()->addHour(), $d(5, 17)],
        ];
        foreach ($phases as $key => [$s, $e]) {
            ElectionPhase::query()->where(['election_id' => $election->id, 'phase' => $key])->update(['starts_at' => $s, 'ends_at' => $e]);
        }
        $election->update([
            'start_at' => $start, 'end_at' => $end, 'onsite_end_at' => $end->copy()->addMinutes(30),
            'voter_list_frozen_at' => $d(-7), 'status' => $status, 'online_enabled' => true, 'onsite_enabled' => true,
        ]);
        Cache::increment('public_cache_version');
        Audit::log("Demo: moved mock election calendar to stage {$stage}", 'system', $election);
        $this->info("{$election->name} is now in stage '{$stage}' (status {$status}). Voting: {$start} – {$end}.");

        return self::SUCCESS;
    }
}

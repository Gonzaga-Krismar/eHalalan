<?php

namespace App\Support;

use App\Models\Election;
use App\Models\ElectionPhase;
use Illuminate\Support\Facades\Cache;

class Context
{
    /** Election that staff pages work on (election switcher), defaulting to the current election. */
    public static function adminElection(): ?Election
    {
        $id = session('admin_election_id');

        return ($id ? Election::query()->find($id) : null) ?? Election::current();
    }

    public static function adminElectionOrFail(): Election
    {
        return self::adminElection() ?? abort(404, 'No election has been set up yet.');
    }

    public static function cacheKey(string $key): string
    {
        return 'public:'.Cache::get('public_cache_version', 1).':'.$key;
    }

    /** Small summary of an election for headers and the public home. */
    public static function summary(?Election $e): ?array
    {
        if (! $e) {
            return null;
        }
        $e->loadMissing('phases');
        $now = now();
        $current = $e->phases->filter(fn (ElectionPhase $p) => $p->starts_at->lte($now) && ($p->ends_at === null || $p->ends_at->gte($now)))->sortByDesc('starts_at')->first();
        $next = $e->phases->filter(fn (ElectionPhase $p) => $p->starts_at->gt($now))->sortBy('starts_at')->first();

        return [
            'id' => $e->id,
            'name' => $e->name,
            'scope' => $e->scope,
            'college' => $e->college,
            'status' => $e->status->value,
            'status_label' => $e->status->label(),
            'recovery_mode' => $e->recovery_mode,
            'live_tally_status' => $e->live_tally_status,
            'is_mock' => $e->is_mock,
            'start_at' => $e->start_at->toIso8601String(),
            'end_at' => $e->end_at->toIso8601String(),
            'onsite_end_at' => $e->onsite_end_at?->toIso8601String(),
            'online_open' => $e->channelOpen('online'),
            'onsite_open' => $e->channelOpen('onsite'),
            'online_enabled' => $e->online_enabled,
            'onsite_enabled' => $e->onsite_enabled,
            'certified_at' => $e->certified_at?->toIso8601String(),
            'results_published_at' => $e->results_published_at?->toIso8601String(),
            'frozen_at' => $e->voter_list_frozen_at?->toIso8601String(),
            'phase' => $current ? ['key' => $current->phase, 'label' => self::phaseLabel($current->phase)] : null,
            'next_phase' => $next ? ['key' => $next->phase, 'label' => self::phaseLabel($next->phase), 'starts_at' => $next->starts_at->toIso8601String()] : null,
        ];
    }

    public static function phaseLabel(string $key): string
    {
        return [
            'election_period' => 'Election period',
            'filing' => 'Filing of candidacy',
            'screening' => 'Screening',
            'campaign' => 'Campaign period',
            'voter_list_freeze' => 'Voter list frozen',
            'miting_de_avance' => 'Miting de avance',
            'voting' => 'Voting',
            'proclamation' => 'Proclamation',
            'complaints' => 'Complaints period',
        ][$key] ?? $key;
    }
}

<?php

namespace App\Http\Controllers\Public;

use App\Domain\Tally\Services\TallyService;
use App\Domain\Voting\Services\LiveTally;
use App\Http\Controllers\Controller;
use App\Models\Election;
use Inertia\Inertia;

class LiveTallyController extends Controller
{
    public function __invoke(LiveTally $liveTally, TallyService $tallies)
    {
        $election = Election::current();

        return Inertia::render('public/LiveTally', [
            'election' => $election?->only(['name', 'status']),
            'liveTally' => $election ? $liveTally->publicState($election) : ['status' => 'off', 'positions' => [], 'updatedAt' => null, 'pausedReason' => null],
            'turnout' => $election && ! $election->recovery_mode ? $tallies->turnout($election) : null,
        ]);
    }
}

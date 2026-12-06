<?php

namespace App\Domain\Voting\Services;

use App\Models\Election;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;

class BallotSessions
{
    public function openedAt(Request $request, Election $election, string $channel): ?CarbonInterface
    {
        $openedAt = $request->session()->get($this->key($election, $channel));

        return is_string($openedAt) ? Carbon::parse($openedAt) : null;
    }

    public function markOpened(Request $request, Election $election, string $channel): CarbonInterface
    {
        $openedAt = $this->openedAt($request, $election, $channel);
        if ($openedAt) {
            return $openedAt;
        }

        $openedAt = now();
        $request->session()->put($this->key($election, $channel), $openedAt->toIso8601String());

        return $openedAt;
    }

    private function key(Election $election, string $channel): string
    {
        return "ballot.opened.{$channel}.{$election->id}";
    }
}

<?php

namespace App\Console\Commands;

use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Tally\Services\TallyService;
use App\Domain\Voting\Services\BallotSubmission;
use App\Models\Candidate;
use App\Models\Election;
use App\Models\Voter;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

/** Casts random valid ballots through the real submission service. Mock elections only. */
class SimulateVotes extends Command
{
    protected $signature = 'ehalalan:simulate-votes {count=100} {--election=} {--student=} {--key=} {--channel=}';

    protected $description = 'Cast synthetic ballots in a MOCK election through the real ballot service (demo and tests).';

    public function handle(BallotSubmission $submission, TallyService $tally): int
    {
        $election = $this->option('election') ? Election::query()->find($this->option('election')) : Election::current();
        if (! $election || ! $election->is_mock) {
            $this->error('Refused: simulate-votes runs only on mock elections (is_mock = true).');

            return self::FAILURE;
        }
        if (! $election->isOpen()) {
            $this->error('Voting is not open for '.$election->name.'. Open it in Voting control first.');

            return self::FAILURE;
        }

        $qualified = Candidate::query()->where('election_id', $election->id)->where('status', 'qualified')->get(['id', 'position_id'])->groupBy('position_id');
        $positions = $election->positions()->get();

        $voters = $this->option('student')
            ? Voter::query()->whereKey(strtoupper($this->option('student')))->get()
            : $tally->eligibleQuery($election)->whereDoesntHave('participations', fn ($q) => $q->where('election_id', $election->id))
                ->inRandomOrder()->limit((int) $this->argument('count'))->get();

        $ok = $rejected = 0;
        foreach ($voters as $voter) {
            $selections = [];
            foreach ($positions->filter(fn ($p) => $p->college === null || $p->college === $voter->college) as $p) {
                $pool = ($qualified[$p->id] ?? collect())->pluck('id')->shuffle();
                $n = random_int(1, 100) <= 6 ? 0 : random_int(1, max(1, min($p->maxVotes(), $pool->count())));
                $selections[$p->id] = $pool->take($n)->values()->all();
            }
            $channel = $this->option('channel') ?? ($voter->isActivated() && random_int(0, 2) ? 'online' : 'onsite');
            try {
                $r = $submission->submit($voter, $election, $selections, $this->option('key') ?? (string) Str::uuid(), $channel);
                $ok++;
                if ($this->option('student')) {
                    $this->line(json_encode(['receipt_code' => $r['receipt_code'], 'replayed' => $r['replayed']]));
                }
            } catch (DomainError $e) {
                $rejected++;
                if ($this->option('student')) {
                    $this->line(json_encode(['error' => $e->error, 'status' => $e->status]));
                }
            }
        }
        $this->info("Recorded {$ok} ballots, {$rejected} rejected.");

        return self::SUCCESS;
    }
}

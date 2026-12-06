<?php

namespace App\Domain\Tally\Services;

use App\Models\Ballot;
use App\Models\BallotSelection;
use App\Models\Election;
use App\Models\PaperTally;
use App\Models\TieResolution;
use App\Models\Voter;
use App\Models\VoteReceipt;
use App\Models\VoterParticipation;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Counts are always recomputed from raw ballots (plus verified paper tallies). Totals are never edited by hand.
 */
class TallyService
{
    public function eligibleQuery(Election $election)
    {
        return Voter::query()
            ->whereNull('removed_at')
            ->whereIn(DB::raw('LOWER(enrollment_status)'), config('ehalalan.eligible_statuses'))
            ->when($election->scope === 'college', fn ($q) => $q->where('college', $election->college));
    }

    /** Turnout only: safe to show while voting is open (no candidate totals). Cached 30 s (NFR-04). */
    public function turnout(Election $election, ?string $college = null, bool $fresh = false): array
    {
        $key = "turnout:{$election->id}:".($college ?? 'all');
        if ($fresh) {
            Cache::forget($key);
        }

        return Cache::remember($key, 30, function () use ($election, $college) {
            // Base = eligible now, plus anyone who voted and was later removed, so turnout never exceeds 100%.
            $eligibleIds = $this->eligibleQuery($election)->select('student_id');
            $votedIds = VoterParticipation::query()->where('election_id', $election->id)->select('student_id');
            $eligibleByCollege = Voter::query()
                ->where(fn ($q) => $q->whereIn('student_id', $eligibleIds)->orWhereIn('student_id', $votedIds))
                ->when($college, fn ($q) => $q->where('college', $college))
                ->selectRaw('college, COUNT(*) as n')->groupBy('college')->pluck('n', 'college');

            $votedRows = VoterParticipation::query()
                ->join('voters', 'voters.student_id', '=', 'voter_participations.student_id')
                ->where('voter_participations.election_id', $election->id)
                ->when($college, fn ($q) => $q->where('voters.college', $college))
                ->selectRaw('voters.college as college, voter_participations.channel as channel, COUNT(*) as n')
                ->groupBy('voters.college', 'voter_participations.channel')
                ->get();

            $colleges = DB::table('colleges')->orderBy('sort_order')->pluck('name', 'code');
            $by = [];
            foreach ($eligibleByCollege as $code => $n) {
                $by[$code] = ['code' => $code, 'name' => $colleges[$code] ?? $code, 'eligible' => (int) $n, 'voted' => 0];
            }
            foreach ($votedRows as $r) {
                $by[$r->college] ??= ['code' => $r->college, 'name' => $colleges[$r->college] ?? $r->college, 'eligible' => 0, 'voted' => 0];
                $by[$r->college]['voted'] += (int) $r->n;
            }
            foreach ($by as &$row) {
                $row['pct'] = $row['eligible'] ? round($row['voted'] * 100 / $row['eligible'], 1) : 0.0;
            }
            unset($row);
            usort($by, fn ($a, $b) => $b['pct'] <=> $a['pct']);

            $eligible = array_sum(array_column($by, 'eligible'));
            $voted = (int) $votedRows->sum('n');

            return [
                'eligible' => $eligible,
                'voted' => $voted,
                'pct' => $eligible ? round($voted * 100 / $eligible, 1) : 0.0,
                'online' => (int) $votedRows->where('channel', 'online')->sum('n'),
                'onsite' => (int) $votedRows->where('channel', 'onsite')->sum('n'),
                'by_college' => array_values($by),
                'updated_at' => now()->toIso8601String(),
            ];
        });
    }

    /** Reconciliation counts (UC-03): receipts = ballots = participations. */
    public function counts(Election $election): array
    {
        return [
            'participations' => VoterParticipation::query()->where('election_id', $election->id)->count(),
            'receipts' => VoteReceipt::query()->whereHas('participation', fn ($q) => $q->where('election_id', $election->id))->count(),
            'ballots' => Ballot::query()->where('election_id', $election->id)->count(),
        ];
    }

    /** Candidate totals per position with winners and ties. Staff only, and only after voting closes. */
    public function totals(Election $election): array
    {
        $electronic = BallotSelection::query()
            ->join('ballots', 'ballots.id', '=', 'ballot_selections.ballot_id')
            ->where('ballots.election_id', $election->id)
            ->selectRaw('ballot_selections.position_id as position_id, ballot_selections.candidate_id as candidate_id, COUNT(*) as n')
            ->groupBy('ballot_selections.position_id', 'ballot_selections.candidate_id')
            ->get()
            ->groupBy('position_id');

        $paper = PaperTally::query()->where('election_id', $election->id)->whereNotNull('verified_at')
            ->selectRaw('position_id, candidate_id, SUM(votes) as n')
            ->groupBy('position_id', 'candidate_id')->get()->groupBy('position_id');

        $resolutions = TieResolution::query()->where('election_id', $election->id)->latest()->get()->unique('position_id')->keyBy('position_id');

        $positions = $election->positions()->with(['candidates' => fn ($q) => $q->where('status', 'qualified')->with('party:id,name,acronym')])->get();

        return $positions->map(function ($position) use ($electronic, $paper, $resolutions) {
            $e = ($electronic[$position->id] ?? collect())->mapWithKeys(fn ($r) => [$r->candidate_id ?? 'blank' => (int) $r->n]);
            $p = ($paper[$position->id] ?? collect())->mapWithKeys(fn ($r) => [$r->candidate_id ?? 'blank' => (int) $r->n]);

            $rows = $position->candidates->map(fn ($c) => [
                'id' => $c->id,
                'full_name' => $c->full_name,
                'party' => $c->party?->name ?? 'Independent',
                'electronic' => $e[$c->id] ?? 0,
                'paper' => $p[$c->id] ?? 0,
                'votes' => ($e[$c->id] ?? 0) + ($p[$c->id] ?? 0),
            ])->sortBy([['votes', 'desc'], ['full_name', 'asc']])->values()->all();

            [$rows, $tie] = $this->rank($rows, $position->seats, $resolutions[$position->id] ?? null);

            return [
                'id' => $position->id,
                'title' => $position->title,
                'seats' => $position->seats,
                'college' => $position->college,
                'candidates' => $rows,
                'blank' => ($e['blank'] ?? 0) + ($p['blank'] ?? 0),
                'tie' => $tie,
            ];
        })->values()->all();
    }

    /**
     * Marks winners. A tie exists when the last winning seat and the next candidate have the same (non-zero)
     * votes. ELECOM resolves it (Art. III); until then the tied candidates are flagged, not winners.
     */
    private function rank(array $rows, int $seats, ?TieResolution $resolution): array
    {
        foreach ($rows as &$r) {
            $r['status'] = null;
        }
        unset($r);
        if (! $rows || $seats < 1) {
            return [$rows, null];
        }

        $boundary = $rows[min($seats, count($rows)) - 1]['votes'];
        $next = $rows[$seats]['votes'] ?? null;
        $tied = $next !== null && $next === $boundary && $boundary > 0;

        if (! $tied) {
            foreach ($rows as $i => &$r) {
                $r['status'] = $i < $seats && $r['votes'] > 0 ? 'winner' : null;
            }

            return [$rows, null];
        }

        $above = array_values(array_filter($rows, fn ($r) => $r['votes'] > $boundary));
        $group = array_values(array_filter($rows, fn ($r) => $r['votes'] === $boundary));
        $open = $seats - count($above);
        $groupIds = array_column($group, 'id');
        $resolved = $resolution && ! array_diff($groupIds, $resolution->candidate_ids) && ! array_diff($resolution->candidate_ids, $groupIds);

        foreach ($rows as &$r) {
            if ($r['votes'] > $boundary) {
                $r['status'] = 'winner';
            } elseif ($r['votes'] === $boundary) {
                $r['status'] = $resolved ? (in_array($r['id'], $resolution->winner_ids, true) ? 'winner' : null) : 'tie';
            }
        }
        unset($r);

        return [$rows, [
            'candidate_ids' => $groupIds,
            'open_seats' => $open,
            'votes' => $boundary,
            'resolved' => $resolved,
            'method' => $resolved ? $resolution->method : null,
            'notes' => $resolved ? $resolution->notes : null,
        ]];
    }
}

<?php

namespace App\Domain\Tally\Services;

use App\Domain\Shared\Enums\ElectionStatus;
use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Domain\Voting\Services\VotingControl;
use App\Models\CanvassReport;
use App\Models\Election;
use App\Models\Incident;
use App\Models\Position;
use App\Models\TieResolution;
use App\Models\User;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/** Canvass report (A.19): Draft → For proclamation → Certified, with four-eyes certification (FR-34..37). */
class CanvassService
{
    public function __construct(private TallyService $tally) {}

    public function generate(Election $election, User $by): CanvassReport
    {
        if (! $election->status->isAfterVoting()) {
            throw new DomainError('still_open', 'The canvass can be generated only after voting closes.', 409);
        }
        if ($election->status === ElectionStatus::Certified || $election->status === ElectionStatus::Archived) {
            throw new DomainError('already_certified', 'Results for this election are already certified.', 409);
        }

        return DB::transaction(function () use ($election, $by) {
            $election = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            if (! $election->status->isAfterVoting() || $election->status === ElectionStatus::Certified) {
                throw new DomainError('invalid_state', 'The election changed. Reload and try again.', 409);
            }
            $counts = $this->tally->counts($election);
            $reconciled = $counts['receipts'] === $counts['ballots'] && $counts['ballots'] === $counts['participations'];
            $turnout = $this->tally->turnout($election, fresh: true);

            CanvassReport::query()->where('election_id', $election->id)->whereIn('status', ['draft', 'for_proclamation'])->update(['status' => 'superseded']);

            $report = CanvassReport::query()->create([
                'election_id' => $election->id,
                'version' => (int) CanvassReport::query()->where('election_id', $election->id)->max('version') + 1,
                'generated_at' => now(),
                'totals' => ['positions' => $this->tally->totals($election), 'turnout' => $turnout],
                'eligible_count' => $turnout['eligible'],
                'receipts_count' => $counts['receipts'],
                'ballots_count' => $counts['ballots'],
                'participation_count' => $counts['participations'],
                'reconciled' => $reconciled,
                'status' => 'draft',
                'prepared_by' => $by->id,
            ]);

            if (! $reconciled) {
                Incident::query()->create([
                    'election_id' => $election->id,
                    'type' => 'technical_incident',
                    'subject' => 'Canvass reconciliation mismatch, results held',
                    'description' => "Receipts {$counts['receipts']}, ballots {$counts['ballots']}, participations {$counts['participations']}.",
                    'component' => 'Tally',
                    'reported_by_type' => 'system',
                    'filed_at' => now(),
                    'occurred_at' => now(),
                ]);
                Audit::log('Canvass reconciliation failed, results held', 'tally', $report, 'failed', $counts, $by);
            } else {
                Audit::log("Generated canvass report v{$report->version}", 'tally', $report, 'success', $counts, $by);
            }

            return $report;
        });
    }

    public function sendForProclamation(CanvassReport $report, User $by): CanvassReport
    {
        $this->assertCurrent($report, 'draft');
        if (! $report->reconciled) {
            throw new DomainError('not_reconciled', 'Receipts, ballots and participations do not match. Results are held.', 409);
        }
        if (collect($report->totals['positions'])->contains(fn ($p) => $p['tie'] && ! $p['tie']['resolved'])) {
            throw new DomainError('unresolved_tie', 'Resolve every tie before sending the report for proclamation.', 409);
        }
        $report->update(['status' => 'for_proclamation', 'reviewed_by' => $by->id]);
        Audit::log('Sent canvass report for proclamation', 'tally', $report, 'success', [], $by);

        return $report;
    }

    public function certify(CanvassReport $report, User $by): CanvassReport
    {
        if ($report->prepared_by === $by->id) {
            Audit::log('Certification refused, preparer cannot certify', 'tally', $report, 'rejected', [], $by);
            throw new DomainError('four_eyes', 'The officer who prepared this report cannot certify it. Another authorized officer must certify.', 403);
        }

        // Lock the election and the report, then re-check everything: a parallel certify or a regenerate
        // (which supersedes this report) must not slip in between the check and the write.
        $report = DB::transaction(function () use ($report, $by) {
            $election = Election::query()->whereKey($report->election_id)->lockForUpdate()->firstOrFail();
            $report = CanvassReport::query()->whereKey($report->id)->lockForUpdate()->firstOrFail();
            if (in_array($election->status, [ElectionStatus::Draft, ElectionStatus::Open, ElectionStatus::Paused], true)) {
                throw new DomainError('still_open', 'Voting is still open. Close voting before certifying.', 409);
            }
            if ($election->status === ElectionStatus::Certified || $election->status === ElectionStatus::Archived || $report->status === 'certified') {
                throw new DomainError('already_certified', 'These results are already certified.', 409);
            }
            $this->assertCurrent($report, 'for_proclamation');
            $latest = (int) CanvassReport::query()->where('election_id', $election->id)->max('version');
            if (! $report->reconciled || $report->version !== $latest) {
                throw new DomainError('invalid_state', 'This report is out of date or not reconciled. Open the latest canvass.', 409);
            }
            $report->update(['status' => 'certified', 'certified_by' => $by->id, 'certified_at' => now()]);
            $election->update([
                'status' => ElectionStatus::Certified,
                'certified_at' => now(),
                'certified_by' => $by->id,
                'results_published_at' => now(),
            ]);
            Audit::log('Certified canvass report', 'tally', $report, 'success', [], $by);

            return $report;
        });

        $this->storePdf($report->fresh(['election', 'preparer', 'reviewer', 'certifier']));
        Cache::increment('public_cache_version');
        app(VotingControl::class)->milestoneBackup('certification');

        return $report;
    }

    public function resolveTie(Election $election, Position $position, array $winnerIds, string $method, ?string $notes, User $by): CanvassReport
    {
        $report = CanvassReport::query()->where('election_id', $election->id)->where('status', 'draft')->latest('version')->first();
        $tie = $report ? collect($report->totals['positions'])->firstWhere('id', $position->id)['tie'] ?? null : null;
        if (! $tie || $tie['resolved']) {
            throw new DomainError('no_tie', 'There is no open tie for this position in the current draft.', 409);
        }
        if (array_diff($winnerIds, $tie['candidate_ids']) || count($winnerIds) !== $tie['open_seats']) {
            throw new DomainError('invalid_selection', "Choose exactly {$tie['open_seats']} of the tied candidates.", 422);
        }
        TieResolution::query()->create([
            'election_id' => $election->id,
            'position_id' => $position->id,
            'candidate_ids' => $tie['candidate_ids'],
            'winner_ids' => array_values($winnerIds),
            'method' => $method,
            'notes' => $notes,
            'decided_by' => $by->id,
        ]);
        Audit::log("Resolved tie for {$position->title} by {$method}", 'tally', $position, 'success', [], $by);

        return $this->generate($election, $by);
    }

    public function storePdf(CanvassReport $report): string
    {
        $path = "reports/canvass-{$report->election_id}-v{$report->version}-{$report->status}.pdf";
        Storage::disk('local')->put($path, $this->pdf($report)->output());
        $report->update(['pdf_path' => $path]);

        return $path;
    }

    public function pdf(CanvassReport $report)
    {
        $report->loadMissing(['election', 'preparer', 'reviewer', 'certifier']);

        return Pdf::loadView('pdf.canvass', ['report' => $report])->setPaper('a4');
    }

    private function assertCurrent(CanvassReport $report, string $status): void
    {
        if ($report->status !== $status) {
            throw new DomainError('invalid_state', "This report is {$report->status}, not {$status}.", 409);
        }
    }

    /** Recount (A.21): recompute from ballots and compare with the certified report. */
    public function recount(Election $election): array
    {
        $certified = CanvassReport::query()->where('election_id', $election->id)->where('status', 'certified')->latest('version')->first();
        $now = collect($this->tally->totals($election))->keyBy('id');
        $diffs = [];
        foreach ($certified?->totals['positions'] ?? [] as $p) {
            foreach ($p['candidates'] as $c) {
                $live = collect($now[$p['id']]['candidates'] ?? [])->firstWhere('id', $c['id'])['votes'] ?? 0;
                if ($live !== $c['votes']) {
                    $diffs[] = ['position' => $p['title'], 'candidate' => $c['full_name'], 'certified' => $c['votes'], 'recount' => $live];
                }
            }
        }

        return ['matches' => $certified !== null && ! $diffs, 'certified_found' => $certified !== null, 'differences' => $diffs];
    }
}

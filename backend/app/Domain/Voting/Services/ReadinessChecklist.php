<?php

namespace App\Domain\Voting\Services;

use App\Domain\Shared\Enums\ElectionStatus;
use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Models\Ballot;
use App\Models\BallotSelection;
use App\Models\Candidate;
use App\Models\College;
use App\Models\Election;
use App\Models\ElectionReadinessCheck;
use App\Models\User;
use App\Models\Voter;
use App\Models\VoteReceipt;
use App\Models\VoterImport;
use App\Models\VoterParticipation;
use App\Notifications\PlainNotice;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Throwable;

class ReadinessChecklist
{
    public function __construct(private BallotSubmission $submissions) {}

    public function items(Election $election): array
    {
        $checks = ElectionReadinessCheck::query()
            ->where('election_id', $election->id)
            ->get()
            ->keyBy('key');

        $positions = $election->positions()
            ->withCount(['candidates as ballot_candidates_count' => fn ($q) => $q->where('status', 'qualified')])
            ->get();
        $positionsWithoutCandidates = $positions->where('ballot_candidates_count', 0)->pluck('title')->values();
        $positionsReady = $positions->isNotEmpty() && $positionsWithoutCandidates->isEmpty();
        $positionDetail = match (true) {
            $positions->isEmpty() => 'Add at least one position to this election.',
            ! $positionsReady => 'Add or review candidates for: '.$positionsWithoutCandidates->join(', '),
            default => "{$positions->count()} positions have candidate applications.",
        };

        $collegeCodes = $election->scope === 'college'
            ? collect([$election->college])->filter()->values()
            : College::query()->orderBy('sort_order')->pluck('code');
        $assignedCodes = $collegeCodes->isEmpty() ? collect() : User::query()
            ->role('polling_officer')
            ->where('is_active', true)
            ->whereIn('college', $collegeCodes)
            ->distinct()
            ->pluck('college');
        $missingOfficers = $collegeCodes->diff($assignedCodes);
        $officersReady = $collegeCodes->isNotEmpty() && $missingOfficers->isEmpty();
        $officerDetail = match (true) {
            $collegeCodes->isEmpty() => 'Add a college and polling place before assigning an officer.',
            ! $officersReady => 'Assign an active polling officer for: '.$missingOfficers->join(', '),
            default => 'Every polling place has an active college-scoped officer.',
        };

        $certifierCount = User::query()->where('is_active', true)->get()->filter(fn (User $user) => $user->can('tally.certify'))->count();
        $certifierReady = $certifierCount >= 2;
        $certifierDetail = $certifierReady
            ? "{$certifierCount} active staff members can certify results."
            : "At least two are required; {$certifierCount} active certifier(s) currently have permission.";

        $testBallot = $checks->get('test_ballot');
        $emailCheck = $checks->get('email_check');

        return [
            $this->item('positions_have_candidates', 'Positions have candidates', $positionsReady, $positionDetail),
            $this->item('voter_list_frozen', 'Voter list is frozen', $election->isFrozen(), $election->isFrozen()
                ? 'The scheduled voter-list freeze is in effect.'
                : 'The voter-list freeze date has not arrived or is not configured.'),
            $this->item('officers_assigned', 'Polling officers are assigned', $officersReady, $officerDetail),
            $this->item('two_certifiers', 'Two result certifiers are available', $certifierReady, $certifierDetail),
            $this->item('ballot_locked', 'Ballot is locked', $election->isBallotLocked(), $election->isBallotLocked()
                ? 'Election and candidacy changes are restricted.'
                : 'Review the ballot preview, then lock the election setup.'),
            $this->item('test_ballot', 'Test ballot passed', (bool) $testBallot?->passed, $testBallot?->detail ?? 'Run a temporary ballot submission and count check.'),
            $this->item('email_check', 'Email service check passed', (bool) $emailCheck?->passed, $emailCheck?->detail ?? 'Send a test message to the signed-in staff account.'),
        ];
    }

    public function isReady(Election $election): bool
    {
        foreach ($this->items($election) as $item) {
            if (! $item['done']) {
                return false;
            }
        }

        return true;
    }

    public function assertReady(Election $election): void
    {
        $pending = collect($this->items($election))->where('done', false)->pluck('label');
        if ($pending->isNotEmpty()) {
            throw new DomainError('not_ready', 'Voting cannot open until these checks pass: '.$pending->join(', '), 409);
        }
    }

    public function runTestBallot(Election $election, User $by): void
    {
        $this->assertCanManage($by);
        $this->assertBeforeVoting($election);
        if (! $election->isBallotLocked()) {
            throw new DomainError('ballot_unlocked', 'Lock the ballot before running the test ballot.', 409);
        }
        if (VoterImport::query()->where('status', 'processing')->exists()) {
            throw new DomainError('import_processing', 'Wait for voter-list imports to finish before testing the ballot.', 409);
        }

        try {
            $this->simulateBallot($election);
        } catch (DomainError $e) {
            $this->record($election, 'test_ballot', false, 'Test failed: '.$e->getMessage(), $by);
            Audit::log('Test ballot failed: '.$e->error, 'voting', $election, 'failed', [], $by);
            throw $e;
        } catch (Throwable $e) {
            report($e);
            $this->record($election, 'test_ballot', false, 'Test ballot failed. Review the election setup and server logs, then retry.', $by);
            Audit::log('Test ballot failed due to a system error', 'voting', $election, 'failed', [], $by);
            throw new DomainError('test_ballot_failed', 'The test ballot could not be completed. Review the setup and try again.', 503);
        }

        $detail = 'Test submission and count matched. Temporary voter, participation, receipt, ballot, and selections were rolled back.';
        $this->record($election, 'test_ballot', true, $detail, $by);
        Audit::log('Test ballot passed; all test data was rolled back', 'voting', $election, 'success', [], $by);
    }

    public function runEmailCheck(Election $election, User $by): void
    {
        $this->assertCanManage($by);
        $this->assertBeforeVoting($election);
        if (! filter_var($by->email, FILTER_VALIDATE_EMAIL)) {
            $this->record($election, 'email_check', false, 'The signed-in staff account does not have a valid email address.', $by);
            Audit::log('Email service check failed: staff email is invalid', 'voting', $election, 'failed', [], $by);
            throw new DomainError('email_unavailable', 'Add a valid email address to your staff account before running this check.', 422);
        }

        try {
            Notification::sendNow($by, new PlainNotice(
                'eHalalan email service check',
                ['This test message confirms that the email service accepted a readiness check for '.$election->name.'.'],
            ));
        } catch (Throwable $e) {
            report($e);
            $this->record($election, 'email_check', false, 'The email service did not accept the test message. Check the mail configuration and retry.', $by);
            Audit::log('Email service check failed', 'voting', $election, 'failed', [], $by);
            throw new DomainError('email_unavailable', 'The email service did not accept the test message. Check the mail configuration and retry.', 503);
        }

        $this->record($election, 'email_check', true, 'Test message accepted by the configured mail transport for '.$by->email.'.', $by);
        Audit::log('Email service check passed', 'voting', $election, 'success', [], $by);
    }

    private function simulateBallot(Election $election): void
    {
        $college = $election->scope === 'college'
            ? $election->college
            : College::query()->orderBy('sort_order')->value('code');
        if (! $college) {
            throw new DomainError('no_test_college', 'A college must be configured before testing a ballot.', 409);
        }

        $positions = $election->ballotPositions($college);
        if ($positions->isEmpty()) {
            throw new DomainError('no_positions', 'Add ballot positions before running the test.', 409);
        }

        $selections = [];
        foreach ($positions as $position) {
            $candidateId = Candidate::query()
                ->where('election_id', $election->id)
                ->where('position_id', $position->id)
                ->where('status', 'qualified')
                ->orderBy('full_name')
                ->value('id');
            $selections[$position->id] = $candidateId ? [$candidateId] : [];
        }

        $studentId = 'TEST'.Str::upper(Str::random(15));
        $connection = DB::connection();
        $connection->beginTransaction();

        try {
            $temporaryElection = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            $temporaryElection->update([
                'status' => ElectionStatus::Open,
                'start_at' => now()->subMinute(),
                'end_at' => now()->addMinutes(5),
                'online_enabled' => true,
                'electronic_ballot_enabled' => true,
            ]);
            $voter = Voter::query()->create([
                'student_id' => $studentId,
                'full_name' => 'eHalalan Temporary Ballot Test',
                'college' => $college,
                'program' => 'Temporary test',
                'year_level' => 1,
                'enrollment_status' => 'enrolled',
                'activated_at' => now(),
            ]);

            $beforeParticipations = VoterParticipation::query()->where('election_id', $election->id)->count();
            $beforeReceipts = VoteReceipt::query()->whereHas('participation', fn ($q) => $q->where('election_id', $election->id))->count();
            $beforeBallots = Ballot::query()->where('election_id', $election->id)->count();
            $beforeSelections = BallotSelection::query()
                ->whereIn('ballot_id', Ballot::query()->select('id')->where('election_id', $election->id))
                ->count();

            $this->submissions->submit($voter, $temporaryElection, $selections, (string) Str::uuid(), 'online');

            $afterParticipations = VoterParticipation::query()->where('election_id', $election->id)->count();
            $afterReceipts = VoteReceipt::query()->whereHas('participation', fn ($q) => $q->where('election_id', $election->id))->count();
            $afterBallots = Ballot::query()->where('election_id', $election->id)->count();
            $afterSelections = BallotSelection::query()
                ->whereIn('ballot_id', Ballot::query()->select('id')->where('election_id', $election->id))
                ->count();

            if ($afterParticipations !== $beforeParticipations + 1
                || $afterReceipts !== $beforeReceipts + 1
                || $afterBallots !== $beforeBallots + 1
                || $afterSelections !== $beforeSelections + $positions->count()) {
                throw new DomainError('test_count_mismatch', 'The temporary ballot did not reconcile across participation, receipt, ballot, and position counts.', 409);
            }
        } finally {
            $connection->rollBack();
        }
    }

    private function record(Election $election, string $key, bool $passed, string $detail, User $by): ElectionReadinessCheck
    {
        return ElectionReadinessCheck::query()->updateOrCreate(
            ['election_id' => $election->id, 'key' => $key],
            ['passed' => $passed, 'detail' => $detail, 'checked_at' => now(), 'checked_by' => $by->id],
        );
    }

    private function item(string $key, string $label, bool $done, string $detail): array
    {
        return compact('key', 'label', 'done', 'detail');
    }

    private function assertCanManage(User $user): void
    {
        if (! $user->can('voting.manage') || $user->hasAnyRole(['college_rep', 'polling_officer'])) {
            throw new DomainError('forbidden', 'You are not authorized to run readiness checks.', 403);
        }
    }

    private function assertBeforeVoting(Election $election): void
    {
        if ($election->status !== ElectionStatus::Draft) {
            throw new DomainError('voting_opened', 'Readiness checks can only be run before voting opens.', 423);
        }
    }
}

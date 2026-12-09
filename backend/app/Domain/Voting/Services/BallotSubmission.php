<?php

namespace App\Domain\Voting\Services;

use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Models\Ballot;
use App\Models\BallotSelection;
use App\Models\Candidate;
use App\Models\Election;
use App\Models\SubmissionToken;
use App\Models\Voter;
use App\Models\VoteReceipt;
use App\Models\VoterParticipation;
use Carbon\CarbonInterface;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Throwable;

/**
 * Records one ballot (FR-25..FR-30, NFR-09/10/15/16/17).
 *
 * In ONE transaction: re-check the election and voter, validate every selection, then insert the
 * participation (UNIQUE election+student), the receipt, the idempotency token, and the anonymous
 * ballot. Nothing links the ballot to the participation. A receipt exists only after commit.
 */
class BallotSubmission
{
    /**
     * @param  array<string, array<int, string>>  $selections  position_id => candidate ids ([] = left blank)
     * @return array{receipt_code: string, replayed: bool}
     */
    public function submit(
        Voter $voter,
        Election $election,
        array $selections,
        string $idempotencyKey,
        string $channel,
        ?CarbonInterface $openedAt = null,
    ): array {
        $keyHash = SubmissionToken::hashKey($election->id.'|'.$idempotencyKey);

        if ($code = $this->replay($keyHash, $voter->student_id)) {
            return ['receipt_code' => $code, 'replayed' => true];
        }

        try {
            $code = DB::transaction(fn () => $this->record($voter->student_id, $election->id, $selections, $keyHash, $channel, $openedAt), 3);
        } catch (UniqueConstraintViolationException $e) {
            // Usually a parallel request for the same voter committed first. Only say "already voted"
            // when a participation really exists; any other collision saved nothing and is safe to retry.
            if ($code = $this->replay($keyHash, $voter->student_id)) {
                return ['receipt_code' => $code, 'replayed' => true];
            }
            if (VoterParticipation::query()->where(['election_id' => $election->id, 'student_id' => $voter->student_id])->exists()) {
                $this->auditSafely('Repeat submit rejected, already voted', 'rejected', $voter, $channel);
                throw $this->alreadyVoted();
            }
            report($e);
            $this->auditSafely('Ballot not recorded: write conflict', 'failed', $voter, $channel);
            throw new DomainError('service_unavailable', 'Your vote was not recorded and nothing was saved. Please try again.', 503);
        } catch (DomainError $e) {
            if ($e->error === 'already_voted') {
                $this->auditSafely('Repeat submit rejected, already voted', 'rejected', $voter, $channel);
            } else {
                $this->auditSafely('Ballot rejected: '.$e->error, 'rejected', $voter, $channel);
            }
            throw $e;
        } catch (QueryException $e) {
            report($e);
            $this->auditSafely('Ballot not recorded: database unavailable', 'failed', $voter, $channel);
            throw new DomainError('service_unavailable', 'Your vote was not recorded and nothing was saved. Please try again in a moment.', 503);
        }

        return ['receipt_code' => $code, 'replayed' => false];
    }

    private function record(
        string $studentId,
        string $electionId,
        array $selections,
        string $keyHash,
        string $channel,
        ?CarbonInterface $openedAt,
    ): string {
        // Shared locks: many ballots may proceed together, but closing voting waits for them to finish.
        $election = Election::query()->whereKey($electionId)->sharedLock()->first();
        if ($election?->recovery_mode) {
            throw new DomainError('recovery', 'Voting is temporarily closed while the election is in recovery mode.', 423);
        }
        if (! $election || ($channel !== 'onsite' && ! $election->channelAcceptsBallot($channel, $openedAt))) {
            throw new DomainError('voting_closed', 'Voting is not open right now.', 403);
        }
        if (! $election->electronic_ballot_enabled) {
            throw new DomainError('voting_closed', 'This election uses paper ballots.', 403);
        }

        $voter = Voter::query()->whereKey($studentId)->sharedLock()->first();
        if (! $voter || ! $voter->isEligible()) {
            throw new DomainError('not_eligible', 'You are not on the approved voter list for this election.', 403);
        }
        if (! $election->channelAcceptsBallot($channel, $openedAt, $voter->college)) {
            throw new DomainError('voting_closed', 'Voting is not open right now.', 403);
        }
        if ($channel === 'online' && ! $voter->isActivated()) {
            throw new DomainError('not_activated', 'Your voter account is not activated yet.', 403);
        }
        if ($election->scope === 'college' && $election->college !== $voter->college) {
            throw new DomainError('not_eligible', 'This election is for another college.', 403);
        }
        if (VoterParticipation::query()->where(['election_id' => $election->id, 'student_id' => $voter->student_id])->exists()) {
            throw $this->alreadyVoted();
        }

        $rows = $this->validated($election, $voter, $selections);
        $now = now();

        $participation = VoterParticipation::query()->create([
            'election_id' => $election->id,
            'student_id' => $voter->student_id,
            'channel' => $channel,
            'voted_at' => $now,
        ]);

        do {
            $code = VoteReceipt::newCode();
        } while (VoteReceipt::query()->where('receipt_code', $code)->exists());

        $receipt = VoteReceipt::query()->create(['participation_id' => $participation->id, 'receipt_code' => $code, 'created_at' => $now]);

        SubmissionToken::query()->create([
            'election_id' => $election->id,
            'student_id' => $voter->student_id,
            'key_hash' => $keyHash,
            'receipt_id' => $receipt->id,
            'created_at' => $now,
        ]);

        Audit::log('Ballot recorded '.$code, 'voting', null, 'success', ['channel' => $channel], $voter);
        $ballotStyle = $voter->college;
        $electionId = $election->id;
        $day = $now->copy()->startOfDay();
        unset($voter, $participation, $receipt);

        // --- Anonymous part. Nothing below may reference the voter, participation or receipt. ---
        // Time is kept only to the day (DECISIONS D-12): an hour bucket can single out a lone voter.
        $ballot = Ballot::query()->create([
            'election_id' => $electionId,
            'college' => $ballotStyle,
            'submitted_at' => $day,
        ]);
        BallotSelection::query()->insert(array_map(fn ($r) => [
            'id' => (string) Str::uuid(),
            'ballot_id' => $ballot->id,
            'position_id' => $r[0],
            'candidate_id' => $r[1],
        ], $rows));

        return $code;
    }

    /** @return array<int, array{0: string, 1: ?string}> */
    private function validated(Election $election, Voter $voter, array $selections): array
    {
        $positions = $election->ballotPositions($voter->college)->keyBy('id');
        $qualified = Candidate::query()
            ->where('election_id', $election->id)->where('status', 'qualified')
            ->pluck('position_id', 'id');

        foreach (array_keys($selections) as $pid) {
            if (! $positions->has($pid)) {
                throw new DomainError('invalid_selection', 'Your ballot has a position that is not on your ballot.', 422);
            }
        }

        $rows = [];
        foreach ($positions as $position) {
            $chosen = array_values($selections[$position->id] ?? []);
            if (count($chosen) !== count(array_unique($chosen))) {
                throw new DomainError('invalid_selection', "A candidate was chosen twice for {$position->title}.", 422);
            }
            if (count($chosen) > $position->maxVotes()) {
                throw new DomainError('invalid_selection', "Too many choices for {$position->title}. Vote for up to {$position->maxVotes()}.", 422);
            }
            foreach ($chosen as $cid) {
                if (! is_string($cid) || ($qualified[$cid] ?? null) !== $position->id) {
                    throw new DomainError('invalid_selection', "A choice for {$position->title} is not a qualified candidate for that position.", 422);
                }
                $rows[] = [$position->id, $cid];
            }
            if (! $chosen) {
                $rows[] = [$position->id, null]; // left blank
            }
        }

        return $rows;
    }

    /** Receipt for an already-committed submission with this key (lost-response retry), or null. */
    public function replayFor(Election $election, string $idempotencyKey): ?string
    {
        $hash = SubmissionToken::hashKey($election->id.'|'.$idempotencyKey);
        $fresh = SubmissionToken::query()->where('key_hash', $hash)->where('created_at', '>=', now()->subMinutes(5))->exists();

        return $fresh ? $this->replay($hash) : null;
    }

    private function replay(string $keyHash, ?string $studentId = null): ?string
    {
        return SubmissionToken::query()->where('key_hash', $keyHash)->when($studentId, fn ($q) => $q->where('student_id', $studentId))->with('receipt')->first()?->receipt?->receipt_code;
    }

    private function alreadyVoted(): DomainError
    {
        return new DomainError('already_voted', 'You have already voted in this election. Only one ballot per student is counted.', 409);
    }

    private function auditSafely(string $action, string $outcome, Voter $voter, string $channel): void
    {
        try {
            Audit::log($action, 'voting', null, $outcome, ['channel' => $channel], $voter);
        } catch (Throwable $e) {
            report($e); // the database may be the thing that failed
        }
    }
}

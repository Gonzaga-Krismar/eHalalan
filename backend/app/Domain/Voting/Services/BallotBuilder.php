<?php

namespace App\Domain\Voting\Services;

use App\Domain\Shared\Exceptions\DomainError;
use App\Models\Election;
use App\Models\Voter;
use Carbon\CarbonInterface;

/** Builds the ballot a student sees (FR-23, FR-24): university positions plus their own college's. */
class BallotBuilder
{
    public function assertCanVote(Election $election, Voter $voter, string $channel, ?CarbonInterface $openedAt = null): void
    {
        if ($election->recovery_mode) {
            throw new DomainError('recovery', 'Voting is temporarily closed while the election is in recovery mode.', 423);
        }
        if (! $election->channelAcceptsBallot($channel, $openedAt, $voter->college) || ! $election->electronic_ballot_enabled) {
            throw new DomainError('voting_closed', 'Voting is not open right now.', 403);
        }
        if (! $voter->isEligible() || ($election->scope === 'college' && $election->college !== $voter->college)) {
            throw new DomainError('not_eligible', 'You are not on the approved voter list for this election. Ask your college electoral representative for help.', 403);
        }
        if ($channel === 'online' && ! $voter->isActivated()) {
            throw new DomainError('not_activated', 'Your voter account is not activated yet.', 403);
        }
        if ($voter->hasVoted($election)) {
            throw new DomainError('already_voted', 'You have already voted in this election.', 409);
        }
    }

    public function build(Election $election, Voter $voter): array
    {
        return $this->buildForCollege($election, $voter->college);
    }

    public function buildForCollege(Election $election, ?string $college): array
    {
        $positions = $election->positions()
            ->where(fn ($q) => $q->whereNull('college')->orWhere('college', $college))
            ->with(['qualifiedCandidates.party:id,name,acronym'])
            ->get();

        return $positions->map(fn ($p) => [
            'id' => $p->id,
            'title' => $p->title,
            'seats' => $p->seats,
            'max_votes' => $p->maxVotes(),
            'college' => $p->college,
            'candidates' => $p->qualifiedCandidates->map(fn ($c) => [
                'id' => $c->id,
                'full_name' => $c->full_name,
                'party' => $c->party?->name ?? 'Independent',
                'party_acronym' => $c->party?->acronym,
                'photo_url' => $c->photo_url,
                'platform' => $c->platform,
            ])->values(),
        ])->values()->all();
    }
}

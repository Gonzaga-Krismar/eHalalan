<?php

namespace App\Domain\Candidacy\Services;

use App\Domain\Shared\Enums\CandidateStatus;
use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Models\Announcement;
use App\Models\Candidate;
use App\Models\Election;
use App\Models\ScreeningCheck;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/** Screening queue decisions (FR-09..FR-11, A.6). Every decision is audited and emailed. */
class ScreeningService
{
    public function __construct(private CandidacyService $candidacy) {}

    public function open(Candidate $c, User $by): void
    {
        $c->election->assertBallotUnlocked();
        if ($c->status === CandidateStatus::Pending) {
            $c->update(['status' => CandidateStatus::InReview]);
            Audit::log("Opened application of {$c->full_name} for review", 'candidacy', $c, 'success', [], $by);
        }
    }

    public function setCheck(Candidate $c, string $rule, bool $passed, User $by): void
    {
        if (! isset(ScreeningCheck::RULES[$rule])) {
            throw new DomainError('invalid_rule', 'Unknown qualification.', 422);
        }
        $this->assertReviewable($c);
        ScreeningCheck::query()->updateOrCreate(['candidate_id' => $c->id, 'rule_key' => $rule], ['passed' => $passed, 'checked_by' => $by->id, 'checked_at' => now()]);
        Audit::log(($passed ? 'Ticked' : 'Unticked').' "'.ScreeningCheck::RULES[$rule]."\" for {$c->full_name}", 'candidacy', $c, 'success', [], $by);
    }

    public function qualify(Candidate $c, User $by): Candidate
    {
        $this->assertReviewable($c);
        $passed = $c->checks()->where('passed', true)->count();
        if ($passed < count(ScreeningCheck::RULES)) {
            throw new DomainError('checks_incomplete', "All 7 qualifications must be ticked ({$passed} of 7).", 422);
        }
        $c->update(['status' => CandidateStatus::Qualified, 'reviewed_by' => $by->id, 'reviewed_at' => now(), 'correction_deadline' => null]);
        Audit::log("Marked {$c->full_name} qualified", 'candidacy', $c, 'success', [], $by);
        $this->candidacy->notify($c, 'Your candidacy is qualified', ["ELECOM screened your application for {$c->position->title} and found you qualified.", 'You will appear on the official list of candidates once it is published.']);
        Cache::increment('public_cache_version');

        return $c;
    }

    public function deficiency(Candidate $c, string $remarks, Carbon $deadline, User $by): Candidate
    {
        $this->assertReviewable($c);
        $c->update(['status' => CandidateStatus::NeedsCorrection, 'reviewer_remarks' => $remarks, 'correction_deadline' => $deadline, 'reviewed_by' => $by->id, 'reviewed_at' => now()]);
        Audit::log("Sent deficiency notice to {$c->full_name}, fix by {$deadline->format('M j')}", 'candidacy', $c, 'success', [], $by);
        $this->candidacy->notify($c, 'Deficiency notice: please correct your candidacy', [
            'ELECOM found the following to correct:', $remarks,
            'Please upload the corrections by '.$deadline->format('D, M j, g:i A').'.',
        ]);

        return $c;
    }

    public function deny(Candidate $c, string $remarks, User $by): Candidate
    {
        $this->assertReviewable($c);
        $c->update(['status' => CandidateStatus::Rejected, 'reviewer_remarks' => $remarks, 'reviewed_by' => $by->id, 'reviewed_at' => now()]);
        Audit::log("Denied candidacy of {$c->full_name}", 'candidacy', $c, 'success', ['remarks' => $remarks], $by);
        $this->candidacy->notify($c, 'Your candidacy was not approved', ['Reason from ELECOM:', $remarks, 'You may file a complaint with ELECOM if you believe this is wrong.']);
        Cache::increment('public_cache_version');

        return $c;
    }

    private function assertReviewable(Candidate $c): void
    {
        $c->election->assertBallotUnlocked();
        if (! $c->status->isReviewable()) {
            throw new DomainError('invalid_state', "This application is {$c->status->label()} and cannot be changed.", 409);
        }
    }

    /** Publishes the official list of qualified candidates as an announcement. */
    public function publishOfficialList(Election $election, User $by): Announcement
    {
        $positions = $election->positions()->with(['qualifiedCandidates.party'])->get();
        $body = '';
        foreach ($positions as $p) {
            if ($p->qualifiedCandidates->isEmpty()) {
                continue;
            }
            $body .= "<h3>{$p->title}</h3><ul>";
            foreach ($p->qualifiedCandidates as $c) {
                $body .= '<li>'.e($c->full_name).' · '.e($c->party?->name ?? 'Independent').'</li>';
            }
            $body .= '</ul>';
        }
        $title = 'Official list of qualified candidates';
        $a = Announcement::query()->create([
            'election_id' => $election->id,
            'type' => 'resolution',
            'title' => $title,
            'slug' => Str::slug($title.' '.$election->name).'-'.Str::lower(Str::random(4)),
            'body' => $body,
            'status' => 'published',
            'published_at' => now(),
            'author_id' => $by->id,
            'facebook_caption' => "{$title}. Read the full post on eHALALAN, the official source for {$election->name}.",
        ]);
        Audit::log('Published official list of qualified candidates', 'candidacy', $a, 'success', [], $by);
        Cache::increment('public_cache_version');

        return $a;
    }
}

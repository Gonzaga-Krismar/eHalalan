<?php

namespace App\Models;

use App\Domain\Shared\Enums\ElectionStatus;
use App\Domain\Shared\Exceptions\DomainError;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Election extends Model
{
    use HasFactory, HasUuids;

    protected $guarded = ['id'];

    protected $hidden = ['live_tally_mapping', 'recovery_previous_state', 'recovery_started_by'];

    protected function casts(): array
    {
        return [
            'start_at' => 'datetime',
            'end_at' => 'datetime',
            'onsite_end_at' => 'datetime',
            'voter_list_frozen_at' => 'datetime',
            'ballot_locked_at' => 'datetime',
            'recovery_mode' => 'boolean',
            'recovery_previous_state' => 'array',
            'recovery_started_at' => 'datetime',
            'certified_at' => 'datetime',
            'results_published_at' => 'datetime',
            'archived_at' => 'datetime',
            'status' => ElectionStatus::class,
            'online_enabled' => 'boolean',
            'onsite_enabled' => 'boolean',
            'electronic_ballot_enabled' => 'boolean',
            'grace_minutes' => 'integer',
            'is_mock' => 'boolean',
        ];
    }

    public function phases(): HasMany
    {
        return $this->hasMany(ElectionPhase::class)->orderBy('sort_order');
    }

    public function positions(): HasMany
    {
        return $this->hasMany(Position::class)->orderBy('sort_order');
    }

    public function candidates(): HasMany
    {
        return $this->hasMany(Candidate::class);
    }

    public function participations(): HasMany
    {
        return $this->hasMany(VoterParticipation::class);
    }

    public function ballots(): HasMany
    {
        return $this->hasMany(Ballot::class);
    }

    public function controlEvents(): HasMany
    {
        return $this->hasMany(VotingControlEvent::class)->latest('created_at');
    }

    public function canvassReports(): HasMany
    {
        return $this->hasMany(CanvassReport::class)->latest('version');
    }

    public function handoverItems(): HasMany
    {
        return $this->hasMany(HandoverItem::class)->orderBy('sort_order');
    }

    public function certifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'certified_by');
    }

    public function ballotLocker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'ballot_locked_by');
    }

    public function ballotUnlockRequests(): HasMany
    {
        return $this->hasMany(BallotUnlockRequest::class);
    }

    public function readinessChecks(): HasMany
    {
        return $this->hasMany(ElectionReadinessCheck::class);
    }

    public function votingApprovalRequests(): HasMany
    {
        return $this->hasMany(VotingApprovalRequest::class);
    }

    public function pollingControls(): HasMany
    {
        return $this->hasMany(ElectionPollingControl::class);
    }

    public function liveTallySnapshot(): HasOne
    {
        return $this->hasOne(LiveTallySnapshot::class);
    }

    public function phase(string $key): ?ElectionPhase
    {
        return $this->phases->firstWhere('phase', $key);
    }

    /** The election shown to the public and used by default for staff. */
    public static function current(): ?self
    {
        $id = Setting::get('current_election_id');

        return ($id ? static::query()->find($id) : null)
            ?? static::query()->whereNotIn('status', [ElectionStatus::Archived->value])->orderByDesc('start_at')->first();
    }

    public function scopeVisible(Builder $q): Builder
    {
        return $q->whereNot('status', ElectionStatus::Archived->value);
    }

    public function isOpen(): bool
    {
        return $this->status === ElectionStatus::Open;
    }

    public function channelOpen(string $channel, ?string $college = null): bool
    {
        if ($this->recovery_mode || ! $this->isOpen() || now()->lt($this->start_at)) {
            return false;
        }

        if (! $this->channelEnabled($channel)) {
            return false;
        }
        if ($channel === 'onsite' && $college && ! $this->pollingPlaceEnabled($college)) {
            return false;
        }

        return now()->lt($this->channelClosesAt($channel, $college));
    }

    public function channelClosesAt(string $channel, ?string $college = null): CarbonInterface
    {
        if ($channel === 'onsite' && $college) {
            $control = $this->pollingControlFor($college);
            if ($control?->onsite_ends_at) {
                return $control->onsite_ends_at;
            }
        }

        return $channel === 'online' ? $this->end_at : ($this->onsite_end_at ?? $this->end_at);
    }

    public function gracePeriodOpen(string $channel, ?CarbonInterface $openedAt, ?string $college = null): bool
    {
        if ($this->recovery_mode || ! $openedAt || ! $this->electronic_ballot_enabled || ! $this->channelEnabled($channel)) {
            return false;
        }
        if (! in_array($this->status, [ElectionStatus::Open, ElectionStatus::Closed], true)) {
            return false;
        }
        if ($channel === 'onsite' && $college) {
            $control = $this->pollingControlFor($college);
            if ($control && ! $control->onsite_enabled && ! $control->closed_at) {
                return false;
            }
        }

        $closesAt = $this->channelClosesAt($channel, $college);

        return $openedAt->lte($closesAt)
            && now()->gte($closesAt)
            && now()->lt($closesAt->copy()->addMinutes($this->grace_minutes));
    }

    public function channelAcceptsBallot(string $channel, ?CarbonInterface $openedAt, ?string $college = null): bool
    {
        return $this->channelOpen($channel, $college) || $this->gracePeriodOpen($channel, $openedAt, $college);
    }

    private function channelEnabled(string $channel): bool
    {
        return $channel === 'online' ? $this->online_enabled : $this->onsite_enabled;
    }

    private function pollingPlaceEnabled(string $college): bool
    {
        $control = $this->pollingControlFor($college);

        return ! $control || ($control->onsite_enabled && ! $control->closed_at);
    }

    private function pollingControlFor(string $college): ?ElectionPollingControl
    {
        return $this->relationLoaded('pollingControls')
            ? $this->pollingControls->firstWhere('college', $college)
            : $this->pollingControls()->where('college', $college)->first();
    }

    public function isFrozen(): bool
    {
        return $this->voter_list_frozen_at !== null && now()->gte($this->voter_list_frozen_at);
    }

    public function isBallotLocked(): bool
    {
        return $this->ballot_locked_at !== null;
    }

    public function assertBallotUnlocked(): void
    {
        if ($this->isBallotLocked()) {
            throw new DomainError('ballot_locked', 'The ballot is locked. A two-person unlock is required before making changes.', 423);
        }
    }

    /** Positions on a student's ballot: university-wide plus their own college's (FR-23). */
    public function ballotPositions(?string $college)
    {
        return $this->positions()->where(fn ($q) => $q->whereNull('college')->orWhere('college', $college))->get();
    }

    public function complaintWindowEndsAt(): ?CarbonInterface
    {
        return $this->results_published_at?->copy()->addHours((int) Setting::get('complaint_window_hours', 24));
    }
}

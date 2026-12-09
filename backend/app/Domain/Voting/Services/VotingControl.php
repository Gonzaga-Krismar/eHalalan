<?php

namespace App\Domain\Voting\Services;

use App\Domain\Shared\Enums\ElectionStatus;
use App\Domain\Shared\Enums\StaffRole;
use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Models\Election;
use App\Models\ElectionPollingControl;
use App\Models\User;
use App\Models\VotingControlEvent;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

/** Voting control (A.16). Every transition needs a reason and is logged and audited. */
class VotingControl
{
    public function __construct(private ReadinessChecklist $readiness, private LiveTally $liveTally) {}

    public const ACTIONS = [
        'open' => 'Opened voting',
        'pause_onsite' => 'Paused on-site voting',
        'resume_onsite' => 'Resumed on-site voting',
        'pause_online' => 'Paused online voting',
        'resume_online' => 'Resumed online voting',
        'suspend_all' => 'Suspended all voting',
        'resume_all' => 'Resumed all voting',
        'extend' => 'Extended closing time',
        'close' => 'Closed voting',
        'pause_place' => 'Paused on-site voting at a polling place',
        'resume_place' => 'Resumed on-site voting at a polling place',
        'extend_place' => 'Extended a polling place closing time',
        'close_place' => 'Closed a polling place early',
    ];

    public const CRITICAL = ['suspend_all', 'close'];

    public const PLACE_ACTIONS = ['pause_place', 'resume_place', 'extend_place', 'close_place'];

    public function act(Election $election, string $action, string $reason, ?User $actor, array $extra = []): Election
    {
        if (! isset(self::ACTIONS[$action]) || in_array($action, self::PLACE_ACTIONS, true)) {
            throw new DomainError('unknown_action', 'Unknown action.', 422);
        }
        if ($actor && in_array($action, self::CRITICAL, true) && ! $actor->can('voting.control.critical')) {
            throw new DomainError('forbidden', 'Only the Chief Commissioner can suspend or close voting.', 403);
        }

        return DB::transaction(function () use ($election, $action, $reason, $actor, $extra) {
            $election = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            if ($election->recovery_mode) {
                throw new DomainError('recovery', 'Voting controls are unavailable while the election is in recovery mode.', 423);
            }
            $status = $election->status;
            $meta = [];

            $notClosed = [ElectionStatus::Open, ElectionStatus::Paused, ElectionStatus::Draft];
            switch ($action) {
                case 'open':
                    $this->expect($status, [ElectionStatus::Draft], 'Voting can only be opened before it starts.');
                    $this->readiness->assertReady($election);
                    $election->status = ElectionStatus::Open;
                    break;
                case 'pause_onsite':
                case 'resume_onsite':
                    $this->expect($status, $notClosed, 'Voting has already closed.');
                    $election->onsite_enabled = $action === 'resume_onsite';
                    break;
                case 'pause_online':
                case 'resume_online':
                    $this->expect($status, $notClosed, 'Voting has already closed.');
                    $election->online_enabled = $action === 'resume_online';
                    break;
                case 'suspend_all':
                    $this->expect($status, [ElectionStatus::Open], 'Only open voting can be suspended.');
                    $election->status = ElectionStatus::Paused;
                    break;
                case 'resume_all':
                    $this->expect($status, [ElectionStatus::Paused], 'Voting is not suspended.');
                    $election->status = ElectionStatus::Open;
                    break;
                case 'close':
                    $this->expect($status, [ElectionStatus::Open, ElectionStatus::Paused], 'Voting is not open.');
                    $election->status = ElectionStatus::Closed;
                    break;
                case 'extend':
                    $meta = $this->extend($election, $extra);
                    break;
            }
            if ($action === 'open' && $election->start_at->isFuture()) {
                $election->start_at = now();
            }
            if ($action === 'close') {
                $closedAt = now();
                if ($election->end_at->isFuture()) {
                    $meta['scheduled_end'] = $election->end_at->toIso8601String();
                    $election->end_at = $closedAt;
                }
                if ($election->onsite_end_at?->isFuture()) {
                    $meta['scheduled_onsite_end'] = $election->onsite_end_at->toIso8601String();
                    $election->onsite_end_at = $closedAt;
                }
            }
            $election->save();
            if ($action === 'close') {
                $this->liveTally->freeze($election);
                ElectionPollingControl::query()->where('election_id', $election->id)
                    ->whereNull('closed_at')
                    ->whereNotNull('onsite_ends_at')
                    ->update(['onsite_ends_at' => now()]);
            }

            VotingControlEvent::query()->create([
                'election_id' => $election->id,
                'action' => $action,
                'reason' => $reason,
                'actor_id' => $actor?->id,
                'actor_label' => $actor?->auditLabel() ?? 'System',
                'meta' => $meta ?: null,
                'created_at' => now(),
            ]);
            Audit::log(self::ACTIONS[$action].', '.$reason, 'voting', $election, 'success', $meta, $actor);

            if ($action === 'close') {
                DB::afterCommit(fn () => $this->milestoneBackup('close-of-voting'));
            }

            return $election;
        });
    }

    public function actForPlace(Election $election, string $college, string $action, string $reason, User $actor, array $extra = []): ElectionPollingControl
    {
        if (! in_array($action, ['pause_place', 'resume_place', 'extend_place', 'close_place'], true)) {
            throw new DomainError('unknown_action', 'Unknown polling-place action.', 422);
        }
        if (! $actor->can('polling.manage')) {
            throw new DomainError('forbidden', 'You are not authorized to manage polling places.', 403);
        }
        if ($actor->hasRole(StaffRole::CollegeRep->value) && $actor->college !== $college) {
            throw new DomainError('wrong_college', 'You can only manage your own college polling place.', 403);
        }

        return DB::transaction(function () use ($election, $college, $action, $reason, $actor, $extra) {
            $election = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            if ($election->recovery_mode) {
                throw new DomainError('recovery', 'Voting controls are unavailable while the election is in recovery mode.', 423);
            }
            if ($election->scope === 'college' && $election->college !== $college) {
                throw new DomainError('wrong_college', 'This polling place is not part of the selected election.', 403);
            }
            if ($election->status !== ElectionStatus::Open || ! $election->onsite_enabled) {
                throw new DomainError('invalid_state', 'Polling-place controls are available only while on-site voting is globally open.', 409);
            }

            $control = ElectionPollingControl::query()->where('election_id', $election->id)->where('college', $college)->lockForUpdate()->first()
                ?? new ElectionPollingControl(['election_id' => $election->id, 'college' => $college, 'onsite_enabled' => true]);
            if ($control->closed_at) {
                throw new DomainError('place_closed', 'This polling place was closed early and cannot be reopened.', 409);
            }

            $meta = ['college' => $college];
            switch ($action) {
                case 'pause_place':
                    if (! $control->onsite_enabled) {
                        throw new DomainError('invalid_state', 'This polling place is already paused.', 409);
                    }
                    $control->onsite_enabled = false;
                    break;
                case 'resume_place':
                    if ($control->onsite_enabled) {
                        throw new DomainError('invalid_state', 'This polling place is not paused.', 409);
                    }
                    if ($this->placeClosesAt($election, $control)->lte(now())) {
                        throw new DomainError('scheduled_end', 'This polling place has reached its scheduled closing time. Extend it instead.', 409);
                    }
                    $control->onsite_enabled = true;
                    break;
                case 'extend_place':
                    $minutes = (int) ($extra['minutes'] ?? 0);
                    if ($minutes < 5 || $minutes > 120) {
                        throw new DomainError('invalid_minutes', 'Extend by 5 to 120 minutes.', 422);
                    }
                    $current = $this->placeClosesAt($election, $control);
                    $from = $current->gt(now()) ? $current : now();
                    $control->onsite_ends_at = $from->copy()->addMinutes($minutes);
                    $meta += ['from' => $current->toIso8601String(), 'to' => $control->onsite_ends_at->toIso8601String(), 'minutes' => $minutes];
                    break;
                case 'close_place':
                    $control->onsite_enabled = false;
                    $control->closed_at = now();
                    $control->onsite_ends_at = now();
                    break;
            }
            $control->reason = $reason;
            $control->updated_by = $actor->id;
            $control->save();

            VotingControlEvent::query()->create([
                'election_id' => $election->id,
                'action' => $action,
                'reason' => $reason,
                'actor_id' => $actor->id,
                'actor_label' => $actor->auditLabel(),
                'meta' => $meta,
                'created_at' => now(),
            ]);
            Audit::log(self::ACTIONS[$action]." ({$college}), {$reason}", 'voting', $election, 'success', $meta, $actor);

            return $control;
        });
    }

    private function placeClosesAt(Election $election, ElectionPollingControl $control): Carbon
    {
        return $control->onsite_ends_at ?? $election->channelClosesAt('onsite');
    }

    private function extend(Election $election, array $extra): array
    {
        $until = isset($extra['until']) ? Carbon::parse($extra['until']) : null;
        if (! $until || $until->lte(now()) || $until->lte($election->end_at)) {
            throw new DomainError('invalid_time', 'The new closing time must be later than the current one.', 422);
        }
        if (! in_array($election->status, [ElectionStatus::Open, ElectionStatus::Paused, ElectionStatus::Draft], true)) {
            throw new DomainError('invalid_state', 'Voting has already closed.', 409);
        }
        $meta = ['from' => $election->end_at->toIso8601String(), 'to' => $until->toIso8601String()];
        $election->end_at = $until;
        if ($election->onsite_end_at && $election->onsite_end_at->lt($until)) {
            $election->onsite_end_at = $until;
        }

        return $meta;
    }

    private function expect(ElectionStatus $status, array $allowed, string $message): void
    {
        if (! in_array($status, $allowed, true)) {
            throw new DomainError('invalid_state', $message, 409);
        }
    }

    /** Scheduler: open and close elections on time (System actor). */
    public function tick(): void
    {
        Election::query()->where('status', ElectionStatus::Draft->value)
            ->whereNotNull('ballot_locked_at')
            ->where('electronic_ballot_enabled', true)
            ->where('start_at', '<=', now())->where('end_at', '>', now())
            ->get()
            ->each(function (Election $e) {
                if ($this->readiness->isReady($e)) {
                    $this->act($e, 'open', 'Scheduled opening', null);
                }
            });

        Election::query()->whereIn('status', [ElectionStatus::Open->value, ElectionStatus::Paused->value])
            ->where('recovery_mode', false)
            ->where('end_at', '<=', now())
            ->where(fn ($q) => $q->whereNull('onsite_end_at')->orWhere('onsite_end_at', '<=', now()))
            ->each(function (Election $e) {
                $hasExtendedPlace = $e->onsite_enabled && $e->pollingControls()
                    ->where('onsite_enabled', true)
                    ->whereNull('closed_at')
                    ->whereNotNull('onsite_ends_at')
                    ->where('onsite_ends_at', '>', now())
                    ->exists();
                if (! $hasExtendedPlace) {
                    $this->act($e, 'close', 'Scheduled closing', null);
                }
            });

        Election::query()->where('live_tally_status', 'on')->each(fn (Election $e) => $this->liveTally->refreshIfDue($e));
    }

    public function milestoneBackup(string $label): void
    {
        if (app()->runningUnitTests()) {
            return;
        }
        try {
            Artisan::queue('backup:run', ['--only-db' => true]);
            Audit::log("Milestone backup queued ({$label})", 'system');
        } catch (\Throwable $e) {
            report($e);
        }
    }
}

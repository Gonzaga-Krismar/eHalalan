<?php

namespace App\Domain\Voting\Services;

use App\Domain\Shared\Enums\ElectionStatus;
use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Models\Election;
use App\Models\User;
use App\Models\VotingControlEvent;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

/** Voting control (A.16). Every transition needs a reason and is logged and audited. */
class VotingControl
{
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
    ];

    public const CRITICAL = ['suspend_all', 'close'];

    public function act(Election $election, string $action, string $reason, ?User $actor, array $extra = []): Election
    {
        if (! isset(self::ACTIONS[$action])) {
            throw new DomainError('unknown_action', 'Unknown action.', 422);
        }
        if ($actor && in_array($action, self::CRITICAL, true) && ! $actor->can('voting.control.critical')) {
            throw new DomainError('forbidden', 'Only the Chief Commissioner can suspend or close voting.', 403);
        }

        return DB::transaction(function () use ($election, $action, $reason, $actor, $extra) {
            $election = Election::query()->whereKey($election->id)->lockForUpdate()->firstOrFail();
            $status = $election->status;
            $meta = [];

            $notClosed = [ElectionStatus::Open, ElectionStatus::Paused, ElectionStatus::Draft];
            switch ($action) {
                case 'open':
                    $this->expect($status, [ElectionStatus::Draft], 'Voting can only be opened before it starts.');
                    if (! $election->isBallotLocked()) {
                        throw new DomainError('ballot_unlocked', 'Lock the ballot before opening voting.', 409);
                    }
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
            ->each(fn (Election $e) => $this->act($e, 'open', 'Scheduled opening', null));

        Election::query()->whereIn('status', [ElectionStatus::Open->value, ElectionStatus::Paused->value])
            ->where('end_at', '<=', now())
            ->where(fn ($q) => $q->whereNull('onsite_end_at')->orWhere('onsite_end_at', '<=', now()))
            ->each(fn (Election $e) => $this->act($e, 'close', 'Scheduled closing', null));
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

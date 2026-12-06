<?php

namespace App\Domain\Shared\Enums;

enum ElectionStatus: string
{
    case Draft = 'draft';
    case Open = 'open';
    case Paused = 'paused';
    case Closed = 'closed';
    case Certified = 'certified';
    case Archived = 'archived';

    public function label(): string
    {
        return match ($this) {
            self::Draft => 'Not yet open',
            self::Open => 'Voting open',
            self::Paused => 'Voting suspended',
            self::Closed => 'Voting closed',
            self::Certified => 'Results certified',
            self::Archived => 'Archived',
        };
    }

    /** Voting has ended: tallies may be shown to staff. */
    public function isAfterVoting(): bool
    {
        return in_array($this, [self::Closed, self::Certified, self::Archived], true);
    }
}

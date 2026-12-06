<?php

namespace App\Domain\Shared\Enums;

enum CandidateStatus: string
{
    case Draft = 'draft';
    case Pending = 'pending';
    case InReview = 'in_review';
    case NeedsCorrection = 'needs_correction';
    case Qualified = 'qualified';
    case Rejected = 'rejected';
    case Withdrawn = 'withdrawn';

    public function label(): string
    {
        return match ($this) {
            self::Draft => 'Draft',
            self::Pending => 'Submitted',
            self::InReview => 'In review',
            self::NeedsCorrection => 'Needs correction',
            self::Qualified => 'Qualified',
            self::Rejected => 'Rejected',
            self::Withdrawn => 'Withdrawn',
        };
    }

    public function isReviewable(): bool
    {
        return in_array($this, [self::Pending, self::InReview, self::NeedsCorrection], true);
    }
}

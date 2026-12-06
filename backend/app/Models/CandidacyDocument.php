<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CandidacyDocument extends Model
{
    use HasUuids;

    protected $guarded = ['id'];

    protected $hidden = ['file_path'];

    public const TYPES = [
        'coc' => 'Certificate of candidacy',
        'cor' => 'Certificate of registration (COR)',
        'grades' => 'Certified true copy of grades',
        'good_moral' => 'Good moral certificate',
        'leadership' => 'Proof of leadership (1 year)',
        'party_endorsement' => 'Party endorsement or independent declaration',
    ];

    public function candidate(): BelongsTo
    {
        return $this->belongsTo(Candidate::class);
    }
}

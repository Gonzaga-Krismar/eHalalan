<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

/** Records THAT a student voted, never WHAT. No link to ballots exists anywhere. */
class VoterParticipation extends Model
{
    use HasUuids;

    public $timestamps = false;

    protected $guarded = ['id'];

    protected $casts = ['voted_at' => 'datetime'];

    public function voter(): BelongsTo
    {
        return $this->belongsTo(Voter::class, 'student_id', 'student_id');
    }

    public function election(): BelongsTo
    {
        return $this->belongsTo(Election::class);
    }

    public function receipt(): HasOne
    {
        return $this->hasOne(VoteReceipt::class, 'participation_id');
    }
}

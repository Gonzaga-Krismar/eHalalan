<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasVersion4Uuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Anonymous ballot. SECRECY: no voter, participation, device, IP or exact time is stored.
 * IDs are random v4 UUIDs so insertion order cannot be inferred from them.
 */
class Ballot extends Model
{
    use HasVersion4Uuids;

    public $timestamps = false;

    protected $guarded = [];

    protected $casts = ['submitted_at' => 'datetime'];

    public function election(): BelongsTo
    {
        return $this->belongsTo(Election::class);
    }

    public function selections(): HasMany
    {
        return $this->hasMany(BallotSelection::class);
    }
}

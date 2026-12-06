<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TieResolution extends Model
{
    use HasUuids;

    protected $guarded = ['id'];

    protected $casts = ['candidate_ids' => 'array', 'winner_ids' => 'array'];

    public function decider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decided_by');
    }
}

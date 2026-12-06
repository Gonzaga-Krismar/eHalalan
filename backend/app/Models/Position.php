<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Position extends Model
{
    use HasFactory, HasUuids;

    protected $guarded = ['id'];

    public function election(): BelongsTo
    {
        return $this->belongsTo(Election::class);
    }

    public function candidates(): HasMany
    {
        return $this->hasMany(Candidate::class);
    }

    public function qualifiedCandidates(): HasMany
    {
        return $this->hasMany(Candidate::class)->where('status', 'qualified')->orderBy('full_name');
    }

    public function maxVotes(): int
    {
        return $this->max_votes ?: $this->seats;
    }
}

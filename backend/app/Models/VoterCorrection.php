<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VoterCorrection extends Model
{
    use HasUuids;

    protected $guarded = ['id'];

    protected $hidden = ['evidence_path'];

    protected function casts(): array
    {
        return [
            'changes' => 'array',
            'requires_chief_approval' => 'boolean',
            'reviewed_at' => 'datetime',
            'applied_at' => 'datetime',
        ];
    }

    public function voter(): BelongsTo
    {
        return $this->belongsTo(Voter::class, 'student_id', 'student_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}

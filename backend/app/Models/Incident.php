<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Incident extends Model
{
    use HasFactory, HasUuids;

    protected $guarded = ['id'];

    protected $hidden = ['evidence_path'];

    protected $casts = ['filed_at' => 'datetime', 'occurred_at' => 'datetime', 'resolved_at' => 'datetime', 'within_deadline' => 'boolean'];

    public const TYPES = [
        'complaint' => 'Complaint',
        'recount_motion' => 'Recount motion',
        'minor_offense' => 'Minor offense',
        'grave_offense' => 'Grave offense',
        'technical_incident' => 'Technical incident',
        'breach' => 'Personal data breach',
    ];

    public const DUE_PROCESS = [
        'written_notice' => 'Written notice sent',
        'explanation_received' => 'Explanation received',
        'hearing_held' => 'Hearing held',
    ];

    public function election(): BelongsTo
    {
        return $this->belongsTo(Election::class);
    }

    public function position(): BelongsTo
    {
        return $this->belongsTo(Position::class);
    }

    public function steps(): HasMany
    {
        return $this->hasMany(DueProcessStep::class);
    }

    public function sanctions(): HasMany
    {
        return $this->hasMany(Sanction::class);
    }

    public function respondentParty(): BelongsTo
    {
        return $this->belongsTo(Party::class, 'respondent_id');
    }

    public function respondentCandidate(): BelongsTo
    {
        return $this->belongsTo(Candidate::class, 'respondent_id');
    }

    public function isOffense(): bool
    {
        return in_array($this->type, ['minor_offense', 'grave_offense'], true);
    }
}

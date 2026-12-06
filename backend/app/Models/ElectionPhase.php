<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ElectionPhase extends Model
{
    use HasUuids;

    protected $guarded = ['id'];

    protected $casts = ['starts_at' => 'datetime', 'ends_at' => 'datetime'];

    public const LABELS = [
        'election_period' => 'Election period opens',
        'filing' => 'Filing of candidacy',
        'screening' => 'Screening and official list',
        'campaign' => 'Campaign period',
        'voter_list_freeze' => 'Voter list frozen',
        'miting_de_avance' => 'Miting de avance',
        'voting' => 'Voting',
        'proclamation' => 'Proclamation',
        'complaints' => 'Complaints and recount motions',
    ];

    public function election(): BelongsTo
    {
        return $this->belongsTo(Election::class);
    }

    public function isActive(): bool
    {
        return now()->gte($this->starts_at) && ($this->ends_at === null || now()->lte($this->ends_at));
    }
}

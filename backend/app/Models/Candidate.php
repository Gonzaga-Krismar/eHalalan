<?php

namespace App\Models;

use App\Domain\Shared\Enums\CandidateStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

class Candidate extends Model
{
    use HasFactory, HasUuids;

    protected $guarded = ['id'];

    protected $appends = ['photo_url'];

    protected function casts(): array
    {
        return [
            'status' => CandidateStatus::class,
            'submitted_at' => 'datetime',
            'correction_deadline' => 'datetime',
            'reviewed_at' => 'datetime',
        ];
    }

    public function election(): BelongsTo
    {
        return $this->belongsTo(Election::class);
    }

    public function position(): BelongsTo
    {
        return $this->belongsTo(Position::class);
    }

    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    public function voter(): BelongsTo
    {
        return $this->belongsTo(Voter::class, 'student_id', 'student_id');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(CandidacyDocument::class);
    }

    public function checks(): HasMany
    {
        return $this->hasMany(ScreeningCheck::class);
    }

    public function materials(): HasMany
    {
        return $this->hasMany(CampaignMaterial::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /** Only an approved photo is ever public (FR-12). */
    public function getPhotoUrlAttribute(): ?string
    {
        return $this->photo_path && $this->photo_status === 'approved' ? Storage::disk('public')->url($this->photo_path) : null;
    }
}

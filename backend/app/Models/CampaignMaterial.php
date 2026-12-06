<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class CampaignMaterial extends Model
{
    use HasUuids;

    protected $guarded = ['id'];

    protected $hidden = ['file_path'];

    protected $appends = ['url'];

    public function candidate(): BelongsTo
    {
        return $this->belongsTo(Candidate::class);
    }

    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    /** Public URL only once approved; pending files stay private (FR-12). */
    public function getUrlAttribute(): ?string
    {
        return $this->status === 'approved' ? Storage::disk('public')->url($this->file_path) : null;
    }
}

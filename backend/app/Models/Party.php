<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

class Party extends Model
{
    use HasFactory, HasUuids;

    protected $guarded = ['id'];

    protected $appends = ['logo_url'];

    public function candidates(): HasMany
    {
        return $this->hasMany(Candidate::class);
    }

    public function materials(): HasMany
    {
        return $this->hasMany(CampaignMaterial::class);
    }

    public function getLogoUrlAttribute(): ?string
    {
        return $this->logo_path ? Storage::disk('public')->url($this->logo_path) : null;
    }
}

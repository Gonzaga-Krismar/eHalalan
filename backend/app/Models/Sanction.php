<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Sanction extends Model
{
    use HasUuids;

    const UPDATED_AT = null;

    protected $guarded = ['id'];

    protected $casts = ['disqualified' => 'boolean'];

    public function incident(): BelongsTo
    {
        return $this->belongsTo(Incident::class);
    }
}

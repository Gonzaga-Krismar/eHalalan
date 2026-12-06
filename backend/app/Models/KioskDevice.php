<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KioskDevice extends Model
{
    use HasUuids;

    protected $guarded = ['id'];

    protected $hidden = ['token_hash'];

    protected $casts = ['paired_at' => 'datetime', 'last_seen_at' => 'datetime', 'revoked_at' => 'datetime'];

    public function collegeRecord(): BelongsTo
    {
        return $this->belongsTo(College::class, 'college', 'code');
    }

    public function registrar(): BelongsTo
    {
        return $this->belongsTo(User::class, 'registered_by');
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VoterImport extends Model
{
    use HasUuids;

    protected $guarded = ['id'];

    protected $hidden = ['stored_path'];

    protected function casts(): array
    {
        return [
            'column_mapping' => 'array',
            'resolutions' => 'array',
            'dpo_confirmed_at' => 'datetime',
            'purge_after' => 'datetime',
        ];
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }
}

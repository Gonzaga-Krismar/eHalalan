<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HandoverItem extends Model
{
    use HasUuids;

    public $timestamps = false;

    protected $guarded = ['id'];

    protected $casts = ['done_at' => 'datetime'];

    public const DEFAULT_ITEMS = [
        'Admin roles moved to the new office holders',
        'Hosting and domain access transferred',
        'Source code repository access',
        'Admin manual and voter guide, latest version',
        'Backup restore tested',
        'Voter list deleted after the protest period',
    ];

    public function doer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'done_by');
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SubmissionToken extends Model
{
    use HasUuids;

    const UPDATED_AT = null;

    protected $guarded = ['id'];

    public function receipt(): BelongsTo
    {
        return $this->belongsTo(VoteReceipt::class, 'receipt_id');
    }

    public static function hashKey(string $key): string
    {
        return hash('sha256', $key);
    }
}

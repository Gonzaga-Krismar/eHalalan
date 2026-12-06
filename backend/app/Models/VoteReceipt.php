<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VoteReceipt extends Model
{
    use HasUuids;

    const UPDATED_AT = null;

    protected $guarded = ['id'];

    /** No 0/O/1/I so codes are easy to read aloud. */
    public const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

    public function participation(): BelongsTo
    {
        return $this->belongsTo(VoterParticipation::class, 'participation_id');
    }

    /** Format 7KQ-4P2-XM. */
    public static function newCode(): string
    {
        $c = '';
        for ($i = 0; $i < 8; $i++) {
            $c .= self::ALPHABET[random_int(0, strlen(self::ALPHABET) - 1)];
        }

        return substr($c, 0, 3).'-'.substr($c, 3, 3).'-'.substr($c, 6, 2);
    }
}

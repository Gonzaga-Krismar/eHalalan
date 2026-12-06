<?php

namespace App\Domain\Shared\Services;

use App\Models\LoginCode;
use App\Models\Setting;
use Illuminate\Support\Facades\DB;

/**
 * One-time 6-digit codes. Only an HMAC of the code is stored; codes are single-use,
 * expire, and lock after too many wrong attempts.
 */
class CodeService
{
    public static function hash(string $code): string
    {
        return hash_hmac('sha256', $code, (string) config('app.key'));
    }

    /** @return array{0: LoginCode, 1: string} the record and the plain code (show or send once, never store) */
    public function issue(string $ownerType, string $ownerId, string $purpose, ?int $ttlMinutes = null, ?string $issuedBy = null, ?string $electionId = null): array
    {
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $ttl = $ttlMinutes ?? (int) Setting::get('code_ttl_minutes', 10);

        $record = DB::transaction(function () use ($ownerType, $ownerId, $purpose, $code, $ttl, $issuedBy, $electionId) {
            LoginCode::query()
                ->where(['owner_type' => $ownerType, 'owner_id' => $ownerId, 'purpose' => $purpose, 'status' => 'waiting'])
                ->update(['status' => 'cancelled']);

            return LoginCode::query()->create([
                'owner_type' => $ownerType,
                'owner_id' => $ownerId,
                'purpose' => $purpose,
                'code_hash' => self::hash($code),
                'code_hint' => $purpose === 'onsite_voting' ? substr($code, -3) : null,
                'expires_at' => now()->addMinutes($ttl),
                'issued_by' => $issuedBy,
                'election_id' => $electionId,
            ]);
        });

        return [$record, $code];
    }

    /** @return 'ok'|'invalid'|'expired'|'locked' */
    public function verify(string $ownerType, string $ownerId, string $purpose, string $code, ?string $electionId = null): string
    {
        return DB::transaction(function () use ($ownerType, $ownerId, $purpose, $code, $electionId) {
            $record = LoginCode::query()
                ->where(['owner_type' => $ownerType, 'owner_id' => $ownerId, 'purpose' => $purpose, 'status' => 'waiting'])
                ->when($electionId, fn ($q) => $q->where('election_id', $electionId))
                ->latest()->lockForUpdate()->first();

            if (! $record) {
                return 'expired';
            }
            if ($record->expires_at->isPast()) {
                $record->update(['status' => 'expired']);

                return 'expired';
            }
            $record->increment('attempts');
            if (! hash_equals($record->code_hash, self::hash(preg_replace('/\D/', '', $code)))) {
                if ($record->attempts >= (int) Setting::get('code_max_attempts', 5)) {
                    $record->update(['status' => 'expired']);

                    return 'locked';
                }

                return 'invalid';
            }
            $record->update(['status' => 'used', 'used_at' => now()]);

            return 'ok';
        });
    }
}

<?php

namespace App\Domain\Shared\Services;

use App\Models\AuditLog;
use App\Models\User;
use App\Models\Voter;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

/**
 * Writes append-only audit entries. Never pass ballot choices in $metadata.
 */
class Audit
{
    public static function log(
        string $action,
        string $module,
        ?Model $entity = null,
        string $outcome = 'success',
        array $metadata = [],
        User|Voter|null $actor = null,
    ): AuditLog {
        $actor ??= Auth::guard('web')->user() ?? Auth::guard('voter')->user();

        [$type, $id, $label] = match (true) {
            $actor instanceof User => ['staff', $actor->id, $actor->auditLabel()],
            $actor instanceof Voter => ['voter', $actor->student_id, 'Student'],
            default => ['system', null, 'System'],
        };

        $ip = request()?->ip();

        return AuditLog::query()->create([
            'actor_type' => $type,
            'actor_id' => $id,
            'actor_label' => $label,
            'action' => $action,
            'module' => $module,
            'entity_type' => $entity ? class_basename($entity) : null,
            'entity_id' => $entity?->getKey(),
            'outcome' => $outcome,
            'metadata' => $metadata ?: null,
            'ip_hash' => $ip ? hash_hmac('sha256', $ip, (string) config('app.key')) : null,
            'created_at' => now(),
        ]);
    }
}

<?php

namespace App\Models;

use App\Domain\Shared\Enums\StaffRole;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Spatie\Permission\Traits\HasRoles;

/** Staff account (ELECOM, college reps, polling officers, party reps, system admin). */
class User extends Authenticatable
{
    use HasFactory, HasRoles, HasUuids, Notifiable;

    protected $guarded = ['id'];

    protected $hidden = ['password', 'remember_token', 'polling_pin_hash'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
        ];
    }

    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    public function collegeRecord(): BelongsTo
    {
        return $this->belongsTo(College::class, 'college', 'code');
    }

    /** Label shown in the audit log "Who" column, e.g. "Chief Commissioner" or "Collegiate Comm., CAS". */
    public function auditLabel(): string
    {
        if ($this->title) {
            return $this->title;
        }
        $role = $this->getRoleNames()->first();

        return match ($role) {
            'college_rep' => 'Collegiate Comm., '.$this->college,
            'polling_officer' => 'Polling officer, '.$this->college,
            default => StaffRole::tryFrom((string) $role)?->label() ?? 'Staff',
        };
    }
}

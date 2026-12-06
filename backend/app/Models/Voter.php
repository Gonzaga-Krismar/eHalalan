<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

/** A student on the approved masterlist. Signs in with student ID + emailed code (no password). */
class Voter extends Authenticatable
{
    use HasFactory, Notifiable;

    protected $primaryKey = 'student_id';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $guarded = [];

    protected $hidden = ['remember_token'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'activated_at' => 'datetime',
            'activation_rejected_at' => 'datetime',
            'consent_at' => 'datetime',
            'removed_at' => 'datetime',
            'year_level' => 'integer',
        ];
    }

    public function getAuthPassword(): string
    {
        return '';
    }

    public function collegeRecord(): BelongsTo
    {
        return $this->belongsTo(College::class, 'college', 'code');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function participations(): HasMany
    {
        return $this->hasMany(VoterParticipation::class, 'student_id', 'student_id');
    }

    public function candidacies(): HasMany
    {
        return $this->hasMany(Candidate::class, 'student_id', 'student_id');
    }

    public function isEligible(): bool
    {
        return $this->removed_at === null
            && in_array(strtolower((string) $this->enrollment_status), config('ehalalan.eligible_statuses'), true);
    }

    public function isActivated(): bool
    {
        return $this->activated_at !== null;
    }

    /** none | verify_email | awaiting_approval | active | rejected */
    public function activationStatus(): string
    {
        return match (true) {
            $this->activated_at !== null => 'active',
            $this->activation_rejected_at !== null && $this->email_verified_at === null => 'rejected',
            $this->email_verified_at !== null => 'awaiting_approval',
            $this->email !== null => 'verify_email',
            default => 'none',
        };
    }

    public function hasVoted(Election $election): bool
    {
        return $this->participations()->where('election_id', $election->id)->exists();
    }

    public function maskedEmail(): ?string
    {
        if (! $this->email) {
            return null;
        }
        [$user, $domain] = explode('@', $this->email, 2) + [1 => ''];

        return mb_substr($user, 0, 1).str_repeat('•', max(3, mb_strlen($user) - 1)).'@'.$domain;
    }
}

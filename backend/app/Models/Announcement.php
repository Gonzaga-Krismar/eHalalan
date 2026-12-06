<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Announcement extends Model
{
    use HasFactory, HasUuids;

    protected $guarded = ['id'];

    protected $hidden = ['attachment_path'];

    protected $casts = ['publish_at' => 'datetime', 'published_at' => 'datetime', 'meeting_at' => 'datetime'];

    public const TYPES = [
        'announcement' => 'Announcement',
        'resolution' => 'Resolution',
        'meeting_notice' => 'Meeting notice',
        'guideline' => 'Guideline',
        'document' => 'Official document',
    ];

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    /** Published, or scheduled with a publish time that has passed. */
    public function scopePublic(Builder $q): Builder
    {
        return $q->where(fn ($q) => $q->where('status', 'published')
            ->orWhere(fn ($q) => $q->where('status', 'scheduled')->where('publish_at', '<=', now())));
    }

    /** Meeting notices must be published at least N days before the meeting. */
    public function noticeDaysMet(): ?bool
    {
        if ($this->type !== 'meeting_notice' || ! $this->meeting_at) {
            return null;
        }
        $from = $this->publish_at ?? $this->published_at ?? now();

        return $from->copy()->startOfDay()->diffInDays($this->meeting_at->copy()->startOfDay(), false) >= (int) Setting::get('meeting_notice_days', 3);
    }
}

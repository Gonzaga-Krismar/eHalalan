<?php

namespace App\Domain\Info\Services;

use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Models\Announcement;
use App\Models\Election;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/** Announcements, resolutions, meeting notices, guidelines and documents (FR-01, FR-02, FR-05, A.2). */
class AnnouncementService
{
    public function save(array $data, User $by, ?Announcement $a = null, ?UploadedFile $attachment = null): Announcement
    {
        $status = $data['status'];
        $publishAt = isset($data['publish_at']) && $data['publish_at'] ? Carbon::parse($data['publish_at']) : null;
        if ($status === 'scheduled' && (! $publishAt || $publishAt->isPast())) {
            throw new DomainError('invalid_schedule', 'Pick a publish time in the future to schedule this post.', 422);
        }
        if ($data['type'] === 'meeting_notice' && empty($data['meeting_at'])) {
            throw new DomainError('meeting_time_required', 'A meeting notice needs the meeting date and time.', 422);
        }

        $a ??= new Announcement(['author_id' => $by->id, 'election_id' => Election::current()?->id]);
        $wasPublished = $a->status === 'published';
        $a->fill([
            'type' => $data['type'],
            'title' => $data['title'],
            'body' => HtmlSanitizer::clean($data['body'] ?? null),
            'status' => $status,
            'publish_at' => $status === 'scheduled' ? $publishAt : null,
            'meeting_at' => $data['meeting_at'] ?? null,
        ]);
        $a->slug ??= Str::slug(Str::limit($data['title'], 60, '')).'-'.Str::lower(Str::random(4));
        if ($status === 'published' && ! $wasPublished) {
            $a->published_at = now();
        }
        if ($attachment) {
            $a->attachment_path = Storage::disk('local')->putFile('announcements', $attachment);
            $a->attachment_name = mb_substr($attachment->getClientOriginalName(), 0, 200);
        }
        $a->facebook_caption = $this->caption($a);
        $a->save();

        Audit::log(($a->wasRecentlyCreated ? 'Created' : 'Updated')." {$a->type} \"{$a->title}\" ({$status})", 'info', $a, 'success', [], $by);
        Cache::increment('public_cache_version');

        return $a;
    }

    public function caption(Announcement $a): string
    {
        $election = Election::current()?->name ?? 'the election';

        return "{$a->title}. Read the full post on eHALALAN, the official source for {$election}.";
    }

    public function publishDue(): int
    {
        $n = 0;
        Announcement::query()->where('status', 'scheduled')->where('publish_at', '<=', now())->each(function (Announcement $a) use (&$n) {
            $a->update(['status' => 'published', 'published_at' => $a->publish_at]);
            Audit::log("Published scheduled post \"{$a->title}\"", 'info', $a, 'success', [], null);
            $n++;
        });
        if ($n) {
            Cache::increment('public_cache_version');
        }

        return $n;
    }
}

<?php

namespace App\Http\Controllers\Public;

use App\Domain\Info\Services\CalendarRules;
use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\Election;
use App\Support\Context;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class InfoController extends Controller
{
    public function announcements(Request $request): Response
    {
        $type = $request->string('type')->toString();

        return Inertia::render('public/Announcements', [
            'type' => $type ?: null,
            'items' => Announcement::query()->public()
                ->when($type, fn ($q) => $q->where('type', $type))
                ->whereNotIn('type', ['guideline', 'document'])
                ->latest('published_at')->latest('publish_at')
                ->paginate(12, ['id', 'title', 'slug', 'type', 'published_at', 'publish_at', 'meeting_at'])->withQueryString(),
        ]);
    }

    public function announcement(string $slug): Response
    {
        $a = Announcement::query()->public()->where('slug', $slug)->firstOrFail();

        return Inertia::render('public/AnnouncementShow', [
            'item' => $a->only(['id', 'title', 'slug', 'type', 'body', 'published_at', 'publish_at', 'meeting_at', 'attachment_name']),
            'typeLabel' => Announcement::TYPES[$a->type],
        ]);
    }

    public function attachment(string $slug)
    {
        $a = Announcement::query()->public()->where('slug', $slug)->whereNotNull('attachment_path')->firstOrFail();

        return Storage::disk('local')->download($a->attachment_path, $a->attachment_name);
    }

    public function documents(): Response
    {
        return Inertia::render('public/Documents', [
            'items' => Announcement::query()->public()->whereIn('type', ['guideline', 'document', 'resolution'])
                ->latest('published_at')->get(['id', 'title', 'slug', 'type', 'published_at', 'attachment_name']),
        ]);
    }

    public function calendar(CalendarRules $rules): Response
    {
        $data = Cache::remember(Context::cacheKey('calendar'), 60, function () {
            $e = Election::current();
            $phases = $e?->phases()->get() ?? collect();

            return [
                'phases' => $phases->map(fn ($p) => [
                    'key' => $p->phase,
                    'label' => Context::phaseLabel($p->phase),
                    'starts_at' => $p->starts_at->toIso8601String(),
                    'ends_at' => $p->ends_at?->toIso8601String(),
                    'rule' => CalendarRules::REFS[$p->phase] ?? null,
                ])->values(),
            ];
        });

        return Inertia::render('public/Calendar', $data);
    }

    public function electionCode(): Response
    {
        return Inertia::render('public/ElectionCode', ['rules' => config('ehalalan.calendar_rules')]);
    }

    public function privacy(): Response
    {
        return Inertia::render('public/Privacy', ['dpo' => config('ehalalan.dpo_name')]);
    }
}

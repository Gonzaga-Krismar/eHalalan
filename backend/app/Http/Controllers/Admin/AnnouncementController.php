<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Info\Services\AnnouncementService;
use App\Http\Controllers\Controller;
use App\Models\Announcement;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Announcements admin (A.2, FR-01, FR-02, FR-05). */
class AnnouncementController extends Controller
{
    public function __construct(private AnnouncementService $service) {}

    public function index(Request $request)
    {
        $type = $request->query('type');
        $items = Announcement::query()
            ->when($type, fn ($q) => $q->where('type', $type))
            ->latest('updated_at')->paginate(20)->withQueryString()
            ->through(fn (Announcement $a) => $this->row($a));
        $selected = $request->query('selected') ? Announcement::query()->find($request->query('selected')) : null;

        return Inertia::render('admin/info/Announcements', [
            'items' => $items,
            'type' => $type,
            'selected' => $selected ? $this->row($selected) : null,
            'types' => Announcement::TYPES,
        ]);
    }

    public function create()
    {
        return Inertia::render('admin/info/AnnouncementEditor', ['item' => null, 'types' => Announcement::TYPES]);
    }

    public function store(Request $request)
    {
        $a = $this->service->save($this->validated($request), $request->user(), null, $request->file('attachment'));

        return redirect('/admin/announcements?selected='.$a->id)->with('success', 'Saved.');
    }

    public function edit(Announcement $announcement)
    {
        return Inertia::render('admin/info/AnnouncementEditor', ['item' => $this->row($announcement) + ['body' => $announcement->body], 'types' => Announcement::TYPES]);
    }

    public function update(Request $request, Announcement $announcement)
    {
        $this->service->save($this->validated($request), $request->user(), $announcement, $request->file('attachment'));

        return redirect('/admin/announcements?selected='.$announcement->id)->with('success', 'Saved.');
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'type' => ['required', 'in:'.implode(',', array_keys(Announcement::TYPES))],
            'title' => ['required', 'string', 'max:190'],
            'body' => ['nullable', 'string', 'max:50000'],
            'status' => ['required', 'in:draft,scheduled,published,archived'],
            'publish_at' => ['nullable', 'date'],
            'meeting_at' => ['nullable', 'date'],
            'attachment' => ['nullable', 'file', 'mimes:pdf', 'max:'.config('ehalalan.upload_max_kb')],
        ]);
    }

    private function row(Announcement $a): array
    {
        return [
            'id' => $a->id,
            'title' => $a->title,
            'slug' => $a->slug,
            'type' => $a->type,
            'type_label' => Announcement::TYPES[$a->type],
            'status' => $a->status,
            'publish_at' => $a->publish_at?->toIso8601String(),
            'published_at' => $a->published_at?->toIso8601String(),
            'meeting_at' => $a->meeting_at?->toIso8601String(),
            'notice_met' => $a->noticeDaysMet(),
            'facebook_caption' => $a->facebook_caption,
            'public_url' => url('/announcements/'.$a->slug),
            'attachment_name' => $a->attachment_name,
            'updated_at' => $a->updated_at?->toIso8601String(),
        ];
    }
}

<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Candidacy\Services\CandidacyService;
use App\Domain\Shared\Services\Audit;
use App\Http\Controllers\Controller;
use App\Models\Party;
use App\Support\Context;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

/** Parties (ELECOM) and the party representative portal (FR-08). */
class PartyController extends Controller
{
    public function index()
    {
        return Inertia::render('admin/candidacy/Parties', [
            'parties' => Party::query()->withCount('candidates')->orderBy('name')->get(),
        ]);
    }

    public function store(Request $request)
    {
        $p = Party::query()->create($this->validated($request) + ['status' => 'active']);
        $this->logo($request, $p);
        Audit::log("Added party {$p->name}", 'candidacy', $p);
        Cache::increment('public_cache_version');

        return back()->with('success', 'Party added.');
    }

    public function update(Request $request, Party $party)
    {
        $party->update($this->validated($request, $party) + $request->validate(['status' => ['required', 'in:active,inactive']]));
        $this->logo($request, $party);
        Audit::log("Updated party {$party->name}", 'candidacy', $party);
        Cache::increment('public_cache_version');

        return back()->with('success', 'Party updated.');
    }

    public function portal(Request $request)
    {
        $party = $request->user()->party ?? abort(403, 'Your account is not linked to a party.');
        $election = Context::adminElection();

        return Inertia::render('admin/candidacy/PartyPortal', [
            'party' => $party->only(['id', 'name', 'acronym', 'platform', 'logo_url', 'status']),
            'members' => $party->candidates()->when($election, fn ($q) => $q->where('election_id', $election->id))->with('position:id,title')->get()
                ->map(fn ($c) => ['id' => $c->id, 'full_name' => $c->full_name, 'position' => $c->position->title, 'status' => $c->status->value, 'status_label' => $c->status->label(), 'remarks' => $c->reviewer_remarks]),
            'materials' => $party->materials()->latest()->get(['id', 'title', 'status', 'created_at']),
        ]);
    }

    public function updateOwn(Request $request)
    {
        $party = $request->user()->party ?? abort(403);
        $party->update($request->validate(['acronym' => ['nullable', 'string', 'max:20'], 'platform' => ['nullable', 'string', 'max:10000']]));
        $this->logo($request, $party);
        Audit::log("Party representative updated {$party->name}", 'candidacy', $party);
        Cache::increment('public_cache_version');

        return back()->with('success', 'Party profile saved.');
    }

    public function material(Request $request, CandidacyService $service)
    {
        $party = $request->user()->party ?? abort(403);
        $data = $request->validate(['title' => ['required', 'string', 'max:120'], 'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:'.config('ehalalan.upload_max_kb')]]);
        $service->uploadMaterial(null, $party, $data['title'], $request->file('file'));

        return back()->with('success', 'Material uploaded for ELECOM approval.');
    }

    private function validated(Request $request, ?Party $party = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:120', 'unique:parties,name'.($party ? ','.$party->id : '')],
            'acronym' => ['nullable', 'string', 'max:20'],
            'platform' => ['nullable', 'string', 'max:10000'],
        ]);
    }

    private function logo(Request $request, Party $party): void
    {
        if ($request->hasFile('logo')) {
            $request->validate(['logo' => ['image', 'mimes:png,jpg,jpeg', 'max:1024']]);
            $party->update(['logo_path' => Storage::disk('public')->putFile('logos', $request->file('logo'))]);
        }
    }
}

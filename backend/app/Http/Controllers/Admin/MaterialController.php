<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Candidacy\Services\CandidacyService;
use App\Http\Controllers\Controller;
use App\Models\CampaignMaterial;
use App\Models\Candidate;
use App\Support\Context;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Approval of campaign materials and candidate photos (FR-08, FR-12). */
class MaterialController extends Controller
{
    public function __construct(private CandidacyService $service) {}

    public function index()
    {
        $election = Context::adminElectionOrFail();

        return Inertia::render('admin/candidacy/Materials', [
            'materials' => CampaignMaterial::query()->with(['candidate:id,full_name', 'party:id,name'])
                ->where(fn ($q) => $q->whereHas('candidate', fn ($q) => $q->where('election_id', $election->id))->orWhereNotNull('party_id'))
                ->orderByRaw("CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END")->latest()->limit(200)->get()
                ->map(fn ($m) => ['id' => $m->id, 'title' => $m->title, 'owner' => $m->candidate?->full_name ?? $m->party?->name, 'status' => $m->status, 'mime' => $m->mime, 'url' => FileController::url('material', $m->id), 'created_at' => $m->created_at->toIso8601String()]),
            'photos' => Candidate::query()->where('election_id', $election->id)->whereNotNull('photo_path')
                ->orderByRaw("CASE photo_status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END")->get()
                ->map(fn ($c) => ['id' => $c->id, 'full_name' => $c->full_name, 'status' => $c->photo_status, 'url' => FileController::url('photo', $c->id)]),
        ]);
    }

    public function review(Request $request, CampaignMaterial $material)
    {
        $data = $request->validate(['approve' => ['required', 'boolean']]);
        $this->service->reviewMaterial($material, $data['approve'], $request->user());

        return back()->with('success', $data['approve'] ? 'Material approved and published.' : 'Material rejected.');
    }

    public function reviewPhoto(Request $request, Candidate $candidate)
    {
        $data = $request->validate(['approve' => ['required', 'boolean']]);
        $this->service->reviewPhoto($candidate, $data['approve'], $request->user());

        return back()->with('success', $data['approve'] ? 'Photo approved.' : 'Photo rejected.');
    }
}

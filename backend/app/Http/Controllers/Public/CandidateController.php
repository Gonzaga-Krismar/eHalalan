<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Candidate;
use App\Models\College;
use App\Models\Election;
use App\Models\Party;
use App\Support\Context;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

/** Only qualified candidates and approved materials are ever public (FR-03, FR-12, A.5). */
class CandidateController extends Controller
{
    public function index(): Response
    {
        $data = Cache::remember(Context::cacheKey('candidates'), 60, function () {
            $election = Election::current();
            $positions = $election?->positions()->with(['qualifiedCandidates.party:id,name,acronym', 'qualifiedCandidates.voter:student_id,college,program'])->get() ?? collect();

            return [
                'positions' => $positions->map(fn ($p) => [
                    'id' => $p->id,
                    'title' => $p->title,
                    'seats' => $p->seats,
                    'college' => $p->college,
                    'candidates' => $p->qualifiedCandidates->map(fn ($c) => $this->card($c))->values(),
                ])->values(),
                'parties' => Party::query()->where('status', 'active')->orderBy('name')->get(['id', 'name', 'acronym', 'logo_path']),
                'colleges' => College::query()->orderBy('sort_order')->pluck('name', 'code'),
            ];
        });

        return Inertia::render('public/Candidates', $data);
    }

    public function show(Candidate $candidate): Response
    {
        abort_unless($candidate->status->value === 'qualified', 404);
        $candidate->load(['party:id,name,acronym,logo_path', 'position:id,title,seats,college', 'voter:student_id,college,program,year_level', 'materials' => fn ($q) => $q->where('status', 'approved')]);

        return Inertia::render('public/CandidateShow', [
            'candidate' => $this->card($candidate) + [
                'position' => $candidate->position->title,
                'year_level' => $candidate->voter?->year_level,
                'materials' => $candidate->materials->map(fn ($m) => ['id' => $m->id, 'title' => $m->title, 'url' => $m->url, 'mime' => $m->mime]),
                'party_logo' => $candidate->party?->logo_url,
            ],
        ]);
    }

    public function parties(): Response
    {
        return Inertia::render('public/Parties', [
            'parties' => Party::query()->where('status', 'active')->withCount(['candidates' => fn ($q) => $q->where('status', 'qualified')])->orderBy('name')->get(),
        ]);
    }

    public function party(Party $party): Response
    {
        abort_unless($party->status === 'active', 404);
        $party->load(['candidates' => fn ($q) => $q->where('status', 'qualified')->with('position:id,title,sort_order', 'voter:student_id,college,program'), 'materials' => fn ($q) => $q->where('status', 'approved')]);

        return Inertia::render('public/PartyShow', [
            'party' => $party->only(['id', 'name', 'acronym', 'platform', 'logo_url']),
            'candidates' => $party->candidates->sortBy('position.sort_order')->map(fn ($c) => $this->card($c) + ['position' => $c->position->title])->values(),
            'materials' => $party->materials->map(fn ($m) => ['id' => $m->id, 'title' => $m->title, 'url' => $m->url, 'mime' => $m->mime]),
        ]);
    }

    private function card(Candidate $c): array
    {
        return [
            'id' => $c->id,
            'full_name' => $c->full_name,
            'party' => $c->party?->name ?? 'Independent',
            'party_id' => $c->party_id,
            'party_acronym' => $c->party?->acronym,
            'college' => $c->voter?->college,
            'program' => $c->voter?->program,
            'photo_url' => $c->photo_url,
            'platform' => $c->platform,
        ];
    }
}

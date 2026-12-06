<?php

namespace App\Http\Controllers\Voter;

use App\Domain\Candidacy\Services\CandidacyService;
use App\Domain\Shared\Enums\CandidateStatus;
use App\Domain\Shared\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Models\CandidacyDocument;
use App\Models\Candidate;
use App\Models\Election;
use App\Models\Party;
use App\Models\ScreeningCheck;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

/** File candidacy wizard (A.4) and candidate dashboard. Table 2.6 #9: 422 · 413 · 503 storage unavailable. */
class CandidacyController extends Controller
{
    public function __construct(private CandidacyService $service) {}

    public function show()
    {
        $voter = Auth::guard('voter')->user();
        $election = Election::current() ?? throw new DomainError('no_election', 'There is no election right now.', 404);
        $filing = $election->phases()->where('phase', 'filing')->first();
        $candidacy = Candidate::query()->where(['election_id' => $election->id, 'student_id' => $voter->student_id])
            ->where('status', '!=', CandidateStatus::Withdrawn->value)
            ->with(['position:id,title', 'party:id,name', 'documents', 'materials', 'checks'])->first();

        return Inertia::render('voter/Candidacy', [
            'electionName' => $election->name,
            'filing' => [
                'open' => $this->service->filingOpen($election),
                'starts_at' => $filing?->starts_at?->toIso8601String(),
                'ends_at' => $filing?->ends_at?->toIso8601String(),
            ],
            'voter' => $voter->only(['student_id', 'full_name', 'college', 'program', 'year_level']) + ['college_name' => $voter->collegeRecord()->value('name')],
            'positions' => $this->service->eligiblePositions($election, $voter)->map(fn ($p) => ['id' => $p->id, 'title' => $p->title, 'college' => $p->college, 'seats' => $p->seats])->values(),
            'parties' => Party::query()->where('status', 'active')->orderBy('name')->get(['id', 'name', 'acronym']),
            'documentTypes' => collect(config('ehalalan.required_documents'))->map(fn ($k) => ['key' => $k, 'label' => CandidacyDocument::TYPES[$k]])->values(),
            'maxKb' => (int) config('ehalalan.upload_max_kb'),
            'candidacy' => $candidacy ? [
                'id' => $candidacy->id,
                'position' => $candidacy->position->title,
                'party' => $candidacy->party?->name ?? 'Independent',
                'status' => $candidacy->status->value,
                'status_label' => $candidacy->status->label(),
                'submitted_at' => $candidacy->submitted_at?->toIso8601String(),
                'reviewed_at' => $candidacy->reviewed_at?->toIso8601String(),
                'remarks' => $candidacy->reviewer_remarks,
                'correction_deadline' => $candidacy->correction_deadline?->toIso8601String(),
                'platform' => $candidacy->platform,
                'photo_status' => $candidacy->photo_status,
                'documents' => $candidacy->documents->map(fn ($d) => ['type' => $d->doc_type, 'label' => CandidacyDocument::TYPES[$d->doc_type] ?? $d->doc_type, 'name' => $d->original_name, 'size' => $d->size]),
                'materials' => $candidacy->materials->map(fn ($m) => ['id' => $m->id, 'title' => $m->title, 'status' => $m->status]),
                'checks_passed' => $candidacy->checks->where('passed', true)->count(),
                'checks_total' => count(ScreeningCheck::RULES),
            ] : null,
        ]);
    }

    public function store(Request $request)
    {
        $max = (int) config('ehalalan.upload_max_kb');
        $rules = [
            'position_id' => ['required', 'uuid'],
            'party_id' => ['nullable', 'uuid'],
            'platform' => ['required', 'string', 'min:20', 'max:5000'],
        ];
        foreach (config('ehalalan.required_documents') as $doc) {
            $rules["documents.$doc"] = ['required', 'file', 'mimes:pdf,jpg,jpeg,png', "max:$max"];
        }
        $data = $request->validate($rules, ['documents.*.required' => 'This document is required.', 'documents.*.max' => 'Each file must be at most '.round($max / 1024).' MB.']);
        $voter = Auth::guard('voter')->user();
        $candidate = $this->service->file($voter, Election::current(), $data, $request->file('documents'));

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json(['id' => $candidate->id, 'status' => $candidate->status->value], 201);
        }

        return redirect('/candidacy')->with('success', 'Your application was submitted. ELECOM will review it.');
    }

    public function resubmit(Request $request, Candidate $candidate)
    {
        $this->own($candidate);
        $max = (int) config('ehalalan.upload_max_kb');
        $data = $request->validate([
            'documents' => ['array'],
            'documents.*' => ['file', 'mimes:pdf,jpg,jpeg,png', "max:$max"],
            'platform' => ['nullable', 'string', 'min:20', 'max:5000'],
        ]);
        $docs = array_intersect_key($request->file('documents', []), array_flip(config('ehalalan.required_documents')));
        $this->service->resubmit($candidate, $docs, $data['platform'] ?? null);

        return back()->with('success', 'Corrections sent. ELECOM will review your application again.');
    }

    public function photo(Request $request, Candidate $candidate)
    {
        $this->own($candidate);
        $request->validate(['photo' => ['required', 'image', 'mimes:jpg,jpeg,png', 'max:2048', 'dimensions:min_width=200,min_height=200']]);
        $this->service->uploadPhoto($candidate, $request->file('photo'));

        return back()->with('success', 'Photo uploaded. It will appear publicly after ELECOM approves it.');
    }

    public function material(Request $request, Candidate $candidate)
    {
        $this->own($candidate);
        $data = $request->validate(['title' => ['required', 'string', 'max:120'], 'file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:'.config('ehalalan.upload_max_kb')]]);
        $this->service->uploadMaterial($candidate, null, $data['title'], $request->file('file'));

        return back()->with('success', 'Material uploaded for ELECOM approval.');
    }

    public function withdraw(Candidate $candidate)
    {
        $this->own($candidate);
        $this->service->withdraw($candidate);

        return redirect('/candidacy')->with('success', 'Your application was withdrawn.');
    }

    public function receipt(Candidate $candidate)
    {
        $this->own($candidate);
        $candidate->load(['position', 'party', 'documents', 'election']);

        return Pdf::loadView('pdf.candidacy-receipt', ['c' => $candidate, 'types' => CandidacyDocument::TYPES])->download('candidacy-receipt.pdf');
    }

    private function own(Candidate $candidate): void
    {
        abort_unless($candidate->student_id === Auth::guard('voter')->id(), 403);
    }
}

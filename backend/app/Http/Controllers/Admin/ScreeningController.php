<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Candidacy\Services\ScreeningService;
use App\Http\Controllers\Controller;
use App\Models\CandidacyDocument;
use App\Models\Candidate;
use App\Models\ScreeningCheck;
use App\Support\Context;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;

/** Screening queue (A.6, FR-09..FR-11). Table 2.6 #10. */
class ScreeningController extends Controller
{
    public function __construct(private ScreeningService $screening) {}

    public function index(Request $request)
    {
        $election = Context::adminElectionOrFail();
        $status = $request->query('status');
        $search = trim((string) $request->query('q'));
        $required = count(config('ehalalan.required_documents'));

        $items = Candidate::query()->where('election_id', $election->id)
            ->whereNot('status', 'draft')
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($search, fn ($q) => $q->where(fn ($q) => $q->where('full_name', 'like', "%$search%")->orWhere('student_id', 'like', "%$search%")))
            ->with(['party:id,name,acronym', 'position:id,title,sort_order'])
            ->withCount(['documents', 'checks as checks_passed' => fn ($q) => $q->where('passed', true)])
            ->orderByRaw("CASE status WHEN 'pending' THEN 0 WHEN 'in_review' THEN 1 WHEN 'needs_correction' THEN 2 WHEN 'qualified' THEN 3 WHEN 'rejected' THEN 4 ELSE 5 END")
            ->orderBy('submitted_at')
            ->paginate(25)->withQueryString()
            ->through(fn (Candidate $c) => [
                'id' => $c->id,
                'full_name' => $c->full_name,
                'student_id' => $c->student_id,
                'party' => $c->party?->name ?? 'Independent',
                'position' => $c->position->title,
                'docs' => $c->documents_count.'/'.$required,
                'docs_complete' => $c->documents_count >= $required,
                'status' => $c->status->value,
                'status_label' => $c->status->label(),
                'correction_deadline' => $c->correction_deadline?->toIso8601String(),
                'checks_passed' => $c->checks_passed,
                'submitted_at' => $c->submitted_at?->toIso8601String(),
            ]);

        $selected = null;
        if ($id = $request->query('selected')) {
            $c = Candidate::query()->where('election_id', $election->id)->with(['documents', 'checks', 'party', 'position', 'voter', 'reviewer:id,full_name,title'])->findOrFail($id);
            $this->screening->open($c, $request->user());
            $checks = $c->checks->keyBy('rule_key');
            $selected = [
                'id' => $c->id,
                'full_name' => $c->full_name,
                'student_id' => $c->student_id,
                'college' => $c->voter?->college,
                'program' => $c->voter?->program,
                'year_level' => $c->voter?->year_level,
                'party' => $c->party?->name ?? 'Independent',
                'position' => $c->position->title,
                'platform' => $c->platform,
                'status' => $c->fresh()->status->value,
                'status_label' => $c->fresh()->status->label(),
                'remarks' => $c->reviewer_remarks,
                'correction_deadline' => $c->correction_deadline?->toIso8601String(),
                'reviewer' => $c->reviewer?->auditLabel(),
                'documents' => $c->documents->map(fn ($d) => [
                    'id' => $d->id, 'type' => $d->doc_type, 'label' => CandidacyDocument::TYPES[$d->doc_type] ?? $d->doc_type,
                    'name' => $d->original_name, 'mime' => $d->mime, 'size' => $d->size,
                    'url' => FileController::url('document', $d->id),
                ]),
                'checks' => collect(ScreeningCheck::RULES)->map(fn ($label, $key) => ['key' => $key, 'label' => $label, 'passed' => (bool) ($checks[$key]->passed ?? false)])->values(),
            ];
        }

        return Inertia::render('admin/candidacy/Screening', [
            'items' => $items,
            'selected' => $selected,
            'filters' => ['status' => $status, 'q' => $search],
            'counts' => Candidate::query()->where('election_id', $election->id)->selectRaw('status, COUNT(*) as n')->groupBy('status')->pluck('n', 'status'),
            'requiredDocs' => $required,
        ]);
    }

    public function check(Request $request, Candidate $candidate)
    {
        $data = $request->validate(['rule' => ['required', 'string'], 'passed' => ['required', 'boolean']]);
        $this->screening->setCheck($candidate, $data['rule'], $data['passed'], $request->user());

        return back();
    }

    public function qualify(Request $request, Candidate $candidate)
    {
        $this->screening->qualify($candidate, $request->user());

        return back()->with('success', "{$candidate->full_name} is qualified.");
    }

    public function deficiency(Request $request, Candidate $candidate)
    {
        $data = $request->validate(['remarks' => ['required', 'string', 'max:2000'], 'deadline' => ['required', 'date', 'after:now']]);
        $this->screening->deficiency($candidate, $data['remarks'], Carbon::parse($data['deadline']), $request->user());

        return back()->with('success', 'Deficiency notice sent.');
    }

    public function deny(Request $request, Candidate $candidate)
    {
        $data = $request->validate(['remarks' => ['required', 'string', 'max:2000']]);
        $this->screening->deny($candidate, $data['remarks'], $request->user());

        return back()->with('success', 'Application denied.');
    }

    /** Contract #10: one endpoint for API clients. */
    public function review(Request $request, Candidate $candidate)
    {
        $data = $request->validate([
            'decision' => ['required', 'in:qualify,deficiency,deny'],
            'remarks' => ['required_unless:decision,qualify', 'nullable', 'string', 'max:2000'],
            'deadline' => ['required_if:decision,deficiency', 'nullable', 'date', 'after:now'],
        ]);
        $c = match ($data['decision']) {
            'qualify' => $this->screening->qualify($candidate, $request->user()),
            'deficiency' => $this->screening->deficiency($candidate, $data['remarks'], Carbon::parse($data['deadline']), $request->user()),
            'deny' => $this->screening->deny($candidate, $data['remarks'], $request->user()),
        };

        return response()->json(['id' => $c->id, 'status' => $c->status->value]);
    }

    public function publishList(Request $request)
    {
        $a = $this->screening->publishOfficialList(Context::adminElectionOrFail(), $request->user());

        return redirect('/admin/announcements?selected='.$a->id)->with('success', 'Official list published.');
    }
}

<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Records\Services\IncidentService;
use App\Http\Controllers\Controller;
use App\Models\Candidate;
use App\Models\Incident;
use App\Models\Party;
use App\Support\Context;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Complaints, motions, offenses (A.21) and technical incidents (FR-39, FR-40). */
class CaseController extends Controller
{
    public function __construct(private IncidentService $service) {}

    public function index(Request $request)
    {
        return $this->render($request, ['complaint', 'recount_motion', 'minor_offense', 'grave_offense'], 'admin/records/Cases');
    }

    public function incidents(Request $request)
    {
        return $this->render($request, ['technical_incident', 'breach'], 'admin/records/Incidents');
    }

    private function render(Request $request, array $types, string $page)
    {
        $election = Context::adminElection();
        $items = Incident::query()->whereIn('type', $types)->when($election, fn ($q) => $q->where('election_id', $election->id))
            ->with(['steps', 'position:id,title'])->latest('filed_at')->paginate(25)->withQueryString()
            ->through(fn (Incident $i) => $this->row($i));
        $selected = $request->query('selected') ? Incident::query()->with(['steps.completer:id,full_name,title', 'sanctions', 'position:id,title'])->find($request->query('selected')) : null;

        return Inertia::render($page, [
            'items' => $items,
            'selected' => $selected ? $this->row($selected) + [
                'description' => $selected->description,
                'resolution' => $selected->resolution,
                'steps' => collect(Incident::DUE_PROCESS)->map(fn ($label, $key) => [
                    'key' => $key, 'label' => $label,
                    'done_at' => $selected->steps->firstWhere('step', $key)?->completed_at?->toIso8601String(),
                    'by' => $selected->steps->firstWhere('step', $key)?->completer?->auditLabel(),
                ])->values(),
                'offense_count' => $selected->isOffense() ? $this->service->minorOffenseCount($selected) : null,
                'sanctions' => $selected->sanctions,
                'component' => $selected->component, 'cause' => $selected->cause, 'recovery_steps' => $selected->recovery_steps,
                'occurred_at' => $selected->occurred_at?->toIso8601String(), 'resolved_at' => $selected->resolved_at?->toIso8601String(),
            ] : null,
            'types' => array_intersect_key(Incident::TYPES, array_flip($types)),
            'parties' => Party::query()->orderBy('name')->get(['id', 'name']),
            'candidates' => $election ? Candidate::query()->where('election_id', $election->id)->where('status', 'qualified')->orderBy('full_name')->get(['id', 'full_name']) : [],
            'positions' => $election?->positions()->get(['id', 'title']) ?? [],
            'recount' => session('recount'),
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'type' => ['required', 'in:'.implode(',', array_keys(Incident::TYPES))],
            'subject' => ['required', 'string', 'max:190'],
            'description' => ['nullable', 'string', 'max:5000'],
            'respondent_type' => ['nullable', 'in:candidate,party'],
            'respondent_id' => ['nullable', 'uuid', 'required_with:respondent_type'],
            'position_id' => ['nullable', 'uuid'],
            'component' => ['nullable', 'string', 'max:120'],
            'cause' => ['nullable', 'string', 'max:2000'],
            'recovery_steps' => ['nullable', 'string', 'max:5000'],
            'occurred_at' => ['nullable', 'date'],
        ]);
        $data['election_id'] = Context::adminElection()?->id;
        $i = $this->service->file($data, $request->user());
        $base = in_array($i->type, ['technical_incident', 'breach'], true) ? '/admin/records/incidents' : '/admin/records/cases';

        return redirect("$base?selected={$i->id}")->with('success', 'Logged.');
    }

    public function step(Request $request, Incident $incident)
    {
        $data = $request->validate(['step' => ['required', 'in:'.implode(',', array_keys(Incident::DUE_PROCESS))], 'note' => ['nullable', 'string', 'max:1000']]);
        $this->service->completeStep($incident, $data['step'], $request->user(), $data['note'] ?? null);

        return back()->with('success', 'Step recorded.');
    }

    public function decide(Request $request, Incident $incident)
    {
        $data = $request->validate(['outcome' => ['required', 'in:sanction,resolve,dismiss'], 'decision' => ['required', 'string', 'max:5000']]);
        $this->service->decide($incident, $data['outcome'], $data['decision'], $request->user());

        return back()->with('success', 'Decision recorded.');
    }

    public function recount(Request $request, Incident $incident)
    {
        $result = $this->service->recount($incident, $request->user());

        return back()->with('recount', $result)->with('success', $result['summary']);
    }

    private function row(Incident $i): array
    {
        return [
            'id' => $i->id,
            'type' => $i->type,
            'type_label' => Incident::TYPES[$i->type] ?? $i->type,
            'subject' => $i->subject,
            'status' => $i->status,
            'filed_at' => $i->filed_at->toIso8601String(),
            'within_deadline' => $i->within_deadline,
            'reported_by_type' => $i->reported_by_type,
            'respondent_type' => $i->respondent_type,
            'respondent' => match ($i->respondent_type) {
                'party' => Party::query()->find($i->respondent_id)?->name,
                'candidate' => Candidate::query()->find($i->respondent_id)?->full_name,
                default => null,
            },
            'position' => $i->position?->title,
            'steps_done' => $i->relationLoaded('steps') ? $i->steps->count() : 0,
            'is_offense' => $i->isOffense(),
        ];
    }
}

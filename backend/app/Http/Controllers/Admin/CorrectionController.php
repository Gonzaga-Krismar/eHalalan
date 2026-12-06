<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Registry\Services\CorrectionService;
use App\Http\Controllers\Controller;
use App\Models\Election;
use App\Models\VoterCorrection;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Voter list corrections (A.8, FR-16, FR-17). */
class CorrectionController extends Controller
{
    public function __construct(private CorrectionService $service) {}

    public function index(Request $request)
    {
        $user = $request->user();
        $status = $request->query('status');
        $items = VoterCorrection::query()->with(['voter:student_id,full_name,college', 'reviewer:id,full_name,title'])
            ->when($user->hasRole('college_rep'), fn ($q) => $q->whereHas('voter', fn ($q) => $q->where('college', $user->college)))
            ->when($status, fn ($q) => $q->where('status', $status))
            ->orderByRaw("CASE status WHEN 'needs_approval' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END")->latest()
            ->paginate(25)->withQueryString()
            ->through(fn (VoterCorrection $c) => [
                'id' => $c->id,
                'student_id' => $c->student_id,
                'full_name' => $c->voter?->full_name ?? ($c->changes['full_name'] ?? '—'),
                'change_type' => $c->change_type,
                'changes' => $c->changes,
                'source' => $c->source,
                'has_evidence' => (bool) $c->evidence_path,
                'evidence_url' => $c->evidence_path ? FileController::url('correction', $c->id) : null,
                'note' => $c->note,
                'status' => $c->status,
                'requires_chief_approval' => $c->requires_chief_approval,
                'reviewer' => $c->reviewer?->auditLabel(),
                'review_note' => $c->review_note,
                'created_at' => $c->created_at->toIso8601String(),
            ]);

        return Inertia::render('admin/registry/Corrections', [
            'items' => $items,
            'status' => $status,
            'frozenAt' => Election::current()?->isFrozen() ? Election::current()->voter_list_frozen_at->toIso8601String() : null,
            'canApproveFrozen' => $user->can('registry.corrections.frozen'),
        ]);
    }

    public function approve(Request $request, VoterCorrection $correction)
    {
        $data = $request->validate(['note' => ['nullable', 'string', 'max:500']]);
        $this->service->approve($correction, $request->user(), $data['note'] ?? null);

        return back()->with('success', 'Correction approved and applied.');
    }

    public function reject(Request $request, VoterCorrection $correction)
    {
        $data = $request->validate(['note' => ['required', 'string', 'max:500']]);
        $this->service->reject($correction, $request->user(), $data['note']);

        return back()->with('success', 'Correction rejected.');
    }
}

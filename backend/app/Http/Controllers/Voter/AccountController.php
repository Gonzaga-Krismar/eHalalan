<?php

namespace App\Http\Controllers\Voter;

use App\Domain\Records\Services\IncidentService;
use App\Domain\Registry\Services\CorrectionService;
use App\Http\Controllers\Controller;
use App\Models\College;
use App\Models\Election;
use App\Models\Incident;
use App\Models\VoterCorrection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

/** Student account: status, correction requests (FR-16, Right to Rectification), complaints (A.17). */
class AccountController extends Controller
{
    public function show(IncidentService $incidents)
    {
        $voter = Auth::guard('voter')->user();
        $election = Election::current();
        $candidacy = $election ? $voter->candidacies()->where('election_id', $election->id)->with('position:id,title')->first() : null;

        return Inertia::render('voter/Account', [
            'voter' => $voter->only(['student_id', 'full_name', 'college', 'program', 'year_level', 'enrollment_status']) + [
                'email' => $voter->maskedEmail(),
                'activation' => $voter->activationStatus(),
                'college_name' => $voter->collegeRecord()->value('name'),
            ],
            'hasVoted' => $election ? $voter->hasVoted($election) : false,
            'canVote' => $election ? $election->channelOpen('online') && ! $voter->hasVoted($election) : false,
            'recoveryMode' => (bool) $election?->recovery_mode,
            'corrections' => VoterCorrection::query()->where('student_id', $voter->student_id)->latest()->get(['id', 'change_type', 'changes', 'status', 'note', 'review_note', 'created_at']),
            'candidacy' => $candidacy ? ['id' => $candidacy->id, 'position' => $candidacy->position->title, 'status' => $candidacy->status->value, 'status_label' => $candidacy->status->label()] : null,
            'complaintWindow' => $election ? ['open' => $incidents->withinWindow($election), 'closes_at' => $election->complaintWindowEndsAt()?->toIso8601String()] : null,
            'positions' => $election?->positions()->get(['id', 'title']) ?? [],
            'myCases' => Incident::query()->where('reported_by_type', 'voter')->where('reported_by_id', $voter->student_id)->latest()->get(['id', 'type', 'subject', 'status', 'filed_at']),
            'colleges' => College::query()->orderBy('sort_order')->get(['code', 'name']),
            'frozen' => (bool) $election?->isFrozen(),
        ]);
    }

    public function requestCorrection(Request $request, CorrectionService $corrections)
    {
        $data = $request->validate([
            'full_name' => ['nullable', 'string', 'max:190'],
            'college' => ['nullable', 'exists:colleges,code'],
            'program' => ['nullable', 'string', 'max:190'],
            'year_level' => ['nullable', 'integer', 'between:1,6'],
            'note' => ['required', 'string', 'max:1000'],
            'evidence' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:'.config('ehalalan.upload_max_kb')],
        ]);
        $voter = Auth::guard('voter')->user();
        $path = $request->file('evidence') ? Storage::disk('local')->putFile('corrections', $request->file('evidence')) : null;
        $corrections->request($voter, $data, $data['note'], $path);

        return back()->with('success', 'Your correction request was sent to ELECOM.');
    }

    public function fileComplaint(Request $request, IncidentService $incidents)
    {
        $data = $request->validate([
            'type' => ['required', 'in:complaint,recount_motion'],
            'subject' => ['required', 'string', 'max:190'],
            'description' => ['required', 'string', 'max:5000'],
            'position_id' => ['nullable', 'uuid', 'exists:positions,id'],
        ]);
        $incidents->file($data, Auth::guard('voter')->user());

        return back()->with('success', 'Your '.($data['type'] === 'complaint' ? 'complaint' : 'recount motion').' was filed. ELECOM will contact you by email.');
    }
}

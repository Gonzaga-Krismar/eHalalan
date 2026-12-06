<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Voting\Services\OnsiteCodes;
use App\Http\Controllers\Controller;
use App\Models\LoginCode;
use App\Support\Context;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** On-site check-in (A.13, FR-22). Table 2.6 #6: 403 · 404 not eligible · 409 already voted. */
class PollingController extends Controller
{
    public function __construct(private OnsiteCodes $onsite) {}

    public function index(Request $request)
    {
        $user = $request->user();
        $election = Context::adminElectionOrFail();
        $student = null;
        if ($id = $request->query('student_id')) {
            try {
                $v = $this->onsite->lookup($user, $election, $id);
                $student = $v->only(['student_id', 'full_name', 'college', 'program', 'year_level']) + [
                    'eligible' => true,
                    'has_voted' => $v->hasVoted($election),
                    'activated' => $v->isActivated(),
                    'college_name' => $v->collegeRecord()->value('name'),
                ];
            } catch (DomainError $e) {
                $student = ['error' => $e->getMessage(), 'student_id' => strtoupper($id), 'status' => $e->status];
            }
        }

        $codes = LoginCode::query()->where('purpose', 'onsite_voting')->where('election_id', $election->id)
            ->where('issued_by', $user->id)->whereDate('created_at', today())->latest()->limit(50)->get();

        return Inertia::render('admin/voting/CheckIn', [
            'student' => $student,
            'query' => $request->query('student_id'),
            'open' => $election->channelOpen('onsite', $user->college),
            'recoveryMode' => $election->recovery_mode,
            'pollingPlace' => $user->collegeRecord?->polling_place ?? $user->polling_place ?? $user->college,
            'issued' => session('issued_code'),
            'codes' => $codes->map(fn (LoginCode $c) => ['id' => $c->id, 'time' => $c->created_at->toIso8601String(), 'student_id' => $c->owner_id, 'masked' => '••• '.$c->code_hint, 'status' => $c->displayStatus()]),
        ]);
    }

    public function issue(Request $request)
    {
        $data = $request->validate(['student_id' => ['required', 'string', 'max:20']]);
        $election = Context::adminElectionOrFail();
        [$record, $code] = $this->onsite->issue($request->user(), $election, $data['student_id']);

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json(['code' => $code, 'expires_at' => $record->expires_at->toIso8601String(), 'student_id' => $record->owner_id], 201);
        }

        // Shown once to the officer, never stored in plain text.
        return redirect('/admin/polling?student_id='.urlencode($record->owner_id))
            ->with('issued_code', ['code' => $code, 'student_id' => $record->owner_id, 'expires_at' => $record->expires_at->toIso8601String()]);
    }

    public function cancel(Request $request, LoginCode $code)
    {
        abort_unless($code->purpose === 'onsite_voting', 404);
        $this->onsite->cancel($request->user(), $code);

        return back()->with('success', 'Code cancelled.');
    }

    public function mismatch(Request $request)
    {
        $data = $request->validate(['student_id' => ['required', 'string', 'max:20'], 'details' => ['required', 'string', 'max:1000']]);
        $this->onsite->reportMismatch($request->user(), Context::adminElectionOrFail(), $data['student_id'], $data['details']);

        return back()->with('success', 'Mismatch reported to ELECOM.');
    }
}

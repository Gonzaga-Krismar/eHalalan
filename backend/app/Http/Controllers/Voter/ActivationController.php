<?php

namespace App\Http\Controllers\Voter;

use App\Domain\Registry\Services\ActivationService;
use App\Http\Controllers\Controller;
use App\Models\Voter;
use Illuminate\Http\Request;
use Inertia\Inertia;

/** Voter account activation (FR-15). Table 2.6 #1: 404 not on masterlist · 409 already activated · 429. */
class ActivationController extends Controller
{
    public function __construct(private ActivationService $activation) {}

    public function show(Request $request)
    {
        if ($request->boolean('restart')) {
            $request->session()->forget('activation_student_id');
        }
        $id = $request->session()->get('activation_student_id');
        $voter = $id ? Voter::query()->find($id) : null;

        return Inertia::render('voter/Activate', [
            'step' => $voter ? ($voter->email_verified_at || $voter->activated_at ? 'done' : 'code') : 'details',
            'studentId' => $voter?->student_id,
            'maskedEmail' => $voter?->maskedEmail(),
            'status' => $voter?->activationStatus(),
            'college' => $voter?->collegeRecord()->value('name'),
        ]);
    }

    public function request(Request $request)
    {
        $data = $request->validate([
            'student_id' => ['required', 'string', 'max:20'],
            'email' => ['required', 'email:rfc', 'max:190'],
            'consent' => ['accepted'],
        ]);
        $code = $this->activation->request($data['student_id'], $data['email'], true);
        $id = strtoupper(trim($data['student_id']));
        $request->session()->put('activation_student_id', $id);

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json(['status' => 'code_sent', 'message' => 'We sent a 6-digit code to your email.']);
        }

        return redirect('/activate')->with('success', 'We sent a 6-digit code to your email.')->with('dev_code', $code);
    }

    public function verify(Request $request)
    {
        $data = $request->validate(['code' => ['required', 'string', 'max:12']]);
        $id = $request->input('student_id', $request->session()->get('activation_student_id'));
        abort_unless($id, 419);
        $this->activation->verify($id, $data['code']);

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json(['status' => 'awaiting_approval', 'message' => 'Email verified. Show your CMU ID to your college representative.']);
        }

        return redirect('/activate')->with('success', 'Email verified.');
    }
}

<?php

namespace App\Http\Controllers\Voter;

use App\Domain\Registry\Services\ActivationService;
use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Domain\Shared\Services\CodeService;
use App\Http\Controllers\Controller;
use App\Models\Election;
use App\Models\Voter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

/**
 * Student sign-in with student ID + emailed one-time code (FR-20, A.9, A.10).
 * Table 2.6 #2: 403 not activated · 429 · 503 email unavailable. #3: 401 wrong/expired · 429.
 */
class LoginController extends Controller
{
    public function __construct(private CodeService $codes, private ActivationService $mailer) {}

    public function show(Request $request)
    {
        return Inertia::render('voter/SignIn', ['intent' => $request->query('intent') === 'account' ? 'account' : 'vote']);
    }

    public function sendCode(Request $request)
    {
        $data = $request->validate([
            'student_id' => ['required', 'string', 'max:20'],
            'intent' => ['nullable', 'in:vote,account'],
        ]);
        $intent = $data['intent'] ?? 'vote';
        $id = strtoupper(trim($data['student_id']));
        $voter = Voter::query()->find($id);

        if (! $voter || ! $voter->isEligible()) {
            Audit::log('Sign-in refused, not on approved voter list', 'auth', null, 'rejected', ['student_id' => $id]);
            throw new DomainError('not_eligible', 'This student ID is not on the approved voter list. If you think this is wrong, ask your college electoral representative or request a correction.', 403);
        }
        if (! $voter->isActivated()) {
            throw new DomainError('not_activated', $voter->email_verified_at
                ? 'Your account is waiting for approval. Show your CMU ID to your college electoral representative.'
                : 'Your voter account is not activated yet. Activate it first.', 403);
        }
        if ($intent === 'vote') {
            $election = Election::current();
            if (! $election || ! $election->channelOpen('online')) {
                throw new DomainError('voting_closed', 'Online voting is not open right now.', 403);
            }
            if ($voter->hasVoted($election)) {
                throw new DomainError('already_voted', 'You have already voted in this election.', 409);
            }
        }

        [, $code] = $this->codes->issue('voter', $voter->student_id, 'login');
        $this->mailer->send($voter, $code, 'login');
        Audit::log('Sign-in code sent', 'auth', null, 'success', [], $voter);

        $request->session()->put(['login_student_id' => $voter->student_id, 'login_intent' => $intent, 'login_code_sent_at' => time()]);

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json(['status' => 'code_sent', 'email' => $voter->maskedEmail()]);
        }

        return redirect('/vote/code')->with('dev_code', $code);
    }

    public function codeForm(Request $request)
    {
        $id = $request->session()->get('login_student_id');
        if (! $id) {
            return redirect('/vote');
        }
        $voter = Voter::query()->findOrFail($id);

        return Inertia::render('voter/EnterCode', [
            'maskedEmail' => $voter->maskedEmail(),
            'studentId' => $voter->student_id,
            'intent' => $request->session()->get('login_intent', 'vote'),
            'resendIn' => max(0, 45 - (time() - (int) $request->session()->get('login_code_sent_at', 0))),
        ]);
    }

    public function verify(Request $request)
    {
        $data = $request->validate(['code' => ['required', 'string', 'max:12'], 'student_id' => ['nullable', 'string', 'max:20']]);
        $id = strtoupper((string) ($data['student_id'] ?? $request->session()->get('login_student_id')));
        $voter = $id ? Voter::query()->find($id) : null;
        $result = $voter ? $this->codes->verify('voter', $voter->student_id, 'login', $data['code']) : 'invalid';

        if ($result !== 'ok') {
            Audit::log('Sign-in code rejected', 'auth', null, 'rejected', ['reason' => $result], $voter);
            throw new DomainError('invalid_code', match ($result) {
                'expired' => 'This code has expired. Ask for a new one.',
                'locked' => 'Too many wrong tries. Ask for a new code.',
                default => 'That code is not right. Check your email and try again.',
            }, 401);
        }

        $intent = $request->session()->get('login_intent', 'vote');
        Auth::guard('voter')->login($voter);
        $request->session()->regenerate();
        $request->session()->forget(['login_student_id', 'login_code_sent_at']);
        Audit::log('Student signed in', 'auth', null, 'success', [], $voter);

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json(['status' => 'signed_in', 'redirect' => $intent === 'vote' ? '/ballot' : '/me']);
        }

        return redirect($intent === 'vote' ? '/ballot' : '/me');
    }

    public function logout(Request $request)
    {
        Auth::guard('voter')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }
}

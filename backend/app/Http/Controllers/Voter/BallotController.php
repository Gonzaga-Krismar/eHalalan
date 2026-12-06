<?php

namespace App\Http\Controllers\Voter;

use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Voting\Services\BallotBuilder;
use App\Domain\Voting\Services\BallotSubmission;
use App\Http\Controllers\Controller;
use App\Models\Election;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Inertia\Inertia;

/** Remote ballot (A.11, A.12). Table 2.6 #7 and #8. */
class BallotController extends Controller
{
    public function show(BallotBuilder $builder)
    {
        $election = Election::current() ?? throw new DomainError('voting_closed', 'There is no election right now.', 403);
        $voter = Auth::guard('voter')->user();
        $builder->assertCanVote($election, $voter, 'online');

        return Inertia::render('voter/Ballot', [
            'mode' => 'online',
            'electionName' => $election->name,
            'endsAt' => $election->end_at->toIso8601String(),
            'college' => $voter->collegeRecord()->value('name') ?? $voter->college,
            'positions' => $builder->build($election, $voter),
            'idempotencyKey' => (string) Str::uuid(),
            'submitUrl' => '/ballot/submit',
        ]);
    }

    public function submit(Request $request, BallotSubmission $submission): JsonResponse
    {
        return self::handleSubmit($request, $submission, 'online');
    }

    /** Shared by remote and kiosk submission. Responds with JSON only; the receipt is shown from component state. */
    public static function handleSubmit(Request $request, BallotSubmission $submission, string $channel): JsonResponse
    {
        $data = $request->validate([
            'idempotency_key' => ['required', 'uuid'],
            'selections' => ['present', 'array'],
            'selections.*' => ['array'],
            'selections.*.*' => ['string', 'uuid'],
        ]);
        $election = Election::current() ?? throw new DomainError('voting_closed', 'There is no election right now.', 403);
        $voter = Auth::guard('voter')->user();

        if (! $voter) {
            // Lost response, session already ended: return the original receipt if this key was committed.
            if ($code = $submission->replayFor($election, $data['idempotency_key'])) {
                return response()->json(['receipt_code' => $code, 'message' => 'Your vote was recorded.', 'replayed' => true]);
            }
            throw new DomainError('unauthenticated', 'Your session ended. Sign in again to check whether your vote was recorded.', 401);
        }
        $kiosk = (bool) $request->session()->get('kiosk_voter');
        if ($channel === 'onsite' && ! $kiosk) {
            throw new DomainError('forbidden', 'Start your ballot at the kiosk with your on-site code.', 403);
        }
        if ($channel === 'online' && $kiosk) {
            throw new DomainError('forbidden', 'Kiosk sessions can only submit the on-site ballot.', 403);
        }
        if ($kiosk && KioskController::expired($request)) {
            Auth::guard('voter')->logout();
            $request->session()->invalidate();
            throw new DomainError('session_expired', 'This kiosk session timed out. Ask the polling officer for a new code.', 401);
        }

        $result = $submission->submit($voter, $election, $data['selections'], $data['idempotency_key'], $channel);

        // Voter session ends after submission. The receipt stays only in the page's memory.
        Auth::guard('voter')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json([
            'receipt_code' => $result['receipt_code'],
            'message' => 'Your vote was recorded.',
            'replayed' => $result['replayed'],
            'csrf' => csrf_token(),
        ], $result['replayed'] ? 200 : 201);
    }
}

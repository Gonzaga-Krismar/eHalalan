<?php

namespace App\Http\Controllers\Voter;

use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Voting\Services\BallotBuilder;
use App\Domain\Voting\Services\BallotSessions;
use App\Domain\Voting\Services\BallotSubmission;
use App\Http\Controllers\Controller;
use App\Models\Election;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Inertia\Inertia;

/** Remote ballot (A.11, A.12). Table 2.6 #7 and #8. */
class BallotController extends Controller
{
    public function show(Request $request, BallotBuilder $builder, BallotSessions $sessions)
    {
        $election = Election::current() ?? throw new DomainError('voting_closed', 'There is no election right now.', 403);
        $voter = Auth::guard('voter')->user();
        $openedAt = $sessions->openedAt($request, $election, 'online');
        $builder->assertCanVote($election, $voter, 'online', $openedAt);

        return Inertia::render('voter/Ballot', [
            'mode' => 'online',
            'electionId' => $election->id,
            'electionName' => $election->name,
            'endsAt' => $election->end_at->toIso8601String(),
            'college' => $voter->collegeRecord()->value('name') ?? $voter->college,
            'positions' => $builder->build($election, $voter),
            'idempotencyKey' => (string) Str::uuid(),
            'openUrl' => '/ballot/open',
            'submitUrl' => '/ballot/submit',
            'statusUrl' => '/ballot/status',
        ]);
    }

    public function open(Request $request, BallotBuilder $builder, BallotSessions $sessions): JsonResponse
    {
        return self::handleOpen($request, $builder, $sessions, 'online');
    }

    public static function handleOpen(Request $request, BallotBuilder $builder, BallotSessions $sessions, string $channel): JsonResponse
    {
        $election = Election::current() ?? throw new DomainError('voting_closed', 'There is no election right now.', 403);
        $voter = Auth::guard('voter')->user();
        if (! $voter) {
            throw new DomainError('unauthenticated', 'Please sign in with your student ID.', 401);
        }

        $kiosk = (bool) $request->session()->get('kiosk_voter');
        if ($channel === 'onsite' && ! $kiosk) {
            throw new DomainError('forbidden', 'Start your ballot at the kiosk with your on-site code.', 403);
        }
        if ($channel === 'online' && $kiosk) {
            throw new DomainError('forbidden', 'Kiosk sessions can only open the on-site ballot.', 403);
        }

        $openedAt = $sessions->openedAt($request, $election, $channel);
        $builder->assertCanVote($election, $voter, $channel, $openedAt);
        $sessions->markOpened($request, $election, $channel);

        return response()->json(['opened' => true]);
    }

    public function submissionStatus(Request $request, BallotSubmission $submission): JsonResponse
    {
        $data = Validator::make([
            'election_id' => $request->header('X-Election-Id'),
            'idempotency_key' => $request->header('X-Idempotency-Key'),
        ], [
            'election_id' => ['required', 'uuid'],
            'idempotency_key' => ['required', 'uuid'],
        ])->validate();

        $election = Election::find($data['election_id']);
        $receipt = $election ? $submission->replayFor($election, $data['idempotency_key']) : null;
        $body = $receipt
            ? ['status' => 'recorded', 'receipt_code' => $receipt]
            : ['status' => 'unknown'];

        return response()->json($body)->header('Cache-Control', 'no-store');
    }

    public function submit(Request $request, BallotSubmission $submission, BallotSessions $sessions): JsonResponse
    {
        return self::handleSubmit($request, $submission, $sessions, 'online');
    }

    /** Shared by remote and kiosk submission. Responds with JSON only; the receipt is shown from component state. */
    public static function handleSubmit(Request $request, BallotSubmission $submission, BallotSessions $sessions, string $channel): JsonResponse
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
        if ($kiosk && KioskController::expired($request, $sessions)) {
            Auth::guard('voter')->logout();
            $request->session()->invalidate();
            throw new DomainError('session_expired', 'This kiosk session timed out. Ask the polling officer for a new code.', 401);
        }

        $openedAt = $sessions->openedAt($request, $election, $channel);
        $result = $submission->submit($voter, $election, $data['selections'], $data['idempotency_key'], $channel, $openedAt);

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

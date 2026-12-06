<?php

namespace App\Http\Controllers\Voter;

use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Domain\Voting\Services\BallotBuilder;
use App\Domain\Voting\Services\BallotSessions;
use App\Domain\Voting\Services\BallotSubmission;
use App\Domain\Voting\Services\OnsiteCodes;
use App\Http\Controllers\Controller;
use App\Http\Middleware\EnsureKiosk;
use App\Models\Election;
use App\Models\KioskDevice;
use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Str;
use Inertia\Inertia;

/** On-site kiosk (A.14, A.15). The officer never sees the ballot; the device keeps no ballot data. */
class KioskController extends Controller
{
    public function pair(string $token)
    {
        $device = KioskDevice::query()->where('token_hash', hash('sha256', $token))->whereNull('revoked_at')->firstOrFail();
        $device->update(['paired_at' => now(), 'last_seen_at' => now()]);
        Audit::log("Paired kiosk device {$device->name}", 'voting', $device);

        return redirect('/onsite')->withCookie(Cookie::forever(EnsureKiosk::COOKIE, $token, null, null, app()->isProduction(), true, false, 'strict'));
    }

    public function start(Request $request)
    {
        $this->endVoterSession($request);
        /** @var KioskDevice $device */
        $device = $request->attributes->get('kiosk');
        $election = Election::current();

        return Inertia::render('onsite/Start', [
            'device' => ['name' => $device->name, 'college' => $device->college, 'college_name' => $device->collegeRecord()->value('name'), 'polling_place' => $device->collegeRecord()->value('polling_place')],
            'open' => (bool) $election?->channelOpen('onsite', $device->college),
            'recoveryMode' => (bool) $election?->recovery_mode,
            'electionName' => $election?->name,
        ]);
    }

    public function redeem(Request $request, OnsiteCodes $onsite)
    {
        $data = $request->validate(['student_id' => ['required', 'string', 'max:20'], 'code' => ['required', 'string', 'max:12']]);
        $election = Election::current() ?? throw new DomainError('voting_closed', 'There is no election right now.', 403);
        $voter = $onsite->redeem($request->attributes->get('kiosk'), $election, $data['student_id'], $data['code']);

        Auth::guard('voter')->login($voter);
        $request->session()->regenerate();
        $request->session()->put(['kiosk_voter' => true, 'kiosk_started_at' => now()->getTimestamp()]);

        return redirect('/onsite/ballot');
    }

    /** A redeemed kiosk session lasts a limited time, so a walk-away cannot hand the ballot to the next person. */
    public static function expired(Request $request, BallotSessions $sessions): bool
    {
        if (now()->getTimestamp() - (int) $request->session()->get('kiosk_started_at', 0) <= 60 * (int) Setting::get('kiosk_session_minutes', 10)) {
            return false;
        }

        $election = Election::current();
        if (! $election) {
            return true;
        }

        $openedAt = $sessions->openedAt($request, $election, 'onsite');

        $voter = Auth::guard('voter')->user();

        return ! $election->gracePeriodOpen('onsite', $openedAt, $voter?->college);
    }

    public function ballot(Request $request, BallotBuilder $builder, BallotSessions $sessions)
    {
        $voter = Auth::guard('voter')->user();
        if (! $voter || ! $request->session()->get('kiosk_voter')) {
            return redirect('/onsite');
        }
        if (self::expired($request, $sessions)) {
            $this->endVoterSession($request);

            return redirect('/onsite')->with('error', 'This kiosk session timed out. Ask the polling officer for a new code.');
        }
        $election = Election::current() ?? throw new DomainError('voting_closed', 'There is no election right now.', 403);
        $openedAt = $sessions->openedAt($request, $election, 'onsite');
        $builder->assertCanVote($election, $voter, 'onsite', $openedAt);
        $device = $request->attributes->get('kiosk');

        return Inertia::render('voter/Ballot', [
            'mode' => 'kiosk',
            'electionId' => $election->id,
            'electionName' => $election->name,
            'endsAt' => $election->channelClosesAt('onsite', $voter->college)->toIso8601String(),
            'college' => $voter->collegeRecord()->value('name') ?? $voter->college,
            'positions' => $builder->build($election, $voter),
            'idempotencyKey' => (string) Str::uuid(),
            'openUrl' => '/onsite/ballot/open',
            'submitUrl' => '/onsite/ballot/submit',
            'statusUrl' => '/ballot/status',
            'kiosk' => ['name' => $device->name, 'college_name' => $device->collegeRecord()->value('name'), 'reset_seconds' => (int) Setting::get('kiosk_reset_seconds', 9)],
        ]);
    }

    public function open(Request $request, BallotBuilder $builder, BallotSessions $sessions)
    {
        $voter = Auth::guard('voter')->user();
        if (! $voter || ! $request->session()->get('kiosk_voter')) {
            throw new DomainError('unauthenticated', 'Start your ballot at the kiosk with your on-site code.', 401);
        }
        if (self::expired($request, $sessions)) {
            $this->endVoterSession($request);
            throw new DomainError('session_expired', 'This kiosk session timed out. Ask the polling officer for a new code.', 401);
        }

        return BallotController::handleOpen($request, $builder, $sessions, 'onsite');
    }

    public function submit(Request $request, BallotSubmission $submission, BallotSessions $sessions)
    {
        return BallotController::handleSubmit($request, $submission, $sessions, 'onsite');
    }

    public function reset(Request $request)
    {
        $this->endVoterSession($request);

        return redirect('/onsite');
    }

    private function endVoterSession(Request $request): void
    {
        if (Auth::guard('voter')->check() || $request->session()->has('kiosk_voter')) {
            Auth::guard('voter')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }
    }
}

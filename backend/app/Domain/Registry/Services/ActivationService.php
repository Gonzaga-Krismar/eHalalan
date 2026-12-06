<?php

namespace App\Domain\Registry\Services;

use App\Domain\Shared\Exceptions\DomainError;
use App\Domain\Shared\Services\Audit;
use App\Domain\Shared\Services\CodeService;
use App\Models\Setting;
use App\Models\User;
use App\Models\Voter;
use App\Notifications\OneTimeCode;
use App\Notifications\PlainNotice;
use Illuminate\Support\Facades\Notification;
use Throwable;

/**
 * Voter account activation (FR-15): email verification, then in-person approval by the
 * college electoral representative after a CMU ID check (the ID is never photographed or stored).
 */
class ActivationService
{
    public function __construct(private CodeService $codes) {}

    /** Step 1: student ID + email + consent. Sends a 6-digit code. Returns the plain code (for dev display only). */
    public function request(string $studentId, string $email, bool $consent): string
    {
        $voter = Voter::query()->find(strtoupper(trim($studentId)));
        if (! $voter || ! $voter->isEligible()) {
            Audit::log('Activation refused, not on masterlist', 'registry', null, 'rejected', ['student_id' => $studentId]);
            throw new DomainError('not_on_masterlist', 'This student ID is not on the approved voter list. Check the ID or ask your college electoral representative.', 404);
        }
        if ($voter->isActivated()) {
            throw new DomainError('already_activated', 'This voter account is already activated. Sign in with your student ID instead.', 409);
        }
        $email = strtolower(trim($email));
        if (Voter::query()->where('email', $email)->whereKeyNot($voter->student_id)->exists()) {
            throw new DomainError('email_in_use', 'This email is already used by another student ID.', 409);
        }
        if (! $consent) {
            throw new DomainError('consent_required', 'Please read the privacy notice and give your consent to continue.', 422);
        }

        $voter->update(['email' => $email, 'email_verified_at' => null, 'consent_at' => now(), 'activation_rejected_at' => null]);
        [, $code] = $this->codes->issue('voter', $voter->student_id, 'activation');
        $this->send($voter, $code, 'activation');
        Audit::log('Activation code sent', 'registry', $voter, 'success', [], $voter);

        return $code;
    }

    /** Step 2: verify the emailed code. */
    public function verify(string $studentId, string $code): Voter
    {
        $voter = Voter::query()->findOrFail(strtoupper(trim($studentId)));
        $result = $this->codes->verify('voter', $voter->student_id, 'activation', $code);
        if ($result !== 'ok') {
            Audit::log('Activation code rejected', 'registry', $voter, 'rejected', ['reason' => $result], $voter);
            throw new DomainError('invalid_code', $result === 'invalid' ? 'That code is not right. Check the email and try again.' : 'That code has expired. Request a new one.', 401);
        }
        $voter->update(['email_verified_at' => now()]);
        Audit::log('Email verified, awaiting in-person approval', 'registry', $voter, 'success', [], $voter);

        return $voter;
    }

    public function approve(Voter $voter, User $rep): Voter
    {
        $this->assertScope($voter, $rep);
        if ($voter->isActivated()) {
            throw new DomainError('already_approved', 'This voter account is already approved.', 409);
        }
        if (! $voter->email_verified_at) {
            throw new DomainError('email_not_verified', 'The student has not verified an email yet.', 409);
        }
        $voter->update(['activated_at' => now(), 'approved_by' => $rep->id, 'activation_rejected_at' => null]);
        Audit::log("Approved voter activation {$voter->student_id} after CMU ID check", 'registry', $voter);
        $voter->notify(new PlainNotice('Your voter account is active', [
            'Your CMU ID was checked in person and your eHALALAN voter account is now active.',
            'On voting day, sign in with your student ID. We will email you a one-time code.',
        ], 'Open eHALALAN', url('/')));

        return $voter;
    }

    public function reject(Voter $voter, User $rep, string $reason): Voter
    {
        $this->assertScope($voter, $rep);
        if ($voter->isActivated()) {
            throw new DomainError('already_approved', 'This voter account is already approved.', 409);
        }
        $voter->update(['email_verified_at' => null, 'activation_rejected_at' => now()]);
        Audit::log("Rejected voter activation {$voter->student_id}: {$reason}", 'registry', $voter, 'rejected');

        return $voter;
    }

    public function assertScope(Voter $voter, User $rep): void
    {
        if ($rep->hasRole('college_rep') && $rep->college !== $voter->college) {
            Audit::log("Activation action refused, {$voter->student_id} is outside the representative's college", 'registry', $voter, 'rejected');
            throw new DomainError('wrong_college', 'This student belongs to another college. Only their own college representative can approve.', 403);
        }
    }

    /** Sends a code synchronously; a mail outage becomes a 503 (login pauses, never skips the code). */
    public function send(Voter|User $to, string $code, string $purpose): void
    {
        try {
            $minutes = (int) Setting::get('code_ttl_minutes', 10);
            Notification::sendNow($to, new OneTimeCode($code, $purpose, $minutes));
        } catch (Throwable $e) {
            report($e);
            Audit::log('Code email could not be sent', 'auth', null, 'failed', ['purpose' => $purpose]);
            throw new DomainError('email_unavailable', 'We cannot send email right now, so sign-in is paused. Please try again in a few minutes.', 503);
        }
    }
}

<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Sent synchronously so a mail outage is reported (503) instead of silently skipping sign-in. */
class OneTimeCode extends Notification
{
    public function __construct(public string $code, public string $purpose, public int $minutes) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        [$subject, $intro] = match ($this->purpose) {
            'activation' => ['Verify your email for eHALALAN', 'Use this code to verify your email and activate your voter account.'],
            'staff_2fa' => ['Your eHALALAN staff sign-in code', 'Use this code to finish signing in to the ELECOM console.'],
            default => ['Your eHALALAN sign-in code', 'Use this code to sign in and vote.'],
        };

        return (new MailMessage)
            ->subject($subject)
            ->greeting('Your code: '.$this->code)
            ->line($intro)
            ->line("It expires in {$this->minutes} minutes and works once.")
            ->line('If you did not ask for this code, ignore this email. ELECOM will never ask you for it.');
    }
}

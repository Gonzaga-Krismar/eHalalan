<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Queued, retried status emails (candidacy decisions, activation approved, deficiency notices). */
class PlainNotice extends Notification implements ShouldQueue
{
    use Queueable;

    public int $tries = 5;

    public array $backoff = [10, 60, 300];

    /** @param string[] $lines */
    public function __construct(public string $subject, public array $lines, public ?string $actionText = null, public ?string $actionUrl = null) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $m = (new MailMessage)->subject($this->subject)->greeting($this->subject);
        foreach ($this->lines as $line) {
            $m->line($line);
        }
        if ($this->actionText && $this->actionUrl) {
            $m->action($this->actionText, $this->actionUrl);
        }

        return $m->salutation('ELECOM · CMU Supreme Student Council');
    }
}

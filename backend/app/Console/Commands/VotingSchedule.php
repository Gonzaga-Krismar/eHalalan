<?php

namespace App\Console\Commands;

use App\Domain\Info\Services\AnnouncementService;
use App\Domain\Voting\Services\VotingControl;
use Illuminate\Console\Command;

class VotingSchedule extends Command
{
    protected $signature = 'ehalalan:tick';

    protected $description = 'Open and close voting on schedule and publish scheduled posts (runs every minute).';

    public function handle(VotingControl $control, AnnouncementService $announcements): int
    {
        $control->tick();
        $n = $announcements->publishDue();
        $this->info("Tick done. Published {$n} scheduled posts.");

        return self::SUCCESS;
    }
}

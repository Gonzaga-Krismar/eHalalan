<?php

namespace App\Console\Commands;

use App\Domain\Shared\Services\Audit;
use App\Models\Election;
use App\Models\HandoverItem;
use App\Models\LoginCode;
use App\Models\SubmissionToken;
use App\Models\Voter;
use App\Models\VoterCorrection;
use App\Models\VoterImport;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * RA 10173 retention: after the protest period, remove or pseudonymize voter personal data.
 * Anonymous ballots, tallies, canvass reports and certified results are kept.
 */
class PurgePersonalData extends Command
{
    protected $signature = 'ehalalan:purge-personal-data {election} {--force : Skip the protest-period check (never during a live election)}';

    protected $description = 'Delete or pseudonymize voter emails and masterlist records after the protest period.';

    public function handle(): int
    {
        $election = Election::query()->find($this->argument('election')) ?? Election::query()->where('name', $this->argument('election'))->first();
        if (! $election) {
            $this->error('Election not found.');

            return self::FAILURE;
        }
        $end = $election->complaintWindowEndsAt();
        if (! $this->option('force') && (! $end || $end->isFuture())) {
            $this->error('The protest period has not ended (results not certified, or complaints still open).');

            return self::FAILURE;
        }
        if (! $this->option('no-interaction') && ! $this->confirm("This permanently pseudonymizes all voter records. Continue for {$election->name}?")) {
            return self::FAILURE;
        }

        $count = 0;
        DB::transaction(function () use (&$count) {
            Voter::query()->where('student_id', 'not like', 'P-%')->orderBy('student_id')->chunkById(500, function ($voters) use (&$count) {
                foreach ($voters as $v) {
                    $pseudo = 'P-'.substr(hash_hmac('sha256', $v->student_id, (string) config('app.key')), 0, 16);
                    DB::table('voter_corrections')->where('student_id', $v->student_id)->update(['student_id' => $pseudo]);
                    DB::table('incidents')->where('reported_by_type', 'voter')->where('reported_by_id', $v->student_id)->update(['reported_by_id' => $pseudo]);
                    // Foreign keys cascade the new ID to participations and candidacies.
                    DB::table('voters')->where('student_id', $v->student_id)->update([
                        'student_id' => $pseudo,
                        'full_name' => 'Removed after protest period',
                        'program' => null,
                        'email' => null,
                        'email_verified_at' => null,
                        'consent_at' => null,
                        'remember_token' => null,
                    ]);
                    $count++;
                }
            }, 'student_id');
            LoginCode::query()->where('owner_type', 'voter')->delete();
            SubmissionToken::query()->delete();
            VoterCorrection::query()->update(['changes' => json_encode([]), 'note' => null]);
        });

        foreach (VoterImport::query()->get() as $import) {
            $import->stored_path && Storage::disk('local')->delete($import->stored_path);
            $import->error_report_path && Storage::disk('local')->delete($import->error_report_path);
            $import->update(['stored_path' => null, 'error_report_path' => null]);
        }
        Storage::disk('local')->deleteDirectory('corrections');

        HandoverItem::query()->where('election_id', $election->id)->where('item', 'like', 'Voter list deleted%')->update(['done_at' => now()]);
        Audit::log("Purged personal data after the protest period: {$count} voter records pseudonymized", 'system', $election);
        $this->info("Pseudonymized {$count} voter records. Ballots, tallies and certified results were kept.");

        return self::SUCCESS;
    }
}

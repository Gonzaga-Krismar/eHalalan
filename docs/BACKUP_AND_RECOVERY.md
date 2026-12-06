# Backup and recovery

Targets (NFR-20): recovery point ≤ 15 minutes and recovery time ≤ 2 hours on election day; ≤ 8 hours on other days.

## Schedule (`routes/console.php`)

| When | What |
|---|---|
| Daily 01:30 | `backup:run --only-db` |
| Every 15 minutes while an election is open or suspended | `backup:run --only-db` |
| Milestones | Queued automatically after closing voting and after certification |
| Daily 02:00 | `backup:clean` (retention from `config/backup.php`) |

Backups are ZIP files on the `local` disk under `storage/app/private/ehalalan-backups`. Download them in **System › Backups**. Keep a copy off the server (copy the ZIP to another location after each election milestone). `mysqldump` comes from `DB_DUMP_BINARY_PATH` (XAMPP: `C:/xampp/mysql/bin`).

Uploaded files (candidacy documents, materials) live in `storage/app`. Copy that folder too, or add it to `backup.source.files.include`.

## Restore drill (TC-19)

Do this on staging before every election, and record the times in Records › Technical incidents.

1. Turn on **read-only mode** (System › Settings) on the system you are restoring.
2. Unzip the backup and import the SQL dump:
   ```bash
   mysql -u root cmu_ehalalan < db-dumps/mysql-cmu_ehalalan.sql
   ```
3. Run `php artisan migrate --force` (in case the backup is from an older release).
4. Reconcile: as Canvassing Head, open **Tally › Canvass report** and generate it, or in tinker:
   ```php
   app(App\Domain\Tally\Services\TallyService::class)->counts(App\Models\Election::current());
   ```
   Receipts, ballots and participations must be equal. If not, do not reopen voting; log an incident.
5. Note the recovery point (time of the last backup) and the recovery time (from step 1 to here).
6. Turn off read-only mode.

## Failure handling (Table 2.3)

| Failure | What the system does | What you do |
|---|---|---|
| Database down during a vote | Transaction rolls back; student sees "nothing was saved, try again" (503). No receipt. | Restore service; students retry; never two ballots. |
| Email provider down | Sign-in code requests return 503; sign-in pauses (no bypass). | Switch provider in `.env`, or send voters to on-site voting. |
| Campus internet down | Kiosk shows Disconnected and blocks submit. | Pause on-site voting with a reason; resume when back. Online voting continues off-campus. |
| File storage down | Candidacy upload returns 503; voting unaffected. | Fix storage; applicants resubmit. |
| Lost response after Submit | Retry with the same key returns the same receipt. | Nothing. |
| Mismatch at canvass | Results held, incident opened automatically. | Investigate, restore if needed, regenerate. |

# CMU eHalalan

Election management and voting system of the ELECOM, CMU Supreme Student Council. Laravel 12 + Inertia 2 + Vue 3 + Tailwind 4, MySQL/MariaDB.

- One student, one counted ballot (database constraint + one transaction).
- Ballots are anonymous: nothing links a ballot to a student, not even for administrators.
- A receipt is shown only after the vote is committed.
- If a submit response is lost, the voter can safely retry with the same idempotency key or check for a committed receipt; neither path exposes ballot choices.
- Ballots opened before their channel closes may be submitted during the election's configured grace period.
- Voting opens only after all seven readiness checks pass: qualified candidates for every position, frozen voter list, polling officers assigned, two active result certifiers, locked ballot, passing test ballot, and passing email-service check. The test ballot uses the real submission path inside a transaction that rolls back all temporary voting records.
- On-site voting can be paused, resumed, extended, or closed independently at each polling place. A local pause does not stop another college or remote voting; a local early close preserves the configured grace period for already-open ballots.
- The live tally is off by default. Enabling it requires two distinct `tally.publish` staff accounts; public snapshots use shuffled labels and refresh every 30 minutes. Recovery mode suspends ballot and on-site voting until one controller confirms reconciliation and a second controller approves reopening.
- **Demo limitation:** recovery mode is started manually after a simulated restore. The checkbox records operator confirmation; it does not verify a backup restore or reconciliation evidence, and these actions do not yet require a fresh emailed reconfirmation code. Integrate and verify those controls before production use.
- Every important action goes to an append-only audit log.

## Set up on Windows with XAMPP

You need: XAMPP (start **MySQL** only), PHP 8.2+ on PATH (XAMPP's is fine), Composer 2, Node.js 20+ and Git.

1. Create the databases (phpMyAdmin or the MySQL CLI):
   ```sql
   CREATE DATABASE cmu_ehalalan CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE cmu_ehalalan_testing CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
2. Install and configure:
   ```bash
   cd backend
   composer install
   npm install
   copy .env.example .env        # then check DB_* (root, empty password) and DB_DUMP_BINARY_PATH
   php artisan key:generate
   php artisan storage:link
   ```
   For local demos, set `EHALALAN_DEV_SHOW_CODES=true` in `.env`. Emailed codes then also appear on screen, and every email is written to `storage/logs/laravel.log` (`MAIL_MAILER=log`). Never enable this in production.
3. Create the demo data and build:
   ```bash
   php artisan migrate:fresh --seed
   npm run build
   ```
4. Run it (server, queue worker, log viewer and Vite together):
   ```bash
   composer run dev
   ```
   Open http://127.0.0.1:8000. The scheduler (opens and closes voting on time, runs backups) needs `php artisan schedule:work` in another terminal.

## Demo accounts (development only)

Every staff account uses the password **`Ehalalan#2027`**, then a 6-digit code (shown on screen when `EHALALAN_DEV_SHOW_CODES=true`).

| Role | Email |
|---|---|
| System administrator | admin@ehalalan.test |
| Chief Commissioner | chief@ehalalan.test |
| Canvassing Head | canvass@ehalalan.test |
| ELECOM officer | elecom@ehalalan.test |
| College representative (CISC) | rep.cisc@ehalalan.test |
| Polling place officer (CISC) | polling.cisc@ehalalan.test |
| Party representative (Lakas Estudyante) | party@ehalalan.test |

Students sign in at `/vote` with a student ID. About 60% of the 1,982 seeded students are activated, for example `2023-00116`. Find more with `php artisan tinker`:
`App\Models\Voter::whereNotNull('activated_at')->value('student_id')`.
Polling officers are seeded for every college with the shared development password; use `polling.<college-code>@ehalalan.test` (for example, `polling.ca@ehalalan.test`) for the corresponding polling place.

## Demo commands

| Command | What it does |
|---|---|
| `php artisan ehalalan:demo-stage voting` | Moves the **mock** election's calendar so voting is open now. Also `filing`, `campaign`, `closed`, `april` (back to the A.3 dates). |
| `php artisan ehalalan:simulate-votes 500` | Casts 500 random valid ballots through the real ballot service (mock elections only). |
| `php artisan db:seed --class=LoadTestVotersSeeder` | Adds synthetic voters up to 15,000. |
| `php artisan ehalalan:tick` | What the scheduler runs every minute: open/close voting, publish scheduled posts. |
| `php artisan ehalalan:purge-personal-data {election}` | After the protest period: pseudonymizes voter records, keeps ballots and results. |
| `php artisan backup:run --only-db` | Backs up the database (needs `DB_DUMP_BINARY_PATH`). |

A full demo: `demo-stage voting` → vote as a student and on a kiosk → `simulate-votes 400` → Chief Commissioner closes voting in Voting control → Canvassing Head generates the canvass and sends it for proclamation → Chief Commissioner certifies → `/results` → file a complaint as a student.

## Kiosks

A system administrator registers a device in **Voting › Kiosk devices** and opens the one-time pairing link on that device. Only paired devices can open `/onsite`. Assign active officers in **Voting › Polling places**; an officer can serve only their assigned college. At first check-in, the officer sets a six-digit screen PIN after the normal staff password and emailed-code sign-in. The PIN is stored as a password hash, five failed attempts require a full sign-in, and **Lock screen** protects the officer page when handing off the desk.

## Tests and checks

```bash
php artisan test          # uses the cmu_ehalalan_testing database
npm run build
npx vue-tsc --noEmit
./vendor/bin/pint
```

The concurrency test (TC-08) starts real parallel PHP processes against the test database.

## Where things are

| Path | Contents |
|---|---|
| `app/Domain/{Info,Candidacy,Registry,Voting,Tally,Records,Shared}` | Business rules (services, enums) |
| `app/Http/Controllers/{Public,Voter,Staff,Admin}` | Thin controllers |
| `resources/js/pages/{public,voter,onsite,admin}` | Inertia pages |
| `resources/js/components/ehalalan` | Shared UI (pills, dialogs, OTP input, …) |
| `resources/js/layouts` | PublicLayout, VoterMobileLayout, KioskLayout, AdminLayout |
| `../docs` | Build spec, wireframes, requirement checklist, decisions, manuals |

See `../docs/ADMIN_MANUAL.md`, `../docs/VOTER_GUIDE.md`, `../docs/DEPLOYMENT.md` and `../docs/BACKUP_AND_RECOVERY.md`.

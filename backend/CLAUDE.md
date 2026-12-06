# CMU eHalalan — working rules

Laravel 12 (PHP 8.2, XAMPP MariaDB) + Inertia 2 + Vue 3 + Tailwind 4. Spec: `../docs/BUILD_SPEC.md`. Wireframes: `../docs/wireframes/A01…A22`. Decisions: `../docs/DECISIONS.md`. Requirement → test map: `../docs/FR_CHECKLIST.md`. Laravel Boost guidelines: `AGENTS.md`.

## Never weaken
1. Ballot secrecy: `ballots`/`ballot_selections` get no voter, participation, device, IP, exact time or channel column, and no table may reference them. `tests/Feature/Voting/BallotSecrecyTest.php` enforces this. Ballot IDs are v4 (`HasVersion4Uuids`).
2. One vote: UNIQUE(election_id, student_id) on `voter_participations`; participation, receipt, token and ballot are written in ONE transaction in `App\Domain\Voting\Services\BallotSubmission`.
3. No false confirmations: a receipt is returned only after commit; DB errors become 503 with nothing saved.
4. Audit: `App\Domain\Shared\Services\Audit::log()` for every important action. `audit_logs` is append-only (model + MySQL triggers). Never put ballot choices in metadata.

## Conventions
- Business rules in `app/Domain/<Module>/Services`; controllers stay thin. Refusals throw `DomainError(errorKey, message, status)`; `bootstrap/app.php` renders JSON for API calls (contract status codes, Table 2.6) and flash errors for Inertia.
- Authorization: `permission:` route middleware (spatie) + scope checks inside services (college reps, polling officers). Roles and permissions are defined in `App\Domain\Shared\Enums\StaffRole`; re-run `RolesSeeder` after changing them.
- Two guards: `web` (staff, password + emailed code, `staff` middleware) and `voter` (student ID + emailed code, `voter` middleware).
- Public caches use `Context::cacheKey()`; bust with `Cache::increment('public_cache_version')`.
- Pages: `resources/js/pages/{public,voter,onsite,admin}`; shared UI in `resources/js/components/ehalalan`; tokens in `resources/css/app.css` (`btn-*` are `@utility`). Use `formErr(form)` for the non-field `form` error. Plain URLs, no Ziggy.
- Tests: Pest against the MySQL `cmu_ehalalan_testing` DB. Helpers in `tests/Pest.php` (`staff()`, `actingAsStaff()`, `voter()`, `openElection()`, `validSelections()`). JSON test requests need `withCredentials()` to send cookies.
- Before committing: `php artisan test`, `npm run build`, `npx vue-tsc --noEmit`, `./vendor/bin/pint`.
- Never run table truncation helpers without scoping to the current schema: this MySQL server hosts other databases.

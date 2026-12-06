# Decisions

Choices made while building CMU eHalalan, and why. When a requirement was ambiguous, the safer option was taken.

## Environment

| # | Decision | Why |
|---|---|---|
| D-01 | **Laravel 12** on PHP 8.2.12 (XAMPP), not Laravel 13. | Laravel 13 needs PHP 8.3+. The owner asked to keep the installed versions. BUILD_SPEC §2 allows Laravel 12 in this case. Upgrade path: install PHP 8.3+, then `composer require laravel/framework:^13`. |
| D-02 | **MariaDB 10.4** (XAMPP) with `DB_CONNECTION=mysql`. | Shipped with XAMPP. Migrations avoid engine-specific types; the only MySQL-specific SQL is the audit-log trigger, guarded by driver. |
| D-03 | App lives in `backend/`; the React prototype stays in `frontend/` as a visual reference only. | The folder already held the prototype. One git repository at the root. |
| D-04 | The Vue starter kit tag that installs on PHP 8.2 (v1.0.x) used Tailwind 3 and radix-vue. Moved it to **Tailwind 4** (`@tailwindcss/vite`, `@theme` tokens) and wrote eHalalan components on native `<dialog>` instead of the starter's UI kit. | BUILD_SPEC asks for Tailwind 4 tokens. Native `<dialog>` gives focus trapping and Esc handling with no extra dependency. |
| D-05 | **Ziggy removed**; pages use plain URLs. | Ziggy would publish every admin route name to the public page source. |
| D-06 | Wireframes A.1–A.22 extracted from Appendix A of the proposal PDF into `docs/wireframes/`. | The separate image files were not available; the PDF contains the same 22 figures. |

## Ballot secrecy and integrity

| # | Decision | Why |
|---|---|---|
| D-10 | `ballots` has **no `channel` column** (BUILD_SPEC lists one). | Channel + college + hour narrows who cast a ballot. Channel counts come from `voter_participations`, so nothing is lost. |
| D-11 | Ballot and selection IDs are **random v4 UUIDs** (Laravel 12's default `HasUuids` is time-ordered v7). | A time-ordered ID would leak submission order and could be matched with `voted_at`. |
| D-12 | `ballots.submitted_at` is rounded down to the **day** (the spec says hour); no `created_at`/`updated_at`. | Code review found that college + hour can single out a lone voter (for example the only CVM student voting between 2 and 3 AM). Day rounding removes that. A college's ballot style is still visible from its college positions, so a college with a single voter cannot be anonymous: report per-college results only above a minimum size. |
| D-13 | Idempotency key hash = SHA-256(election + key). A retry after the session ended can fetch its own receipt with the same key (without a session, only within 5 minutes of the commit) but never creates a ballot. A unique-key collision that is not the voter's own participation returns 503 (nothing saved), never "already voted". | TC-14: a lost response must not lead to a second ballot or to a confused voter. |
| D-14 | Ballot submission takes **shared** locks on the election and voter rows; closing voting takes an exclusive lock. | Many ballots can commit in parallel, but voting cannot close in the middle of one. The UNIQUE(election_id, student_id) index is the final guard (TC-08 runs real parallel processes). |
| D-15 | Audit entry "Ballot recorded RECEIPT" links the student to their receipt code. | The receipt is already linked to the student through `voter_participations`; it reveals no choice. |
| D-16 | On-site codes store the last 3 digits (`code_hint`) for the "••• 116" column. | A.13 needs it. Codes still need all 6 digits, expire in 5 minutes and lock after 5 wrong tries. |

## Access and process

| # | Decision | Why |
|---|---|---|
| D-20 | Roles: system_admin, chief_commissioner, canvassing_head, elecom_officer, college_rep, polling_officer, party_rep. The system administrator holds **no electoral permissions** (cannot screen, control voting, canvass or certify). | Separation of duties. |
| D-21 | Authorization uses spatie permissions on every route plus scope checks in the services (college reps, polling officers). Hiding a button is never the boundary. Policies were not added as separate classes because each check needs domain context the services already hold. | Spec intent (server-side checks everywhere) with less duplicated code. |
| D-22 | Party representatives are **staff accounts** linked to a party. | They manage a party, not a ballot. Keeps the voter guard minimal. |
| D-23 | Four-eyes on certification: the preparer of a canvass report cannot certify it (also refused while voting is open and when already certified). Paper tallies: the encoder cannot verify. | Spec. |
| D-24 | Certification publishes results immediately and starts the 24-hour complaint window. | A.17 shows "Announced" and a 24-hour countdown from that moment. |
| D-25 | Correction approval applies the change at once (status **Applied**). After the freeze every correction needs the Chief Commissioner. | A.8 statuses; the freeze rule. |
| D-26 | A 3rd minor offense or any grave offense sanction sets `disqualified`. A disqualified **candidate** respondent is moved to Rejected. A party respondent is flagged; ELECOM decides about its candidates. | Disqualifying a whole slate automatically is too drastic without a written rule. |
| D-27 | The calendar Code check runs in the browser (instant feedback) and again on the server (authoritative). Failing checks block Save unless the Chief Commissioner gives an override reason. | A.3. |
| D-28 | Sign-in codes are sent **synchronously**; a mail failure returns 503 and sign-in pauses. Other notices are queued and retried. | Contract #2: "503 email unavailable means login pauses, never skips auth". |
| D-29 | Announcement HTML is sanitized on save (allow-list of basic tags, http(s) links only). | Bodies are public; a compromised officer account must not be able to inject scripts. |
| D-30 | Purging personal data pseudonymizes student IDs (cascading to participations and candidacies) and blanks names, emails and programs. Existing audit entries keep student IDs because the log is append-only. | RA 10173 minimization vs. FR-38 immutability. Restrict audit export after the protest period. |
| D-31 | During a demo, `php artisan ehalalan:demo-stage {filing|campaign|voting|closed|april}` moves the **mock** election's calendar so the chosen stage is "now". It refuses non-mock elections. | The seeded HALALAN 2027 uses the A.3 April dates; demos happen in other months. |
| D-32 | The masterlist EMAIL column (A.7) is not imported. | Students register their own email at activation (FR-15), which also proves they control it. |
| D-33 | The ballot screen has no bottom navigation (A.11 shows it). | Leaving mid-ballot loses the in-memory choices; a focused screen is safer. A "leave page?" prompt also guards reloads. |
| D-34 | Kiosk sessions are confined: they work only on `/onsite` routes, only for students of the kiosk's polling place, only with a code issued for the current election, and expire after `kiosk_session_minutes` (default 10). Every code failure shows the same message. | Code review: a walk-away must not leave a ballot open for the next person, and the kiosk must not reveal which student IDs exist. |
| D-35 | Certification and canvass generation lock the election (and report) rows and re-check status, latest version and reconciliation inside the transaction. | Code review: a parallel regenerate or a second certify could otherwise certify an outdated report. |
| D-36 | Turnout base = students eligible now plus anyone who voted and was later removed. | Keeps turnout at or below 100% after late corrections. |

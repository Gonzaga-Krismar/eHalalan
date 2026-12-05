# CMU eHalalan — Build Specification

> Part B of the build prompt. Local-development adjustments actually applied are in `DECISIONS.md` (Laravel 12 on PHP 8.2, MariaDB 10.4, app in `backend/`).

## 1. Role and mission

You are a senior full-stack Laravel and Vue engineer and a product designer. Build CMU eHalalan, the Election Management and Voting System of the Political and Electoral Committee (ELECOM) of the Supreme Student Council of Central Mindanao University. It is used for university-wide and college-level student elections with about 15,000 eligible voters at 70% turnout (~10,500 ballots).

The full requirements are in `docs/CMU_ELECTORAL_MANAGEMENT_AND_VOTING_SYSTEM.pdf`. The approved UI design is in `docs/wireframes/`. Every functional requirement FR-01 to FR-43 and every screen A.1 to A.22 must be implemented. When this spec and the PDF disagree, this spec wins, because it applies the local-development changes listed in §2.

Non-negotiables, in priority order:

1. Ballot secrecy. No role, including the system administrator, can ever see how a student voted.
2. One student, one counted ballot per election, enforced by the database and not only by application code.
3. No false confirmations. A receipt is shown only after the transaction commits.
4. Append-only audit trail of every important action.
5. A professional, accessible, mobile-first UI that follows the wireframes.

## 2. Tech stack (local development)

| Layer | Choice | Note vs. the PDF |
|---|---|---|
| Backend | Laravel 13 (PHP 8.3+). Use Laravel 12 only if PHP 8.3 is unavailable. | Same |
| Frontend | Vue 3 + Inertia.js 2 + Tailwind CSS 4 + TypeScript, from the official Laravel Vue starter kit | Same |
| UI primitives | The starter kit's shadcn-vue components (Reka UI), restyled with eHalalan tokens. Icons: lucide-vue-next. | Added |
| Database | MySQL via XAMPP (`DB_CONNECTION=mysql`, db `cmu_ehalalan`). If XAMPP ships MariaDB, `mysql` still works. | PDF says PostgreSQL/Supabase. Write portable migrations (no Postgres-only types) so the app can move to PostgreSQL later. |
| File storage | Laravel filesystem: `public` disk for approved photos and logos, a private `local` disk for candidacy documents, served through temporary signed URLs (≤ 10 min) | Replaces Supabase Storage. Keep it behind the filesystem abstraction so an S3-compatible disk can be swapped in through `.env`. |
| Email | Dev: `MAIL_MAILER=log`, or Mailpit if installed. Prod: Laravel's built-in `resend` mailer. | Replaces direct Resend in dev |
| Queue / cache / session | `database` drivers | Added |
| Roles and permissions | spatie/laravel-permission plus Laravel Policies and Gates | Added |
| PDF reports | barryvdh/laravel-dompdf | Added (FR-34, canvass PDF) |
| CSV import | league/csv with chunked inserts | Added |
| Backups | spatie/laravel-backup (mysqldump from XAMPP's `mysql/bin`) | Replaces Supabase backups |
| PWA | vite-plugin-pwa | Same |
| Tests | Pest (feature + unit), Playwright for visual checks | Added |
| Code style | Laravel Pint (PSR-12), ESLint + Prettier | Same |
| Typed routes | Laravel Wayfinder if the starter kit includes it, otherwise Ziggy | Added |

Use UUID primary keys (`HasUuids`) for all tables except `voters`, whose primary key is `student_id`. Every schema change goes through a migration. Never commit `.env`; keep `.env.example` complete with empty secrets.

## 3. Roles (RBAC)

| Role | Key permissions |
|---|---|
| Guest / public | Read published announcements, calendar, approved candidates, parties, certified results (FR-04, NFR-25) |
| Student / voter | Activate account, log in with student ID + emailed OTP, vote once, view receipt, request a voter-record correction, file a complaint |
| Candidate (a student with a candidacy) | Everything a student has, plus file candidacy, upload documents/photo/campaign materials, track status and remarks |
| Party representative | Manage party profile and logo, view party members' application statuses |
| Polling place officer | Scoped to one college/polling place. Look up voters, issue single-use on-site codes, cancel codes, report mismatches |
| College electoral representative (Collegiate Commissioner) | Scoped to one college. Approve voter activations after the in-person CMU ID check, review corrections for their college, monitor their college's turnout |
| ELECOM officer | Info, candidacy screening, voting control, tally, complaints. Sub-titles: Chief Commissioner (final approvals, post-freeze corrections, certification) and Canvassing Head (canvass report) |
| System administrator | Users and roles, masterlist import, settings, backups, maintenance mode. Cannot view individual ballots (none of the roles can) |

Staff log in with password + emailed 6-digit code (second factor). Check every operation on the server with Policies/Gates. Hiding a button is never the security boundary.

## 4. Data model (from the ERD/Data Dictionary, Table 2.5, extended)

Implement these tables with migrations, models, factories, and relationships:

- **elections**: id, name, scope (university|college), college (nullable), start_at, end_at, status (draft|open|paused|closed|certified|archived), online_enabled, onsite_enabled, electronic_ballot_enabled (if false the system runs in paper/ZipGrade support mode, see §6.5), is_mock, voter_list_frozen_at, certified_at, certified_by, timestamps.
- **election_phases**: election_id, phase key (election_period, filing, screening, campaign, voter_list_freeze, miting_de_avance, voting, proclamation, complaints), starts_at, ends_at, rule reference (e.g. Art. IV §2C). Drives the calendar screen and the "Code check".
- **colleges**: code, name (seed the CMU colleges as editable records, not hard-coded).
- **positions**: election_id, title, seats, college (nullable = university-wide), sort_order, max_votes (defaults to seats).
- **parties**: name (unique), acronym, logo_path, platform, status.
- **candidates**: election_id, position_id, party_id (nullable = Independent), student_id (FK voters), full_name, photo_path, plan_of_action/platform, status (draft|pending|in_review|needs_correction|qualified|rejected|withdrawn), correction_deadline, reviewer_remarks, reviewed_by, reviewed_at.
- **candidacy_documents**: candidate_id, doc_type, file_path (private disk), original_name, mime, size, status.
- **screening_checks**: candidate_id, rule_key, passed, checked_by, checked_at. Seed the 7 rules of Art. IV §3: GWA meets the 2.00 rule with no INC or failing grade; regular load or within 3 units; not on probation; 1 year at CMU; 1 year of leadership; no OJT in any semester; Good Moral certificate.
- **campaign_materials**: candidate_id or party_id, title, file_path, status (pending|approved|rejected).
- **voters** (PK student_id VARCHAR(20)): full_name, college, program, year_level, enrollment_status, email (nullable, unique), email_verified_at, activated_at, approved_by, consent_at, import_id.
- **voter_imports**: file name, uploaded_by, source, total_rows, imported, rejected, duplicates, column_mapping (json), status, error_report_path.
- **voter_corrections**: student_id, change_type (add|remove|update), field changes (json), source (student_request|registrar_refresh), supporting note, status (pending|needs_approval|approved|rejected|applied), reviewed_by, requires_chief_approval (true after the freeze).
- **voter_participations**: election_id, student_id, channel (online|onsite), voted_at, UNIQUE(election_id, student_id).
- **vote_receipts**: participation_id (unique), receipt_code (unique, e.g. 7KQ-4P2-XM, no ambiguous characters).
- **ballots** (anonymous: no student_id, no participation_id, no user-agent, no IP): id (random UUID), election_id, college (ballot style), channel, submitted_at rounded down to the hour.
- **ballot_selections**: ballot_id, position_id, candidate_id (nullable means abstain/blank).
- **submission_tokens**: idempotency key per voter session, used to make ballot submission idempotent.
- **login_codes**: owner_type (voter/staff), owner_id, code_hash, purpose (activation|login|onsite_voting|staff_2fa), attempts, expires_at, used_at, issued_by, status (waiting|used|expired|cancelled).
- **users** (staff): full_name, email (unique), password, role (via spatie), title, college (scope, nullable), polling_place, is_active.
- **announcements**: type (announcement|resolution|meeting_notice|guideline|document), title, slug, body, attachment_path, status (draft|scheduled|published|archived), publish_at, meeting_at, facebook_caption, author_id.
- **voting_control_events**: election_id, action (open|pause_onsite|resume_onsite|suspend_all|resume_all|extend|close), reason (required), actor, created_at.
- **canvass_reports**: election_id, generated_at, totals (json), receipts_count, ballots_count, participation_count, status (draft|for_proclamation|certified), prepared_by, reviewed_by, certified_by, pdf_path. Four-eyes: the preparer can't also certify.
- **paper_tallies**: election_id, polling_place, position_id, candidate_id, votes, encoded_by, verified_by.
- **tie_resolutions**: election_id, position_id, candidate_ids, method, decided_by, notes.
- **incidents**: election_id, type (complaint|recount_motion|minor_offense|grave_offense|technical_incident), subject, respondent, description, evidence_path, reported_by, filed_at, within_deadline, status (open|due_process|resolved|sanctioned|dismissed).
- **due_process_steps**: incident_id, step (written_notice|explanation_received|hearing_held), completed_at, by. Implements Art. VI §7.
- **sanctions**: incident_id, party_id/candidate_id, offense_level, decision, decided_by. The 3rd minor offense means disqualification.
- **handover_items**: election_id, item, done_at, done_by. Seed the 6 items in A.22.
- **audit_logs** (append-only): actor_type, actor_id, action, module (info|candidacy|registry|voting|tally|records|auth|system), entity_type, entity_id, outcome (success|rejected|failed), metadata (never ballot choices), ip_hash, created_at. The model must throw on update/delete; MySQL BEFORE UPDATE / BEFORE DELETE triggers SIGNAL an error.
- **settings**: key/value for rate limits, code TTLs, complaint window hours, and similar.

**Secrecy rule.** There must be no foreign key, column, log line, queue payload, cache key, or session value that links a ballot to a voter. Insert the participation, receipt, and ballot in one DB transaction. An automated test inspects the schema and fails if ballots or ballot_selections gain any voter-identifying column.

## 5. Design system — "use the existing design, but more professional"

The wireframes in `docs/wireframes/` are the source of truth for layout, information architecture, flows, and copy. Keep their structure: the left sidebar grouped by election phase (Before voting: Info, Candidacy, Voter Registry; Voting day: Voting; After voting: Tally, Records), the phone bottom nav (Home, Candidates, Vote, Results), one main task per screen, status pills, right-side detail panels, and the step indicators. Then raise the visual quality to production grade.

Brand tokens (CSS variables / Tailwind 4 `@theme`; light and dark):

- Primary CMU green sampled from the wireframes: `--brand-700` deep green for primary buttons, active nav, and the progress bar. Full 50–950 scale.
- Accent CMU gold (the yellow underline under the "e" logo mark), used sparingly for highlights and the warning family.
- Neutrals: cool gray surfaces (#f4f5f7 app background, white cards), 1px borders, soft radius (8–12px), subtle shadows only on overlays.
- Status colors, always paired with a dot or icon and a text label (never color alone): success/Published/Qualified/Eligible (green), info/In review/Scheduled (blue), warning/Fix by…/Tie/Needs approval (amber), danger/Deny/Cancelled/Suspend (red), neutral/Draft/Expired/Applied (gray).
- Typography: Inter for UI; JetBrains Mono for student IDs, codes, receipts, and CSV column names. Tabular numbers for all counts.
- Logo: a green rounded square with a white lowercase "e" and a gold underline, plus the "eHALALAN" wordmark. SVG component.

Professional upgrades over the wireframes (required):

- A real public landing page (hero with the current election and its phase, countdown to voting, deadlines timeline, latest announcements, a "How to vote" 4-step explainer, FAQ, privacy notice) consistent with A.1.
- An admin dashboard home with KPI cards (applications, activated voters, turnout, open complaints), the phase timeline, and quick actions.
- Consistent page header (title, context chip such as the election name, primary action on the right), breadcrumbs on desktop, and a global election switcher for staff.
- Data tables with sorting, search, filters, pagination, column-aligned numbers, sticky headers, and row selection that opens a right-side detail sheet (as in A.6).
- Skeleton loaders, empty states with guidance, inline validation, toast notifications, confirmation dialogs for destructive and result-affecting actions (with a required reason field where the wireframes say "every action needs a reason").
- Accessible: WCAG 2.1 AA contrast, visible focus rings, keyboard navigation, aria-live for countdowns and toasts, min 44px touch targets on phone screens, prefers-reduced-motion respected.
- Responsive: voter screens are phone-first (A.1, A.4, A.5, A.9–A.12, A.17), on-site screens are tablet kiosk layouts (A.13–A.15), and officer screens are desktop-first (sidebar collapses to a drawer on small screens).
- Remove the "Sample" badges and the numbered annotation dots from the wireframes. Replace "Candidate A / Party Alpha" placeholders with real data from the database.
- English UI copy, short and plain. Keep Filipino election terms where the wireframes use them (HALALAN, Miting de avance).

## 6. Modules and features — implement ALL

For each feature: routes, controller, Form Request validation, Policy, service class for business logic, Inertia Vue page(s), audit logging, and Pest tests.

### 6.1 Info module (FR-01 – FR-05) — screens A.1, A.2, A.3

- **Election home (A.1, public, phone):** current election card with phase pill (e.g. "● Campaign period") and "Voting opens Thu, Apr 29 · 8:00 AM"; a Next deadlines vertical timeline; an Announcements list; quick buttons (Candidates, Election Code, Results); bottom nav.
- **Announcements admin (A.2):** filter chips (All / Announcements / Resolutions / Meeting notices); table with Title, Type, and Status (Published / Draft / Scheduled). Meeting notices check the 3-day notice rule and show "Scheduled, 3-day notice met" or a warning. "New post" editor with rich text, attachments (PDF), scheduling, and publishing. A right panel "Copy for Facebook" auto-generates a caption plus a link to the public post, with a Copy caption button. (No automatic Facebook posting.)
- **Election calendar (A.3):** an editable table of phases (Election period opens, Filing of candidacy, Screening and official list, Campaign period, Voter list frozen, Miting de avance, Voting, Proclamation, Complaints and recount motions) with dates and a Code check column that validates each phase against configurable Election Code rules:
  - Election period within April–May (Art. II §1)
  - Filing ends before the campaign starts (Art. II §5)
  - Screening is set by ELECOM (Art. IV §6)
  - Campaign is at most 20 days (Art. IV §2C); show the day count next to the date picker
  - Voter list frozen 7 days before voting (Art. II §6)
  - Miting de avance 3+ days before voting (Art. II §10)
  - Proclamation by the 4th day (Art. III §2K)
  - Complaints within 24 h after results (Art. III §2L)
  A failed check shows a red ✕ with the reason and blocks Save unless the Chief Commissioner overrides with a reason (audited). Rules live in config/settings so ELECOM can edit them.
- **Public pages:** announcements list/detail, guidelines and official documents (downloadable PDFs), Election Code page, parties list/detail. Cache public pages (NFR-04) and bust the cache on publish.
- Only authorized officers can create or edit (FR-05). Guests read published items only.

### 6.2 Candidacy module (FR-06 – FR-12) — screens A.4, A.5, A.6

- **File candidacy (A.4, phone, 3-step wizard):** ① Position (dropdown limited to the student's eligibility; college positions only for their own college) and Running as (party or Independent) → ② Documents (required document checklist, PDF/JPG/PNG, max size, progress, replace) → ③ Review and Submit. Banner "● Filing open · closes Apr 7, 11:59 PM", driven by the filing phase. Outside the window the form is read-only. One active application per student per election. Personal and academic details prefilled from the voter registry.
- **Candidate dashboard:** status timeline (Submitted → In review → Needs correction/Qualified/Rejected), reviewer remarks, correction deadline countdown, re-upload for corrections, upload of photo and campaign materials (pending ELECOM approval), and the application receipt (PDF).
- **Party portal:** party profile, logo, platform, member list.
- **Screening queue (A.6, desktop):** header chip with the application count; sortable table (Applicant + party, Position, Docs "6/6", Status pill such as "Fix by Apr 9"); clicking a row opens a right detail panel with document previews (signed URLs), the 7 qualification checkboxes of Art. IV §3 with an "x of 7" counter, and actions Mark qualified (enabled only when all 7 are ticked), Send deficiency notice (sets a deadline and remarks, emails the candidate, status becomes needs_correction), and Deny (requires remarks). Every decision is audited and emailed (FR-11).
- **Publish official list** of qualified candidates, which auto-creates an announcement.
- **Public Candidates page (A.5, phone):** position tabs (President, Vice-President, Gen. Secretary, …, college councilors), party filter, candidate cards (photo, name, party · college, "Plan of action" link to the profile page). Only qualified candidates and approved materials (FR-12).

### 6.3 Voter Registry module (FR-13 – FR-19) — screens A.7, A.8, plus activation screens

- **Import masterlist (A.7):** upload CSV → file card (name, row count, source) with Replace file → summary chips ("✓ 15,000 ready", "● 11 duplicate IDs", "● 7 missing college") → Column mapping table that auto-detects headers (STUD_ID→Student ID, LNAME, FNAME→Full name, COLLEGE, PROGRAM, YR→year level, STATUS→Enrollment status) with dropdowns to remap → Fix N issues drawer (edit, skip, or exclude each bad row) → Import N voters button, enabled only when every issue is fixed or skipped. Show the freeze date. Required columns: student_id, full_name, college, program, year_level, enrollment_status. Reject the file and list missing columns (422). Validate duplicates, invalid values, and file size. Process in queued chunks (15k+ rows), show progress, write an error report CSV, and log the import (FR-19). Keep the original file encrypted on the private disk until the protest period ends. Requires a DPO-approval confirmation checkbox before import (NFR-35).
- **Registrar refresh:** re-import before the freeze, showing a diff (added / removed / changed) that becomes correction records with source "Registrar refresh".
- **Voter account activation (public):** student ID + email → privacy notice and consent checkbox (RA 10173) → 6-digit code by email → status "Verified, awaiting in-person approval", with instructions to show their CMU ID to their college representative. One email per student ID and one student ID per email. Errors: 404 not on masterlist, 409 already activated, 429 rate limit.
- **Activation approval queue (college representative):** search by student ID, compare against the masterlist record, tick "CMU ID checked in person" (the ID is never photographed or stored), approve or reject. Record only who approved and when. Scoped to the rep's college (403 otherwise).
- **Voter list corrections (A.8):** banner "🔒 List frozen Apr 22 · Changes now need the Chief Commissioner's approval" once frozen; table (Student, Change e.g. "College B → College E (shifted)", "Remove (dropped)", "Add (missing from list)", "Year 2 → 3"; Source "Request + COR" / "Registrar refresh"; Status Approved / Applied / Needs approval); select a row, then Approve / Reject. Students submit correction requests from their account (FR-16).
- **Voter search/profile for staff** (eligibility, activation status, has-voted flag; never ballot content). Participation status per election (FR-18).

### 6.4 Voting module (FR-20 – FR-30) — screens A.9 – A.16

Remote voting (phone-first):

- **Sign in (A.9):** "● Voting open · until 5:00 PM" pill, Student ID field (monospace, format hint), Send code button. Checks: election open, online channel open, on the masterlist, activated, not yet voted. Errors: 403 not activated, 429, 503 email unavailable (login pauses, never skips auth).
- **Enter code (A.10):** "Check your email · Code sent to c•••••@cmu.edu.ph", 6-box OTP input (auto-advance, paste, numeric keyboard), "Resend code in 0:45" countdown, Sign in. Codes hashed, expire in 10 min, single-use, max attempts. Regenerate the session on login.
- **Ballot (A.11):** header "HALALAN 2027 · Position 1 of N" with a progress bar; one position per step; "President · Vote for 1"; selectable candidate cards (name, party; tap to view the profile in a sheet); explicit Leave blank option; multi-seat positions allow up to N choices with a counter; footer hint "+ 6 more executive seats, then College Councilor for College C". University positions plus only the student's own college positions (FR-23). Selections in component state only, never localStorage or the service worker.
- **Review and submit (A.12):** summary list (Position → choice or "Left blank"), Submit ballot, "‹ Change a choice". Confirm dialog warns that this can't be changed.
- **Submission:** POST /ballot/submit with an idempotency key. One transaction: lock and check the election is open and the voter hasn't voted → validate every selection (candidate belongs to the position and election, is qualified, count ≤ seats, college matches) → insert voter_participations (unique) → insert vote_receipts → insert anonymous ballots + ballot_selections → commit → show the receipt. Duplicate → 409 "already_voted" + audit (FR-30). DB failure → roll back, nothing saved, 503 with safe retry message. Same idempotency key → original receipt, never a second ballot.
- **Receipt screen:** ✓ "Vote recorded", receipt code, "Keep this code. You can't vote again in this election." No choices (FR-27). Students can check "has my vote been recorded?" by receipt code.
- Rate-limit code requests and verification (NFR-11). Log out after submission.

On-site voting (tablet kiosk):

- **On-site check-in (A.13, polling officer):** stepper ✓ Check ID → ✓ Find student → ③ Issue code; Student ID search; result card (name, college · program · year, ID, pills "● Eligible" / "● Has not voted"); Issue on-site code (6 digits, shown once, expires in ~5 min) and Report a mismatch (creates an incident). "Codes issued today" table (Time, Student ID, masked code "••• 116", Status Waiting / Cancelled / Expired / Used) with cancel. Works for students who never activated (FR-22). 409 already voted, 404 not eligible.
- **On-site start (A.14, kiosk):** header "On-site voting · College C polling place" with live ● Connected indicator (health polling; Disconnected blocks submission); "Start your ballot — Get your code from the polling officer. Vote privately; the officer won't see your ballot."; Student ID + On-site code → Start my ballot, then the same ballot flow.
- **On-site receipt (A.15):** "Vote recorded", receipt code, "This device will reset in 9 seconds" progress bar, then auto-logout, wipe of all state, and return to A.14.
- **Kiosk registration:** an admin registers a device as a polling-place kiosk (signed device token) so /onsite only works on authorized devices.
- **Voting control (A.16, ELECOM):** status card (● Voting open, live ballot count, schedule), Channels card (Online ● Open; On-site ● Open until 5:30), buttons Pause on-site voting, Suspend all voting, Extend closing time, Close voting. Each requires a reason; Chief Commissioner for suspend/close. Log timeline, newest first. Auto-open/close on schedule; every transition audited. Global read-only / maintenance mode switch.

### 6.5 Tally module (FR-31 – FR-37) — screens A.17, A.18, A.19

- **Turnout monitor (A.18):** "Updated 1:30 PM · every 30 s" chip; KPI cards Voted (n of N · %), Online, On-site; Turnout by college bars with percentages, "Show all". "Candidate totals stay hidden until voting closes" enforced server-side. College reps see their own college.
- **Canvass report (A.19):** generated after close. Status chip (Draft → For proclamation → Certified); reconciliation chip "✓ Receipts 10,412 = ballots 10,412" plus Turnout %. Mismatch → red blocking alert, results held, incident auto-created. Table grouped by position: candidates sorted by votes, "● Highest" badges for the top seats, a Blank row, tabular numbers. Ties highlighted amber "⚠ Tie · ELECOM decides", resolved via tie-resolution dialog (method + notes, audited). Actions: Export watcher copy (PDF), Send for proclamation, Certify report. Four-eyes (preparer ≠ certifier), 409 while open, 409 when already certified. Certification sets elections.status = certified + timestamp.
- **Official results (A.17, public phone):** only after certification (403 before). "✓ Certified results" pill, announcement time, "Proclamation by May 3"; winners per position with votes; "+ N more seats" expandable; ties "Tie, for ELECOM"; turnout line "Turnout 10,412 of 15,000 (69.4%)"; Complaints or recount motions card with live "21 h left" countdown and progress bar (24 h from announcement) and File a complaint button (disabled after the window).
- **Paper/ZipGrade support mode:** paper tally encoding per polling place and position (encoder + verifier, four-eyes). Canvass consolidates paper and electronic totals and labels each source.
- Keep every generated report and published result (FR-37). Recompute from raw ballots any time (idempotent); never edit totals by hand.

### 6.6 Records module (FR-38 – FR-43) — screens A.20, A.21, A.22

- **Audit log (A.20):** "🔒 Read-only" chip; module filter chips (All modules / Voting / Registry / Tally / Candidacy / Info / Auth); table Time · Who (role title, e.g. "Chief Commissioner", "System", "Collegiate Comm., College C") · Module · Action ("Ballot recorded 7KQ-4P2-XM", "Repeat submit rejected, already voted", "Paused on-site voting, campus link down", "Issued on-site code", "Certified canvass report"); footnote "Entries can't be edited or deleted." Date-range filter, actor search, outcome filter, CSV/PDF export, pagination.
- **Complaints and motions (A.21):** Log complaint button; table Filed · Type (Recount motion / Minor offense / Grave offense) · Subject · Status. Selected item shows a Due process · Art. VI §7 checklist (Written notice sent → Explanation received → Hearing held, "1 of 3") and an Offense count · Party card ("1 of 3 — Minor offenses · the 3rd means disqualification"). Actions: Run recount (recompute from ballots, compare with certified report), Record ELECOM decision (only after all 3 due-process steps; produces a sanction). Students file complaints within the window from the results page.
- **Technical incidents:** outages, connectivity loss, recovery actions (cause, time, affected component, recovery steps), per Table 2.3.
- **Archive and handover (A.22):** elections table with what's kept and status (● Archived, ● Test for mock elections); Handover checklist with progress (Admin roles moved to the new office holders; Hosting and domain access transferred; Source code repository access; Admin manual and voter guide, latest version; Backup restore tested; Voter list deleted after the protest period); Export handover package (ZIP of PDFs/CSVs + audit log export).
- Confidential records role-restricted (FR-42). Historical elections browsable read-only (FR-43).

### 6.7 Cross-cutting

- Auth: separate guards for voters (student ID + OTP, no password) and staff (email + password + emailed code). Session timeout (15 min idle for staff; voter session ends after submit).
- Email notifications (queued, retried): activation code, login code, staff 2FA code, candidacy status changes, deficiency notice, activation approved. Branded Markdown mail.
- Rate limiting: code requests (3/10 min per ID and per IP), code verification (5 attempts), public endpoints, admin login.
- Security headers / CSP, CSRF, secure/httponly/samesite cookies, Form Request validation, file MIME sniffing, no secrets in repo.
- PWA: manifest ("CMU eHalalan", green theme, icons), service worker caching only static assets and public pages. NetworkOnly for /vote*, /ballot*, /login*, /onsite*, /admin*, and Inertia JSON. Offline banner; no offline voting.
- Data privacy (RA 10173): privacy notice; consent at activation; data minimization; `ehalalan:purge-personal-data {election}`; breach-report template in incidents.
- Backups: spatie/laravel-backup daily, every 15 min while an election is open, milestone snapshots (import, close, certification); admin page to view/download; documented restore drill.
- Health: `/up` plus JSON `/health` (DB, queue, mail, storage) for the kiosk indicator.
- Performance: indexes on FKs and filter columns; eager loading (`Model::preventLazyLoading()` in dev); cached public data and turnout aggregates; chunked imports; queued mail. Ballot submit < 5 s; pages < 3 s at ~45 req/s.
- Mock election: `is_mock` flag and a seeder that creates a full synthetic election.

## 7. Routes and API contracts (Table 2.6)

| # | Route | Role | Errors |
|---|---|---|---|
| 1 | POST /voter/activate | public | 404 not on masterlist · 409 already activated · 429 |
| 2 | POST /login/code | student/staff | 403 not activated · 429 · 503 email unavailable |
| 3 | POST /login/verify | student/staff | 401 wrong/expired · 429 |
| 4 | POST /admin/voters/import | admin | 422 missing columns/invalid rows · 403 · 413 |
| 5 | POST /admin/voters/{id}/approve | college rep | 403 wrong college · 404 · 409 already approved |
| 6 | POST /polling/codes | polling officer | 403 · 404 not eligible · 409 already voted |
| 7 | GET /ballot | eligible student | 403 closed/not eligible · 409 already voted |
| 8 | POST /ballot/submit | eligible student | 409 duplicate · 422 invalid selection · 503 DB unavailable (nothing saved) |
| 9 | POST /candidacy | candidate | 422 · 413 · 503 storage unavailable |
| 10 | PATCH /candidacy/{id}/review | ELECOM | 403 · 404 |
| 11 | POST /admin/results/certify | ELECOM | 403 · 409 still open · 409 already certified |
| 12 | GET /results | public | 403 not yet certified |
| 13 | GET /admin/audit-logs | ELECOM/admin | 403 |

JSON shapes: `{ "receipt_code": "R7K2-9QXD", "message": "Your vote was recorded." }`, `{ "error": "already_voted", ... }`.

## 8. Seed data (synthetic only)

`php artisan migrate:fresh --seed` gives a working demo: colleges, positions (executive seats + a College Councilor per college), 3 parties, ~25 candidates with mixed statuses, `database/seeders/data/masterlist_sample.csv` (~2,000 rows with deliberate errors), a 15,000-voter factory option, one staff account per role (README), HALALAN 2027 (mock) with phases, announcements, activated voters, and `ehalalan:simulate-votes {count}` that casts ballots through the real service.

## 9. Testing (TC-01 – TC-21)

Pest tests for TC-01, TC-02, TC-03/04, TC-05, TC-06, TC-07, TC-08 (concurrency), TC-09 (no choices exposed; schema has no ballot↔voter link), TC-10, TC-11, TC-12, TC-13, TC-14, TC-15, TC-17, TC-21, plus audit immutability, Code-check rules, four-eyes, 24-hour complaint window, 3rd minor offense, kiosk reset. `php artisan test` against `cmu_ehalalan_testing` and `npm run build` must pass.

## 10. Working rules

Build order: Foundation → Voter Registry → Voting → Tally → Candidacy → Info → Records → PWA/hardening. Code in `app/Domain/{Info,Candidacy,Registry,Voting,Tally,Records}`; thin controllers, Form Requests, Policies. Vue pages under `resources/js/pages/{public,voter,onsite,admin}`, shared components in `resources/js/components/ehalalan`, layouts PublicLayout, VoterMobileLayout, KioskLayout, AdminLayout. Never weaken secrecy, one-vote, or audit guarantees; record ambiguities in `docs/DECISIONS.md`. Done = working UI + server-side authorization + audit logging + passing tests + `docs/FR_CHECKLIST.md` ticked.

## 11. Definition of done

All FR-01–FR-43 checked off with route/page and test; all 22 wireframe screens plus landing page, admin dashboard, activation flow, approval queue, candidate dashboard, party portal, kiosk registration, user/role management, settings, backups page, privacy notice; full demo flow works end to end; tests and build green; docs: README.md, ADMIN_MANUAL.md, VOTER_GUIDE.md, DEPLOYMENT.md, BACKUP_AND_RECOVERY.md, DECISIONS.md.

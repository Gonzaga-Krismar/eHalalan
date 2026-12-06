# Requirements checklist

Each requirement links to where it is built and the test that proves it. Tests are in `backend/tests/`. Run `php artisan test`.

## Functional requirements

| FR | Requirement | Built in | Test |
|---|---|---|---|
| ✅ FR-01 | Officers create, edit, publish announcements | `/admin/announcements` (A.2), `AnnouncementService` | `Info/InfoTest` › publishes announcements… (TC-01) |
| ✅ FR-02 | Officers manage schedules, guidelines, rules | `/admin/calendar` (A.3), `/admin/elections`, guideline/document posts | `Info/InfoTest` › checks the calendar…, › blocks saving a failing calendar… |
| ✅ FR-03 | Approved candidates, parties, documents shown to students | `/candidates` (A.5), `/candidates/{id}`, `/parties`, `/documents` | `Candidacy/CandidacyTest` › files a candidacy… (TC-02) |
| ✅ FR-04 | Public access without login | `/`, `/announcements`, `/calendar`, … | `Info/InfoTest` › serves public pages without login |
| ✅ FR-05 | Only authorized officers publish or modify | `permission:info.manage` | `Info/InfoTest` › … blocks unauthorized editors |
| ✅ FR-06 | Online candidacy with documents | `/candidacy` wizard (A.4), `CandidacyService::file` | `Candidacy/CandidacyTest` (TC-02) |
| ✅ FR-07 | Personal, academic, position, party details | Prefilled from registry; position + party in the wizard | `Candidacy/CandidacyTest` |
| ✅ FR-08 | Campaign materials, photos, party logos | Candidate dashboard, party portal, `/admin/candidacy/materials` | `Candidacy/CandidacyTest` (approval path via `reviewMaterial`) |
| ✅ FR-09 | ELECOM reviews applications and documents | `/admin/candidacy/screening` (A.6), signed document links | `Candidacy/CandidacyTest` |
| ✅ FR-10 | Approve, reject or request corrections | Mark qualified (7 of 7), deficiency notice, deny; `PATCH /admin/candidacy/{id}/review` (#10) | `Candidacy/CandidacyTest` › sends a deficiency notice… |
| ✅ FR-11 | Notify candidates and show remarks | `PlainNotice` emails; dashboard remarks and deadline | `Candidacy/CandidacyTest` (Notification::assertSentTo) |
| ✅ FR-12 | Only approved candidates and materials public | `status = qualified`; materials copied to public disk only on approval | `Candidacy/CandidacyTest` (404 before qualify) |
| ✅ FR-13 | Import the official masterlist (DPO-approved) | `/admin/registry/import` (A.7), DPO checkbox | `Registry/ImportTest` (TC-03) |
| ✅ FR-14 | CSV with required columns | Header auto-mapping, 422 for missing columns | `Registry/ImportTest` (TC-04) |
| ✅ FR-15 | Eligibility check; email verification; in-person approval | `/activate`, `/admin/registry/activations` | `Registry/ActivationTest` (TC-21) |
| ✅ FR-16 | Students report incorrect data | `/me` › Request a correction | `Registry/CorrectionTest` |
| ✅ FR-17 | Officers approve or reject corrections | `/admin/registry/corrections` (A.8), freeze rule | `Registry/CorrectionTest` |
| ✅ FR-18 | Participation status per election | `voter_participations`, `/admin/registry/voters` | `Voting/BallotSubmissionTest` |
| ✅ FR-19 | Imports and corrections recorded | `voter_imports`, `voter_corrections`, audit log | `Registry/ImportTest` (audit assertion) |
| ✅ FR-20 | Student ID + emailed one-time code | `/vote` (A.9), `/vote/code` (A.10), `/login/code`, `/login/verify` | `Registry/ActivationTest` (TC-21) |
| ✅ FR-21 | Remote voting on any device | Phone-first `/ballot` | `Voting/BallotSubmissionTest` (TC-06) |
| ✅ FR-22 | On-site voting with officer-issued single-use code | `/admin/polling` (A.13), `/onsite` (A.14, A.15), kiosk pairing | `Voting/OnsiteVotingTest` (TC-13) |
| ✅ FR-23 | Ballot by college and eligibility | `BallotBuilder` | `Voting/BallotSubmissionTest` › shows a CAS student no CISC positions… |
| ✅ FR-24 | Select candidates per position | Ballot steps, multi-seat, leave blank (A.11) | `Voting/BallotSubmissionTest` |
| ✅ FR-25 | Validate before recording | `BallotSubmission::validated` | `Voting/BallotSubmissionTest` › rejects invalid selections… (5 cases) |
| ✅ FR-26 | One counted ballot (DB constraint + transaction) | UNIQUE(election_id, student_id), one transaction | `Voting/BallotSubmissionTest` (TC-07), `Concurrency/ConcurrentSubmitTest` (TC-08) |
| ✅ FR-27 | Confirmation without choices | Receipt screen, `/receipt` check | `Voting/BallotSubmissionTest` (TC-06, TC-09) |
| ✅ FR-28 | Separate participation and anonymous ballots | Schema; v4 IDs; hour-rounded time | `Voting/BallotSecrecyTest` (TC-09) |
| ✅ FR-29 | No unauthorized access to ballots or voting operations | No ballot read endpoint; voting control permissions | `Voting/BallotSecrecyTest`, `Voting/VotingControlTest` |
| ✅ FR-30 | Failed, rejected and duplicate submissions audited | `BallotSubmission::auditSafely` | `Voting/BallotSubmissionTest` (TC-07) |
| ✅ FR-31 | Count accepted ballots after voting | `TallyService::totals`, canvass generation | `Tally/TallyTest` (TC-10) |
| ✅ FR-32 | Totals per position and rules (seats, ties) | Winner and tie detection, tie resolution | `Tally/TallyTest` › flags a tie… |
| ✅ FR-33 | Turnout reports | `/admin/tally/turnout` (A.18), 30 s refresh | `Tally/TallyTest` (TC-10) |
| ✅ FR-34 | Tally and canvass reports | `/admin/tally/canvass` (A.19), watcher PDF | `Tally/TallyTest` |
| ✅ FR-35 | Review before publication | Draft → For proclamation → Certified | `Tally/TallyTest` (TC-11) |
| ✅ FR-36 | Publish only after certification | `/results` 403 before; four-eyes | `Tally/TallyTest` (TC-11) |
| ✅ FR-37 | Keep generated reports and results | Versioned `canvass_reports`, stored PDFs | `Tally/TallyTest` (versions), Archive page |
| ✅ FR-38 | Automatic audit log | `Audit::log` everywhere; `/admin/audit-logs` (A.20) | `Records/RecordsTest` › never allows audit entries to be edited… |
| ✅ FR-39 | Record incidents, complaints, violations | `/admin/records/cases` (A.21), `/admin/records/incidents` | `Records/RecordsTest` |
| ✅ FR-40 | Manage complaints, incidents, sanctions | Due process, decisions, offense count, recount | `Records/RecordsTest` › enforces due process… |
| ✅ FR-41 | Archive of election records | `/admin/records/archive` (A.22), handover package ZIP | `Records/RecordsTest` › keeps certified elections browsable… |
| ✅ FR-42 | Role-restricted confidential records | Permissions; signed, logged file links | `Records/RecordsTest` (TC-12) |
| ✅ FR-43 | Retrieve historical records | Archived elections read-only, `/results?election=` | `Records/RecordsTest` |

## Non-functional requirements

| NFR | Requirement | How | Evidence |
|---|---|---|---|
| ✅ NFR-01 | 15,000 voters, 70% turnout | `LoadTestVotersSeeder` (15,000) | Turnout aggregate 47 ms at 15,000 voters (local) |
| ◐ NFR-02 | ~45 req/s peak | Short transactions, shared locks, cached public pages | Load test with a tool such as k6 still to run on the target VPS |
| ✅ NFR-03 | Pages < 3 s; ballot < 5 s | Measured locally: public pages ~0.1 s, ballot submit ~10 ms each (400 simulated) | `ehalalan:simulate-votes` |
| ✅ NFR-04 | Caching of public data and turnout | Versioned cache keys busted on publish; turnout 30 s | `Context::cacheKey`, `TallyService::turnout` |
| ✅ NFR-05 | Concurrency without losing integrity | DB constraint + transaction | `Concurrency/ConcurrentSubmitTest` (TC-08) |
| ✅ NFR-06 | Authentication for restricted functions | `staff` and `voter` middleware | `Records/RecordsTest` |
| ✅ NFR-07 | RBAC | spatie permissions, `StaffRole` enum | `Records/RecordsTest` (TC-12) |
| ◐ NFR-08 | HTTPS | HSTS header and `URL::forceScheme` in production | Configure TLS on the VPS (DEPLOYMENT.md) |
| ✅ NFR-09 | DB-level duplicate prevention | UNIQUE(election_id, student_id) | TC-07, TC-08 |
| ✅ NFR-10 | Participation separate from ballots | Schema | `Voting/BallotSecrecyTest` |
| ✅ NFR-11 | Rate limiting | `codes`, `verify`, `submit`, `staff-login`, `public` limiters | `Registry/ActivationTest` › rate-limits code requests… |
| ✅ NFR-12 | No direct DB access from UI | All access through Laravel | Architecture |
| ✅ NFR-13 | Audit logs | Append-only model + DB triggers | `Records/RecordsTest` |
| ◐ NFR-14 | Off-campus VPS hosting | DEPLOYMENT.md | Deployment task |
| ✅ NFR-15 | No incomplete transaction counted | One transaction | TC-15 |
| ✅ NFR-16 | Participation, receipt, ballot saved together | One transaction | TC-06, TC-15 |
| ✅ NFR-17 | Clear failure response, safe retry | 503 message, same-key retry | TC-14, TC-15 |
| ✅ NFR-18 | Backups and recovery | spatie/laravel-backup schedule, `/admin/backups`, BACKUP_AND_RECOVERY.md | Restore drill documented |
| ✅ NFR-19 | Suspend functions instead of false confirmations | 503 on DB/mail failure; read-only mode; kiosk Disconnected | TC-15, `Registry/ActivationTest` › pauses sign-in with 503… |
| ◐ NFR-20 | 99.5% availability, RPO 15 min, RTO 2 h | 15-minute backups while voting is open | Measure on the VPS |
| ✅ NFR-21 | Easy to understand | Plain copy, one task per screen | Playwright walkthrough (no console errors) |
| ✅ NFR-22 | Common browsers; installable PWA | vite-plugin-pwa manifest + service worker | `npm run build` (90 precached assets) |
| ✅ NFR-23 | Responsive | Phone, tablet kiosk, desktop layouts | Screenshots at 390, 1024, 1440 px with no sideways scroll |
| ✅ NFR-24 | Clear messages | Toasts, callouts, error page, inline validation | — |
| ✅ NFR-25 | Public info without login | Public routes | `Info/InfoTest` |
| ◐ NFR-26 | Ballot in ≤ 5 minutes; SUS ≥ 68 | One position per step | User test with students still to run (TC-20) |
| ✅ NFR-27 | Modular architecture | `app/Domain/{Info,Candidacy,Registry,Voting,Tally,Records}` | — |
| ✅ NFR-28 | Centralized Laravel API | Contract routes return JSON for API clients | Contract tests use `postJson` |
| ✅ NFR-29 | Extensible | Settings table, editable colleges, positions, rules | — |
| ✅ NFR-30 | Documentation | README, ADMIN_MANUAL, VOTER_GUIDE, DEPLOYMENT, BACKUP_AND_RECOVERY, DECISIONS | — |
| ✅ NFR-31 | Scale without redesign | 15,000-voter seeder | NFR-01 |
| ✅ NFR-32 | Data minimization | Only required columns; ID never stored | Privacy notice |
| ✅ NFR-33 | Restricted personal data | Permissions, college scoping, masked emails | `Registry/ActivationTest` (403 wrong college) |
| ✅ NFR-34 | RA 10173 | Consent at activation, privacy page, purge command, breach template | `/privacy`, `ehalalan:purge-personal-data` |
| ✅ NFR-35 | Authorized masterlists only | DPO confirmation before import | `Registry/ImportTest` |
| ✅ NFR-36 | Records of data access and admin changes | File views and exports are audited | `Admin/FileController`, `AuditController::export` |

◐ = built, but needs the production server or real users to verify.

## Planned test cases (Table 2.14)

| TC | Test |
|---|---|
| TC-01 | `Info/InfoTest` › publishes announcements for guests and blocks unauthorized editors |
| TC-02 | `Candidacy/CandidacyTest` › files a candidacy, screens it with the 7 checks… |
| TC-03 | `Registry/ImportTest` › imports a valid masterlist… |
| TC-04 | `Registry/ImportTest` › rejects a file with missing required columns…; › flags duplicates… |
| TC-05 | `Voting/BallotSubmissionTest` › denies a student who is not on the approved masterlist |
| TC-06 | `Voting/BallotSubmissionTest` › accepts one valid ballot… |
| TC-07 | `Voting/BallotSubmissionTest` › rejects a second ballot with 409 and audits the attempt |
| TC-08 | `Concurrency/ConcurrentSubmitTest` (3 real parallel processes) |
| TC-09 | `Voting/BallotSecrecyTest` (schema, v4 IDs, no choices in logs/session) |
| TC-10 | `Tally/TallyTest` › computes totals, blanks and turnout… |
| TC-11 | `Tally/TallyTest` › publishes results only after four-eyes certification… |
| TC-12 | `Records/RecordsTest` › denies admin actions to students and wrong roles… |
| TC-13 | `Voting/OnsiteVotingTest` › lets a student vote on-site once and blocks a later remote ballot |
| TC-14 | `Voting/BallotSubmissionTest` › returns the original receipt for a retried idempotency key…; `Concurrency/ConcurrentSubmitTest` › same key |
| TC-15 | `Voting/BallotSubmissionTest` › saves nothing and returns 503 when the database fails… |
| TC-16 | Kiosk health polling blocks submit when Disconnected (manual; see VOTER_GUIDE) |
| TC-17 | `Candidacy/CandidacyTest` › returns 503 when file storage fails and keeps voting available |
| TC-18, TC-19 | Staging drills in BACKUP_AND_RECOVERY.md |
| TC-20 | User acceptance test with students (not automated) |
| TC-21 | `Registry/ActivationTest` |

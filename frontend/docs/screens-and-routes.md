# Screens and routes

The route table in `src/routes.ts` and the running prototype are current. Layout and component rules: [ux/UX-RULES.md](ux/UX-RULES.md). The "Ref image" column points to `reference-screens/`, which are **historical**: where they differ from the prototype, follow the prototype.

Hash routes (`#/…`). Every screen file is `src/screens/<area>/<ID>-<Name>.tsx` with `data-screen="<ID>"` on its root.

**Fidelity tiers**
- **P1** = core journey screen. Every state, every interaction, all 3 widths.
- **P2** = full layout and main interactions, loading / empty / error / no-permission states.
- **P3** = simple but real: correct layout, list → detail, working primary action, empty state.

**Layouts:** `Public` (header or phone top bar + phone nav pill) · `Student` (same chrome, signed in) · `Staff` (sidebar) · `Officer` (header with Lock screen, no nav) · `Kiosk` (no chrome at all) · `Bare` (sign-in pages, centred card).

## 1. Public site (anyone)

| ID | Screen | Route | Layout | Tier | Ref image |
|---|---|---|---|---|---|
| PUB-01 | Home (phase-aware, §4) | `/` | Public | P1 | 10-public-home |
| PUB-02 | News list | `/news` | Public | P2 | — |
| PUB-03 | News post | `/news/:slug` | Public | P2 | — |
| PUB-04 | Schedule | `/schedule` | Public | P2 | — |
| PUB-05 | Elections list | `/elections` | Public | P2 | — |
| PUB-06 | Election detail (positions, seats, who can vote, polling places) | `/elections/:id` | Public | P2 | — |
| PUB-07 | Candidates and parties (reference implementation of the UX rules) | `/candidates` | Public | P1 | 11-public-candidates |
| PUB-08 | Candidate profile | `/candidates/:id` | Public | P2 | 11-public-candidates |
| PUB-09 | Party page | `/parties/:id` | Public | P2 | — |
| PUB-10 | Compare candidates (2–3) | `/compare?ids=` | Public | P2 | — |
| PUB-11 | Live turnout and tally | `/live` | Public | P1 | 12-public-live-tally |
| PUB-12 | Results (certified) | `/results` · `/results/:electionId` | Public | P1 | 13-public-results-reveal |
| PUB-13 | Results reveal (results night) | `/results/reveal` | Public | P1 | 13-public-results-reveal |
| PUB-14 | Elected officials roster | `/officials` | Public | P3 | — |
| PUB-15 | About ELECOM | `/about` | Public | P3 | — |
| PUB-16 | Voter guide and FAQ | `/guide` | Public | P2 | — |
| PUB-17 | Rules and documents | `/documents` | Public | P3 | — |
| PUB-18 | Polling places and help desks | `/polling-places` | Public | P3 | — |
| PUB-19 | Help and report a problem | `/help` | Public | P3 | — |
| PUB-20 | Privacy and DPO request | `/privacy` | Public | P3 | — |
| PUB-21 | Status and election timeline | `/status` | Public | P2 | — |
| PUB-22 | Practice ballot | `/practice` | Public | P1 | 22-student-ballot |
| PUB-23 | Sign in (student: ID → code) | `/signin` | Bare | P1 | 20-student-register-qr |
| PUB-24 | Not found | `*` | Public | P3 | — |

## 2. Student portal (signed-in student)

STU-01 (`/register`) and STU-05 (`/vote`) open to anyone and explain what a signed-out visitor can do.

| ID | Screen | Route | Tier | Ref image |
|---|---|---|---|---|
| STU-01 | Register step 1 (ID → email → code) | `/register` | P1 | 20-student-register-qr |
| STU-02 | Register QR / Waiting for desk check | `/register/qr` | P1 | 20-student-register-qr |
| STU-03 | My status | `/me` | P1 | 21-student-my-status |
| STU-04 | Report a problem with my info (correction) | `/me/correction` | P2 | — |
| STU-05 | Voting event start ("You have 2 ballots today") | `/vote` | P1 | 21-student-my-status |
| STU-06 | Position screen | `/vote/:electionId/:positionIndex` | P1 | 22-student-ballot |
| STU-07 | Review ballot | `/vote/:electionId/review` | P1 | 23-student-confirm |
| STU-08 | Checking / Recorded | `/vote/:electionId/submitted` | P1 | 23-student-confirm |
| STU-09 | All done | `/vote/done` | P1 | 23-student-confirm |
| STU-10 | Notices | `/me/notices` | P2 | — |
| STU-11 | Account and display options | `/me/account` | P2 | — |
| STU-12 | File a complaint or recount request | `/me/cases/new` | P2 | — |
| STU-13 | My cases | `/me/cases` | P2 | — |

## 3. Candidacy and party (signed-in student; CAN-10 and CAN-11 need the Party Rep capability)

| ID | Screen | Route | Tier | Ref image |
|---|---|---|---|---|
| CAN-01 | Before you start | `/me/candidacy/start` | P1 | 24-candidate-filing |
| CAN-02 | Wizard 1 of 5 · Position and party | `/me/candidacy/file/position` | P1 | 24-candidate-filing |
| CAN-03 | Wizard 2 of 5 · Profile and photo helper | `/me/candidacy/file/profile` | P1 | 24-candidate-filing |
| CAN-04 | Wizard 3 of 5 · Documents | `/me/candidacy/file/documents` | P1 | 24-candidate-filing |
| CAN-05 | Wizard 4–5 · Contact details, then Review and submit + receipt | `/me/candidacy/file/contact` · `/review` | P1 | 24-candidate-filing |
| CAN-06 | Tracker (candidate home) | `/me/candidacy` | P1 | 25-candidate-tracker |
| CAN-07 | Fix deficiencies | `/me/candidacy/fix` | P1 | 25-candidate-tracker |
| CAN-08 | Campaign materials | `/me/candidacy/materials` | P2 | — |
| CAN-09 | Withdraw | `/me/candidacy/withdraw` | P2 | — |
| CAN-10 | Party registration | `/me/party/register` | P2 | — |
| CAN-11 | Party dashboard (slate, watchers) | `/me/party` | P2 | — |

## 4. Staff console (`/console/…`, Staff layout)

| ID | Screen | Route | Permission | Tier | Ref image |
|---|---|---|---|---|---|
| STF-01 | Staff sign-in (password → code / backup code) | `/console/signin` (Bare) | any staff | P1 | — |
| STF-02 | Today | `/console` | any staff | P1 | 30-staff-today |
| STF-03 | Search (Ctrl K) | overlay | any staff | P2 | — |
| STF-04 | Notifications | `/console/notifications` | any staff | P3 | — |
| STF-05 | Help panel and first-login tour | overlay | any staff | P2 | — |
| INF-01 | Elections | `/console/info/elections` | Info·View | P2 | — |
| INF-02 | Election setup editor (one section at a time: basics, phases & dates, positions, eligibility, candidacy, voting, results) | `/console/info/elections/:id` | Info·Manage | P2 | — |
| INF-03 | Voting event (order, prerequisite, hours) | `/console/info/events/:id` | Info·Manage | P2 | — |
| INF-04 | Filing guide and document checklist builder | `/console/info/elections/:id/guide` | Info·Manage | P3 | — |
| INF-05 | News list | `/console/info/news` | Info·View | P2 | — |
| INF-06 | News editor (incl. Copy for Facebook) | `/console/info/news/:id` | Info·Manage | P2 | — |
| INF-07 | Pages and documents | `/console/info/pages` | Info·Manage | P3 | — |
| INF-08 | New election from previous | `/console/info/elections/new` | Info·Manage | P3 | — |
| CNS-01 | Candidacy dashboard (counts, slate completeness, deadlines) | `/console/candidacy` | Candidacy·View | P2 | — |
| CNS-02 | Screening queue | `/console/candidacy/queue` | Candidacy·View | P1 | — |
| CNS-03 | Application review (checklist, documents, notice, approve) | `/console/candidacy/applications/:id` | Candidacy·Manage | P1 | — |
| CNS-04 | Hardcopy desk (scan → received) | `/console/candidacy/hardcopy` | Candidacy·Manage | P2 | — |
| CNS-05 | Parties | `/console/candidacy/parties` | Candidacy·Manage | P2 | — |
| CNS-06 | Campaign materials queue (Ocular Committee, AUD-12) | `/console/candidacy/materials` | Candidacy·Approve | P3 | — |
| REG-01 | Voter list | `/console/registry` | Registry·View | P2 | — |
| REG-02 | Import wizard | `/console/registry/import` | Registry·Manage | P2 | — |
| REG-03 | Refresh "what changed" | `/console/registry/refresh` | Registry·Manage | P2 | — |
| REG-04 | Desk mode | `/console/registry/desk` | Registry·Approve 🔒 | P1 | 31-staff-desk-mode |
| REG-05 | Exceptions queue | `/console/registry/exceptions` | Registry·Manage | P2 | — |
| REG-06 | Progress and reminders | `/console/registry/progress` | Registry·View | P2 | — |
| REG-07 | Corrections | `/console/registry/corrections` | Registry·Manage | P2 | — |
| REG-08 | Student help (delivery status, change email) | `/console/registry/help/:studentId` | Registry·Manage | P2 | — |
| VOT-01 | Readiness checklist and ballot lock | `/console/voting/readiness` | Voting·View (actions need more) | P1 | — |
| VOT-02 | Ballot preview | `/console/voting/preview/:electionId` | Voting·View | P2 | 22-student-ballot |
| VOT-03 | Voting control (pause, extend, close, live tally switch) | `/console/voting/control` | Voting·View (actions: Control voting 🔒) | P1 | — |
| VOT-04 | Polling places and officers | `/console/voting/polling-places` | Voting·Manage | P3 | — |
| TAL-01 | Turnout monitor | `/console/tally/turnout` | Tally·View or watcher | P1 | — |
| TAL-02 | Count and checks | `/console/tally/checks` | Tally·Manage | P1 | 32-staff-certify |
| TAL-03 | Certify | `/console/tally/certify/:electionId` | Tally·Approve 🔒 | P1 | 32-staff-certify |
| TAL-04 | Publish (now or scheduled) | `/console/tally/publish/:electionId` | Tally·Approve 🔒 | P1 | 32-staff-certify |
| TAL-05 | Ties | `/console/tally/ties` | Tally·Manage | P2 | — |
| TAL-06 | Result versions | `/console/tally/versions/:electionId` | Tally·View | P3 | — |
| TAL-07 | ZipGrade import (paper mode) | `/console/tally/zipgrade` | Tally·Manage | P3 | — |
| TAL-08 | Recount | `/console/tally/recount/:caseId` | Tally·Manage | P3 | — |
| REC-01 | Cases | `/console/records/cases` | Records·View | P2 | — |
| REC-02 | Case detail (due-process steps, offense counter) | `/console/records/cases/:id` | Records·Manage | P2 | — |
| REC-03 | Audit log | `/console/records/audit` | Records·View | P2 | — |
| REC-04 | Breach checklist (72 h) | `/console/records/incidents/:id` | Records·Manage | P3 | — |
| REC-05 | Archive and retention | `/console/records/archive` | Records·Approve | P3 | — |
| REC-06 | Handover wizard | `/console/records/handover` | Records·Approve | P3 | — |
| ADM-01 | Users | `/console/admin/users` | Admin·View | P2 | — |
| ADM-02 | Roles and role editor | `/console/admin/roles` · `/roles/:id` | Admin·Approve 🔒 | P1 | 33-staff-role-editor |
| ADM-03 | Sensitive grant approvals | `/console/admin/approvals` | ELECOM head (Records·Approve) | P2 | — |
| ADM-04 | Party watchers | `/console/admin/watchers` | Admin·Manage | P3 | — |
| ADM-05 | System health and backups (Recovery mode) | `/console/admin/system` | System Admin (Admin·Approve) | P3 | — |
| ADM-06 | Settings (CMU email shortcut, any-desk approval) | `/console/admin/settings` | Admin·Approve | P3 | — |

Route access only opens a page. Every action is checked again by the API (see `handoff/06-api-contract.md`), and the screen hides what the person cannot do and says which permission is needed. Party watchers may also open TAL-01 and TAL-03 (read-only witness view).

## 5. Polling place

| ID | Screen | Route | Layout | Tier | Ref image |
|---|---|---|---|---|---|
| POL-01 | Officer sign-in and PIN unlock | `/polling/signin` | Bare | P1 | — |
| POL-02 | Check-in (look up, issue code, history) | `/polling` | Officer | P1 | 40-polling-officer-checkin |
| POL-03 | Kiosk start (ID + on-site code) | `/kiosk` | Kiosk | P1 | 41-polling-kiosk |
| POL-04 | Kiosk ballot, recorded, auto-reset | `/kiosk/ballot` | Kiosk | P1 | 41-polling-kiosk |
| POL-05 | Incident report | `/polling/incident` | Officer | P2 | — |

## 6. Demo (prototype only, never in production)

| ID | Screen | Where | Tier |
|---|---|---|---|
| DEMO-01 | Demo controls: role switcher, phase controller, scenario toggles, reset | Floating "Demo" button bottom-left → sheet | P1 |
| DEMO-02 | Demo inbox (last 20 codes and emails sent) | Tab inside DEMO-01 | P1 |

## 7. Navigation per role

A grey **Demo · synthetic data** strip shows on every page type (prototype only).

| Role | Navigation |
|---|---|
| Public (phone and tablet) | Top bar: logo · Menu · Sign in (or Me). White floating bottom pill: **Home · Candidates · Vote · Results · Me** (Me → Sign in when signed out). **Menu** lists only pages that are not in the pill. Footer with secondary links. |
| Public (desktop) | Underlined header links: **Home · Candidates · Vote · Results · News · Schedule · Guide**, then **More** (only pages not in the header) and Sign in. Footer: Elections, Polling places, Election status, Elected officials, Rules and documents, About ELECOM, Help, Accessibility help, Privacy. |
| Student | Same as public; **Me** opens My status with underlined tabs: Status · Candidacy (if capability) · Party (if capability) · Notices · Account. Inside a ballot there is no nav; the header has Help and Exit. |
| Staff | Two levels. Sidebar (Menu sheet below 1024 px): Today · Info · Candidacy · Voter Registry · Voting · Tally · Records · Admin, hidden without View. Badges say what they count. |
| Staff, pages inside a module | Info, Candidacy and Voter Registry: an indented page list under the module on desktop, one "Pages" control above the page on phone and tablet (hidden on desk mode). Info: Elections · News · Pages and documents · Voting event. Candidacy: Overview · Screening queue · Hardcopy desk · Parties · Campaign materials. Registry: Voter list · Desk mode · Exceptions · Progress and reminders · Corrections, then List updates: Import · Refresh. |
| Staff, Tally / Records / Admin | One underlined tab row per area, only pages the person may open. Tally: Turnout · Checks · Certify · Publish · Ties · Versions (· ZipGrade while there). Records: Cases · Approvals (ELECOM head) · Audit log · Archive · Handover. Admin: Users · Roles · Watchers · System · Settings. |
| Staff, Voting | Sidebar opens Readiness; preview, polling places and control are reached from its checks, Today, search and notifications. |
| Party watcher | Sidebar: Today · Turnout monitor · Election timeline · Certification (witness) |
| Officer | No nav. Header: polling place · officer · **Incident** · **Lock screen** |
| Kiosk | None. Reading help (text size, read aloud) at the top of every screen |

## 8. Public Home by phase (AUD-26)

PUB-01 has one hero whose headline is the page `h1`, with **one** primary action that follows the phase and the signed-in student's status; below it, turnout or coming dates, one list of other tasks, and news. No quick-links tiles. Exact wording is in the screen.

| Phase | Hero is about | Primary action | Also |
|---|---|---|---|
| 1 Setup | elections coming | Read the voter guide | schedule |
| 2 Preparation | registering online | Register now (approved: ready to vote) | filing for office |
| 3 Screening | registering online | Register now | official list date |
| 4 Campaign | the candidates | See candidates (waiting: show QR; needs attention: fix) | compare, practice |
| 5 Voting | voting open until 5:00 PM | Vote now (voted all: reference; one left: finish; unregistered: vote on-site) | turnout, polling places, status |
| 6 Counting | voting closed, counting | Watch results night | timeline |
| 7 Results | results are in | See results | officials, complaint window |
| 8 Archived | thank you | See past results | officials, about |

Urgent pinned notices appear above the hero in any phase. Recovery mode replaces voting actions with "Voting is closed for now" and a status link; paper mode says voting is on paper and links to polling places.

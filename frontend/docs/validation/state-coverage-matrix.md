# State coverage matrix

Generated from `01-guidelines/screens-and-routes.md`. Tick each cell in the Figma Make preview. **L** loading (Slow network) · **E** empty (empty_lists) · **Er** error (server_down) · **NA** no access (wrong role) · **390 / 1024 / 1440** widths · **Extra** = screen-specific states from its spec.

P1 rows need every cell. P2 rows need L, E (if it lists data), Er, NA and the widths. P3 rows need Exists, Er, NA and 390 / 1440.

| ID | Screen | Tier | Exists | L | E | Er | NA | 390 | 1024 | 1440 | Extra states |
|---|---|---|---|---|---|---|---|---|---|---|---|
| PUB-01 | Home (phase-aware, §4) | P1 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] | 8 phases; signed-in variants; urgent notice; paper mode |
| PUB-02 | News list | P2 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] |  |
| PUB-03 | News post | P2 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] |  |
| PUB-04 | Schedule | P2 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] |  |
| PUB-05 | Elections list | P2 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] |  |
| PUB-06 | Election detail (positions, seats, who can vote, polling places) | P2 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] |  |
| PUB-07 | Candidates and parties | P1 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] | before official list; withdrawn badge |
| PUB-08 | Candidate profile | P2 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] | withdrawn/disqualified notice |
| PUB-09 | Party page | P2 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] | non-approved → not found |
| PUB-10 | Compare candidates (2–3) | P2 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] | mixed positions message |
| PUB-11 | Live turnout and tally | P1 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] | live tally off / on / paused / frozen |
| PUB-12 | Results (certified) | P1 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] | not published; v2 + superseded; tie |
| PUB-13 | Results reveal (results night) | P1 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] | reduced motion |
| PUB-14 | Elected officials roster | P3 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] |  |
| PUB-15 | About ELECOM | P3 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] |  |
| PUB-16 | Voter guide and FAQ | P2 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] |  |
| PUB-17 | Rules and documents | P3 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] |  |
| PUB-18 | Polling places and help desks | P3 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] |  |
| PUB-19 | Help and report a problem | P3 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] |  |
| PUB-20 | Privacy and DPO request | P3 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] |  |
| PUB-21 | Status and election timeline | P2 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] | paused status |
| PUB-22 | Practice ballot | P1 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] | practice label |
| PUB-23 | Sign in (student: ID → code) | P1 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] | locked; expired; email_down; not registered; after close |
| PUB-24 | Not found | P3 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] |  |
| STU-01 | Register step 1 (ID → email → code) | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | not on list; email in use; already activated; registration closed |
| STU-02 | Register QR / Waiting for desk check | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | approved; expired; registration closed |
| STU-03 | My status | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | needs attention; voting day; partly voted; voted |
| STU-04 | Report a problem with my info (correction) | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | open correction status |
| STU-05 | Voting event start ("You have 2 ballots today") | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | not open; not registered; paper mode; all voted; closed; paused |
| STU-06 | Position screen | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | max reached; closing banner; grace; idle warn/clear; server down |
| STU-07 | Review ballot | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | blanks warning |
| STU-08 | Checking / Recorded | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | checking; recorded; not recorded; unconfirmed (60 s) |
| STU-09 | All done | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | auto sign-out |
| STU-10 | Notices | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| STU-11 | Account and display options | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| STU-12 | File a complaint or recount request | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | window open / closed |
| STU-13 | My cases | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| CAN-01 | Before you start | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | not open; closed; already filed |
| CAN-02 | Wizard 1 of 5 · Position and party | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | autosave failed |
| CAN-03 | Wizard 2 of 5 · Profile and photo helper | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| CAN-04 | Wizard 3 of 5 · Documents | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | type/size error; upload failed |
| CAN-05 | Wizard 4–5 · Contact details, then Review and submit + receipt | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | missing items block submit; receipt |
| CAN-06 | Tracker (candidate home) | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | needs fixing; not fixed; denied; hardcopy not received; withdrawn; disqualified; official |
| CAN-07 | Fix deficiencies | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| CAN-08 | Campaign materials | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | locked after ballot lock |
| CAN-09 | Withdraw | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | before / after lock text |
| CAN-10 | Party registration | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| CAN-11 | Party dashboard (slate, watchers) | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | rejected party |
| STF-01 | Staff sign-in (password → code / backup code) | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | locked; backup code; email_down |
| STF-02 | Today | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | per phase; per role; watcher; caught up; readiness blocked; recovery |
| STF-03 | Search (Ctrl K) | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| STF-04 | Notifications | P3 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| STF-05 | Help panel and first-login tour | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| INF-01 | Elections | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| INF-02 | Election setup editor (tabs: basics, phases & dates, positions, eligibility, candidacy, voting, results) | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| INF-03 | Voting event (order, prerequisite, hours) | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| INF-04 | Filing guide and document checklist builder | P3 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| INF-05 | News list | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| INF-06 | News editor (incl. Copy for Facebook) | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| INF-07 | Pages and documents | P3 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| INF-08 | New election from previous | P3 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| CNS-01 | Candidacy dashboard (counts, slate completeness, deadlines) | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| CNS-02 | Screening queue | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | scoped; read-only after lock |
| CNS-03 | Application review (checklist, documents, notice, approve) | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | 1 of 2; approved; denied; same approver; read-only |
| CNS-04 | Hardcopy desk (scan → received) | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | missed deadline |
| CNS-05 | Parties | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| CNS-06 | Campaign materials queue (Ocular Committee, AUD-12) | P3 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| REG-01 | Voter list | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| REG-02 | Import wizard | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | issues block import; frozen |
| REG-03 | Refresh "what changed" | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| REG-04 | Desk mode | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | already approved; other college; registration closed; several emails; not found; camera blocked |
| REG-05 | Exceptions queue | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | grouped |
| REG-06 | Progress and reminders | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| REG-07 | Corrections | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | second approval after freeze |
| REG-08 | Student help (delivery status, change email) | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | bounced |
| VOT-01 | Readiness checklist and ballot lock | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | 5 of 7; 7 of 7; unlock pending; voting open (no unlock) |
| VOT-02 | Ballot preview | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| VOT-03 | Voting control (pause, extend, close, live tally switch) | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | open; paused; extended; closed; live tally pending; recovery |
| VOT-04 | Polling places and officers | P3 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| TAL-01 | Turnout monitor | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | watcher view |
| TAL-02 | Count and checks | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | voting open; passed; failed (blocked) |
| TAL-03 | Certify | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | 1 of 2; 2 of 2; same person |
| TAL-04 | Publish (now or scheduled) | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | scheduled; cancelled; published |
| TAL-05 | Ties | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | unresolved / resolved |
| TAL-06 | Result versions | P3 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| TAL-07 | ZipGrade import (paper mode) | P3 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| TAL-08 | Recount | P3 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| REC-01 | Cases | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| REC-02 | Case detail (due-process steps, offense counter) | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | threshold reached |
| REC-03 | Audit log | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | verified |
| REC-04 | Breach checklist (72 h) | P3 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | amber < 24 h; red < 6 h |
| REC-05 | Archive and retention | P3 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | blocked by open case |
| REC-06 | Handover wizard | P3 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| ADM-01 | Users | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| ADM-02 | Roles and role editor | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | each of the 7 rule errors; pending approval |
| ADM-03 | Sensitive grant approvals | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | own request blocked |
| ADM-04 | Party watchers | P3 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| ADM-05 | System health and backups (Recovery mode) | P3 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | recovery mode |
| ADM-06 | Settings (CMU email shortcut, any-desk approval) | P3 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| POL-01 | Officer sign-in and PIN unlock | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | wrong PIN |
| POL-02 | Check-in (look up, issue code, history) | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | eligible; already voted; not on list; registered online; code shown/hidden; paused; campus_down |
| POL-03 | Kiosk start (ID + on-site code) | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | wrong code; 3 tries |
| POL-04 | Kiosk ballot, recorded, auto-reset | P1 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | idle warn 2:00; clear 3:00; recorded → reset |
| POL-05 | Incident report | P2 | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |  |
| DEMO-01 | Demo controls: role switcher, phase controller, scenario toggles, reset | P1 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] | — |
| DEMO-02 | Demo inbox (last 20 codes and emails sent) | P1 | [ ] | [ ] | [ ] | [ ] | — | [ ] | [ ] | [ ] | — |

Total screens: 106 (P1 40 · P2 44 · P3 22).

Public screens have no "no access" state (they are public); student-only routes visited while signed out redirect to Sign in.

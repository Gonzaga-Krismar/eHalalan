# 05 · Business rules

Known places where the prototype does not meet a rule are in `10-open-questions.md`.

**Enforced:** FE = the frontend shows or prevents it (for usability); **BE = the server must enforce it** (for integrity). FE+BE = both. The prototype enforces every rule in `mock/rules.ts` / `mock/api/*.ts`; in production every BE rule needs a server test.

## Lifecycle and setup

| ID | Rule | Source | Enforced |
|---|---|---|---|
| BR-01 | 8 fixed phases; screens and actions depend on the current phase | DEC-10 | FE+BE |
| BR-02 | Phases advance by schedule; voting opens automatically only when readiness is 7/7, otherwise blocked with an alert | DEC-11, 14 | BE |
| BR-03 | Readiness = ballot locked · every position has a candidate (or acknowledged) · voter list frozen and counts match · officer per polling place · ≥2 certifiers · test ballot passed · email check passed | DEC-14 | BE |
| BR-04 | Ballot lock makes positions, candidates, ballot order and the voter list read-only; unlocking needs two people, only before voting | DEC-14 | BE |
| BR-05 | Elections in a voting event share Voting; it opens only when every election is ready | DEC-17 | BE |
| BR-06 | Mode is Electronic or Paper-supported per election; no mixed mode | DEC-13 | FE+BE |
| BR-07 | "New election from previous" copies structure only (positions, colleges, phase template, guide), never people, voters, candidates or results | DEC-16 | BE |
| BR-08 | Changing a past milestone requires a reason and is logged | AUD (INF-02) | FE+BE |

## Registry and registration

| ID | Rule | Source | Enforced |
|---|---|---|---|
| BR-10 | Import is preview-first and all-or-nothing; import blocked while issues remain | DEC-41 | BE |
| BR-11 | Refresh never deletes; missing students are flagged "Not in latest list" | DEC-42 | BE |
| BR-12 | No imports after the freeze; corrections only, with a second approval | DEC-42, 43 | BE |
| BR-13 | Student ID must be on the voter list to start registration | DEC-06 | BE |
| BR-14 | One approved account per student ID; pending requests never block anyone; pending expire after 7 days | DEC-23 | BE |
| BR-15 | One email = one student; email changes freely before approval (re-verify), only at the desk after | DEC-23 | BE |
| BR-16 | Approval requires the student present: QR token from their session, expires every 10 min | DEC-23 | BE |
| BR-17 | Approving one request cancels the other pending requests for that ID and alerts the officer beforehand | DEC-23 | BE (+FE warning) |
| BR-18 | Approvals are never bulk; Undo allowed for 10 s | DEC-24 | FE+BE |
| BR-19 | Desk can approve only its own college unless "Any desk can approve" is on | DEC-24 | BE |
| BR-20 | Registration closes 5:00 PM the day before voting (adjustable); after that the desk can't approve | DEC-46 | BE |
| BR-21 | Login codes: 6 digits, 10 min, 5 tries → 15-min wait, resend after 60 s, max 5/hour | AUD-13 | BE (+FE timers) |
| BR-22 | Voter searches are scoped and logged; exports need 🔒 and contain no emails | DEC-47 | BE |
| BR-23 | Eligibility per election from level, statuses, college, year | DEC-44 | BE |
| BR-24 | The freeze decides the college for shifted students | DEC-45 | BE |
| BR-25 | CMU email shortcut is off by default and needs ELECOM approval | DEC-20 | BE |

## Candidacy

| ID | Rule | Source | Enforced |
|---|---|---|---|
| BR-30 | Filing only in the filing window; one active application per person per voting event | DEC-33, AUD-18 | BE |
| BR-31 | Required documents per election/position; PDF/JPG/PNG, ≤5 MB | DEC-34 | FE+BE |
| BR-32 | "Filed" is never shown or stored as "Approved" | §10 plan | FE+BE |
| BR-33 | Approval needs `approvals_required` different approvers scoped to the election; setting 1 shows a warning | DEC-36 | BE |
| BR-34 | Denial needs a reason visible to the candidate | Q4.4 | FE+BE |
| BR-35 | Deficiency notice unlocks only the flagged items; deadline editable per notice; extensions logged; reminder 24 h before | DEC-37 | BE |
| BR-36 | Hardcopy received → Official candidate and registration approved; missed deadline → head extends or denies | DEC-35 | BE |
| BR-37 | Party membership needs the rep's confirmation; declined candidates may switch to Independent before filing closes | DEC-38 | BE |
| BR-38 | Public profile shows fixed fields only; private documents and contact details never public | DEC-39 | BE |
| BR-39 | Profile edits after approval need re-approval; everything locks at ballot lock | DEC-39 | BE |
| BR-40 | Withdraw/disqualify before lock → removed from ballot; after lock → name stays with a notice, votes flagged, ELECOM decides | DEC-40 | BE |
| BR-41 | Party reps: max 2 per party; candidates and reps can't hold staff roles | AUD-21, DEC-19 | BE |

## Voting

| ID | Rule | Source | Enforced |
|---|---|---|---|
| BR-50 | One counted ballot per student per election | §10 plan | BE (unique constraint) |
| BR-51 | Each ballot in an event is submitted separately; prerequisite order enforced if on | DEC-17 | FE+BE |
| BR-52 | "Vote for up to N"; more than N selections rejected | DEC-26 | FE+BE |
| BR-53 | Blank allowed via explicit Leave blank; review warns about blanks | DEC-25 | FE (+BE accepts blanks) |
| BR-54 | Candidate order alphabetical by surname, fixed at lock | DEC-28 | BE |
| BR-55 | Submission uses an idempotency key; repeats return the same result; retries never count as offenses | DEC-30 | BE |
| BR-56 | No success shown until the server confirms; "Checking" retries 3 s up to 60 s | DEC-30, AUD-15 | FE |
| BR-57 | Receipt reference proves participation only; never shows choices | DEC-29 | FE+BE |
| BR-58 | Ballot stores no voter, timestamp, channel, year or program | DEC-22 | BE |
| BR-59 | Grace: ballots opened (first position screen loaded) before close can be submitted until close + 10 min; new sign-ins blocked at close | DEC-31, AUD-16 | BE |
| BR-60 | Closing banners at 15 and 5 minutes before close | DEC-31 | FE |
| BR-61 | Student idle warning 13 min, clear 15 min; signed out after voting; no ballot data stored on device | DEC-65 | FE |
| BR-62 | Unregistered students can't vote online; on-site with CMU ID | DEC-06, AUD-29 | BE |
| BR-63 | On-site code: single use, 15 min, bound to student and polling place | AUD-14 | BE |
| BR-64 | Kiosk: warn 2:00, clear 3:00 and cancel code; reset 10 s after submit; no back/history; always high-contrast light | DEC-32, AUD-07 | FE (+BE cancels code) |
| BR-65 | Officer screen masks IDs, never shows votes; code shown once | DEC-32 | FE+BE |
| BR-66 | Assisted voting recorded as a count only | DEC-68 | BE |
| BR-67 | Pause / extend / close need 🔒, a reason, and appear on the public timeline | DEC-11, 58 | BE |

## Tally and results

| ID | Rule | Source | Enforced |
|---|---|---|---|
| BR-70 | No named counts before close; staff see turnout only during voting | DEC-49 | BE |
| BR-71 | Live tally: off by default; on needs Publish + second approver; shuffled labels; overall per position only; uncontested hidden; every 30 min; UNOFFICIAL label; freezes at close; can be paused; no staff screen shows the mapping | DEC-57 | BE (+FE labels) |
| BR-72 | Count only after close; checks: participation = ballots overall and per college, valid ballots, ties flagged | DEC-50 | BE |
| BR-73 | Any failed check blocks certification and opens an incident; no override | DEC-50 | BE |
| BR-74 | Certification needs N different certifiers (default 2) with 🔒; certifying doesn't publish | DEC-50 | BE |
| BR-75 | Publish now or scheduled (🔒); creates a News post and starts the protest window (24 h) | DEC-50, 53 | BE |
| BR-76 | Ties are flagged, never auto-broken; method and resolution recorded and shown publicly | DEC-51 | BE |
| BR-77 | Corrections publish a new version; old version stays visible as Superseded with reason | DEC-52 | BE |
| BR-78 | By-college vote breakdowns hidden for colleges with < 10 ballots; never by year or program | DEC-22 | BE |
| BR-79 | Percentages are share of candidate votes; blanks shown separately | AUD-35 | FE |

## Records, privacy, admin

| ID | Rule | Source | Enforced |
|---|---|---|---|
| BR-80 | Complaints/recounts within 24 h of results; reference and countdown | DEC-53 | BE |
| BR-81 | Due-process steps with editable deadlines (reason logged); never automatic disqualification; threshold message at 3rd minor offense | DEC-54 | BE |
| BR-82 | Audit log is append-only, readable, verifiable; ballots never linked | DEC-55 | BE |
| BR-83 | Retention per table (plan Q6.8); deletion needs two approvals and no open cases | DEC-56 | BE |
| BR-84 | Breach: 72-hour NPC countdown and checklist | DEC-64 | FE+BE |
| BR-85 | Privacy notice wherever personal data is collected; DPO request form | DEC-63 | FE |
| BR-86 | Staff: password ≥12 + emailed code / backup code; lock 15 min after 5 failures; idle sign-out 30 min; new-device alert; re-confirm before 🔒 | DEC-60, AUD-22 | BE |
| BR-87 | Email outage: students directed on-site; staff trusted sessions and backup codes | DEC-59 | FE+BE |
| BR-88 | Recovery mode after restore: voting closed until reconciliation passes and two people reopen | DEC-61 | BE |
| BR-89 | Rate limits per ID, device, network, email; bot check only when suspicious; spike alert on Today | DEC-62 | BE |
| BR-90 | Custom roles obey the 7 safety rules | DEC-19 | BE (+FE inline errors) |
| BR-91 | Demo mode tools exist only when `DEMO_MODE=true`; every demo clock move is audited; server rules still apply | DEC-09, 12 | BE |

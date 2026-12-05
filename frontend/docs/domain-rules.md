# Domain rules (what the UI must enforce or simulate)

Source: `FRONTEND_IMPLEMENTATION_PLAN.md` (decisions DEC-xx) and `00-audit/AUDIT.md` (interim rules AUD-xx). In the prototype, `mock/api.ts` enforces these rules so that the screens behave like the real backend would.

## 1. Roles

A person signs in once. What they see depends on their **role** (staff) or **capabilities** (student). The Demo bar can switch between the seeded people below.

| Role | Surface | Can | Can never | Seed person |
|---|---|---|---|---|
| Public visitor | Public site | Read published pages and certified results | See drafts, registry data, staff pages | — |
| Student (voter) | Public + Student portal | Register, see My status, report a correction, vote, file complaints, file candidacy | See other students' data | Lea Santos (21-1-04834, College C, registers online) · Juan Dela Cruz (21-1-07734, at the desk, duplicate attempt) · Kim Navarro (23-1-02158, never registered, walk-in voter) |
| · with **Candidate** capability (AUD-10) | Student portal | File and track an application, fix deficiencies, submit materials, withdraw | Hold any staff role | Carlo Mendoza (SSC President, Party Alpha; "Candidate A" on the images) |
| · with **Party Rep** capability (AUD-10, up to 2 per party, AUD-21) | Student portal | Register the party, confirm the slate, name watchers | File for others; hold staff roles | Bea Villanueva (Party Alpha rep) |
| Party watcher (AUD-06) | Staff console, read-only | See the turnout monitor and public timeline; witness certification | See voters, ballots, drafts, any write action | Paolo Cruz (Party Beta watcher) |
| Polling Place Officer | Officer layout | Look up voters (masked), issue and cancel on-site codes, report incidents, lock screen | See ballots or tallies; override eligibility | Jun T. (College C polling place) |
| College Electoral Representative | Staff console, **own college only** | Desk mode, exceptions, college corrections, college progress, college candidacy screening | Act outside their college | Ana P. (College C head) · Rina V. (College C desk) |
| ELECOM Officer + capabilities | Staff console | Per capability (§2) | Results-affecting actions alone (two-person rule) | Maria Reyes (SSC head, Chief Commissioner) · Jose C. (Head, Canvassing) · Lito F. (SSC screener) · Carmen D. (College F head) |
| System Administrator | Staff console (Admin) | Users, roles editor, backups, system health | Any electoral 🔒 permission; any voter–ballot link | Rico B. |
| Custom role | Staff console | Ticked permissions within a scope | Break the 7 safety rules (§3) | e.g. "Volunteer polling officer" |

## 2. Permissions

Seven modules × three levels. A scope is **University** or **one college**.

| Module | View | Manage | Approve |
|---|---|---|---|
| Info | See setup, news drafts | Edit setup, news, pages, guide | Publish news; 🔒 start preparation |
| Candidacy | See applications | Screen, send deficiency notices, hardcopy desk, materials | Final approve or deny (counts toward the required approvals) |
| Voter Registry | Search voters (logged) | Import, refresh, corrections, reminders, exceptions | 🔒 Approve activations; second approval after freeze; 🔒 Export voter data |
| Voting | See readiness and status | Lock ballot, polling places, officers | 🔒 Control voting (pause, extend, close); unlock (two people) |
| Tally | See turnout | Run checks, ZipGrade import, tie records | 🔒 Certify results; 🔒 Publish results |
| Records | See cases | Handle cases, breach checklist | Decide cases; two-person deletion |
| Admin | See users | Users, party watchers | 🔒 Manage roles |

🔒 = sensitive. These need the 6-digit re-confirm code before running (DEC-60). In the demo the code appears in the Demo inbox.

**Two-person actions:** certify (default 2 approvers), publish, unlock the ballot, turn on the live tally, reopen after recovery, delete data, grant a 🔒 permission, correction after freeze. The first person starts it; the screen shows "Waiting for a second approver" and who can approve; a **different** person finishes it.

## 3. Custom role safety rules (DEC-19)

1. Nobody can edit their own roles.
2. Granting a 🔒 permission needs approval from an ELECOM head.
3. A System Administrator can never hold electoral 🔒 permissions.
4. Students with Candidate or Party Rep capability can never hold staff roles.
5. At least two people must hold Certify. The editor blocks removing the second-last one.
6. Roles expire with the ELECOM term (seed: May 31, 2027).
7. Every change is logged.

The role editor shows a broken rule inline, in red, and disables Save.

## 4. Shared status words (use exactly these)

**Election phases (DEC-10).** 1 Setup · 2 Preparation · 3 Screening · 4 Campaign · 5 Voting · 6 Counting and certification · 7 Results and protest period · 8 Archived.
Milestones in the seed: filing Apr 1–7 · official list Apr 9 · voter list freeze Apr 22 · ballot lock Apr 24 · miting de avance Apr 26 · registration closes Apr 28 · voting Apr 29, 8:00 AM–5:00 PM · results 9:00 PM · protest window 24 h · proclamation May 3.

**Registration (activation, DEC-24).**

| Key | Student sees | Staff sees | Pill |
|---|---|---|---|
| `not_started` | Register to vote online | Not started | Closed (grey) |
| `waiting` | Almost done: show this QR code and your CMU ID at your college desk | Waiting | Waiting |
| `approved` | You're ready to vote online | Approved | Ready |
| `needs_attention` | A plain reason + what to do ("Your email bounced. Fix it here.") | Needs attention | Problem |

**Candidacy tracker (DEC-33).** Filed → Under review → Approved → Hardcopy submitted → Official candidate. Side states: **Needs fixing** (amber, with fix-by date) · **Not fixed** · **Denied** (with reason) · **Hardcopy not received** · **Withdrawn** · **Disqualified**. A draft is "Draft · not filed". Never show "Filed" as "Approved".

**Document status.** Missing · Uploaded · Needs fixing · Accepted.

**Party.** Draft · Pending ELECOM approval · Approved · Rejected. Slate member: Waiting for party · Confirmed · Declined.

**Ballot (per student, per election).** Not yet voted · Checking · Voted ✓ (with reference). A student never sees "failed": only "Not recorded, please submit again" when the server says so.

**Result.** Draft · Checks failed · Ready to certify · Certified (1 of 2 · 2 of 2) · Scheduled · Published · Superseded (v1) / Current (v2).

**Case.** Received → Notice sent → Explanation received → Hearing → Decision · Closed.

**Correction.** Submitted → Reviewed at desk → (after freeze) Second approval → Applied / Rejected with reason.

## 5. Registration and sign-in rules

- **Step 1 online:** student ID (format `NN-N-NNNNN`) must be on the voter list → any email → 6-digit code → QR screen.
- **Codes (AUD-13):** 6 digits, valid 10 min, 5 wrong tries then a 15-minute wait, Resend after 60 s, max 5 per hour.
- **Duplicates (DEC-23):** pending requests never block anyone; one email = one student; an already-approved ID is blocked with "This student ID is already activated. If this wasn't you, visit your college desk." Approving one request cancels the other pending requests for that ID and shows "Another email also tried to activate this ID". Pending requests expire after 7 days.
- **QR:** comes from the student's session, refreshes every 10 minutes, has a 6-character fallback code under it (seed: K7Q-4PX).
- **Email can be changed freely before approval** (re-verify). After approval only the desk can change it.
- **Not on the list (AUD-17):** "We can't find this ID on the voter list. Visit your college desk to fix it." The desk files a correction.
- **Registration closes** the day before voting (Apr 28). After that, the desk shows "Registration is closed. This student can vote on-site on election day."
- **Approvals are never bulk.** Desk approval has a 10-second Undo. Other college: "This student belongs to College B. Send them to the College B desk." unless "Any desk can approve" is on.
- **CMU email shortcut** (DEC-20) is a setting, **off by default**. The prototype shows the toggle and its effect but leaves it off.
- **Staff sign-in (AUD-22):** email + password (12+ chars) → emailed 6-digit code, or a backup code. Lock for 15 min after 5 failures. Idle sign-out after 30 min.
- **Officer:** staff sign-in on a trusted device, then a 6-digit PIN to unlock the screen.

## 6. Ballot and voting rules

- **Voting event (DEC-17):** one sign-in, "You have N ballots today", ballots in configured order (seed: SSC → own college election), prerequisite on (SSC first), each ballot submitted separately, each can be skipped and finished later before close.
- **Eligibility (DEC-44):** SSC = enrolled undergraduates, all colleges. College election = that college. Lea (College C) gets **2 ballots**: SSC (8 positions: 7 executive + College C councilor) and College C (Governor, Representatives up to 3). College F voters get SSC + College F, whose ballot ends with a **Yes/No question** (the College F Constitution).
- **Positions:** one per screen (DEC-27), "Position 3 of 8", "Vote for up to N" with a counter "2 of 3 chosen"; extra cards lock at the max (DEC-26). An explicit **Leave blank** card (DEC-25). Candidates sorted alphabetically by surname (DEC-28).
- **Review** lists every position with **Change**, and warns "You left 2 positions blank. You can still change this."
- **Submit** opens a confirm dialog: "Submit your SSC ballot? You can't change it after this."
- **Checking (DEC-30, AUD-15):** the client makes an idempotency key per ballot. Show "Checking your vote…" and poll every 3 s for up to 60 s. Outcomes: **Recorded ✓** · **Not recorded, please submit again** (only when the server says so) · after 60 s: "We couldn't confirm yet. Don't submit again." + **Check again**. Retries never count as an offense.
- **Recorded screen (DEC-29):** "Your vote was recorded at 10:42 AM. Reference 7KQ-4P2-XM. Your choices are secret and are not shown here." Never show choices. After the last ballot: "All done", then sign out automatically.
- **Closing (DEC-31, AUD-16):** banners at 15 and 5 minutes before close. A ballot counts as opened once the first position screen loads before 5:00 PM; it may be submitted until 5:10 PM. New sign-ins are blocked at 5:00.
- **Idle (DEC-65):** warning at 13 minutes, cleared at 15.
- **Ballot memory (rule 10):** selections live only in component state. Leaving the flow or a refresh clears them.
- **Unregistered student online (AUD-29):** "You haven't finished registering, so you can't vote online. Go to your college polling place with your CMU ID. It takes about 2 minutes."
- **Paper-supported mode (DEC-13):** Vote pages say "Voting is held on paper at your college polling place." and the ballot screens are hidden.

## 7. Polling place and kiosk (DEC-32, AUD-07)

- Officer tablet: student IDs masked (`21-1-•••34`), look-up by scan or typed ID → eligible / already voted / not on list.
- **On-site code (AUD-14):** single use, valid 15 min, bound to that student and polling place, shown once in large digits (seed 482 913). Officer can cancel and reissue (logged). Optional **Assisted voting** tick (count only).
- Kiosk: student ID + on-site code → ballots → Recorded → **auto-reset after 10 s**. Idle: "Are you still voting?" at **2:00**, clear at **3:00**; the code is cancelled and the officer must reissue. No back button, no history, no browser chrome. High-contrast light theme always. Text-size buttons A / A+ / A++ and **Read aloud** (Web Speech API, AUD-11).
- Single-device setup: "Hand to voter" locks the officer session; it returns only with the officer's PIN.

## 8. Live tally (DEC-57, AUD-05)

A per-election setting, **off by default**. Turning it on needs 🔒 Publish + a second approver.
When on: labels Candidate 1, 2, 3 shuffled per position (never alphabetical), overall numbers only, uncontested positions hidden, updates every 30 minutes with "Last updated 2:30 PM", big **UNOFFICIAL · Live tally · Not certified** label, freezes at close, ELECOM can pause. **No staff screen ever shows which label is which candidate.**
When off: `/live` shows turnout only (counter, by college, zero report, timeline).

## 9. Secrecy and privacy

- Nobody sees named counts before voting closes (DEC-49). Staff during voting see turnout only, refreshed every 30 s.
- Ballots carry no timestamp, year level or program (DEC-22). Vote breakdowns by college are hidden when a college has fewer than 10 ballots.
- No public voter list. Officers see only what the task needs; every search is logged. Exports need 🔒 Export voter data and contain no emails (DEC-47).
- Candidate contact details and private documents are visible only to staff scoped to that election.
- Privacy notice (3 lines + link) wherever personal data is collected (DEC-63).

## 10. Candidacy rules

- One active application per person per voting event (AUD-18). Withdraw and refile before the deadline is allowed.
- Wizard, 5 steps ("3 of 5"): Position and party → Profile and photo → Documents → Contact details (for ELECOM only) → Review and submit. Autosave ("Saved just now"). Receipt: "Filed (not yet approved). Reference COC-2027-0142."
- SSC documents (Art. IV §5): COC with 2x2 photo · Good Moral · Grade slip · COR · CV · General Plan of Action. PDF, JPG or PNG, **up to 5 MB each** (the filing image says 10 MB; 5 MB is the rule, AUD-35).
- Screening: screener ticks checklist, either recommends or sends a deficiency notice (ticks items, note, fix-by date, default 2 days). Approval needs the configured number of approvers (SSC default 2). Denial needs a written reason the candidate sees.
- After approval: "Approved online. Submit your hardcopy by Apr 9, 5:00 PM at the ELECOM Office, Student Center, Room 2." Hardcopy desk scans the QR → **Official candidate** and voter activation approved at the same time.
- Party: candidate picks a party → party rep confirms or declines → if declined, candidate may switch to Independent before the filing deadline.
- Public profile fields are fixed (photo, name, position, party, college, year, bio up to 300 words, platform, approved materials). Edits after approval need re-approval. Everything locks at ballot lock.
- After ballot lock, a withdrawn or disqualified name stays on the ballot with a notice (DEC-40).

## 11. Counting to results (DEC-50 to 53)

Close (incl. grace) → automatic count → checks (participation = ballots overall and per college; all ballots valid; ties flagged) → draft canvass report → certify (2 approvers, re-confirm code, watchers can be marked present) → publish now or schedule → public Results reveal + auto News post + 24 h protest window.
- **A failed check blocks certification.** Show which election and college, open an incident, and offer **no override**.
- **Ties:** flagged "Tie — ELECOM decides"; method per election (ELECOM decides · draw lots · run-off); public note "Tie resolved by drawing of lots on May 1".
- **Corrections:** published as Version 2; Version 1 stays visible as "Superseded" with the reason.
- **Recount:** re-run from stored ballots; result "Matches the certified report" or a list of differences.
- **ZipGrade CSV (paper mode, AUD-20):** columns `college_code, position_code, candidate_code, votes, blank_votes`.

## 12. Failures (DEC-58 to 62)

| Situation | Behaviour |
|---|---|
| Server down | Calm full-screen "Voting is temporarily unavailable. Your vote is not lost if you hadn't submitted. Please try again in a few minutes." Auto-retry every 10 s. |
| Campus internet down | ELECOM pauses on-site voting with a reason, later extends by the outage length; public timeline shows it |
| Email service down | Students: "Email codes are delayed. You can vote at your college polling place now." Staff: trusted session or backup code |
| Restore from backup | Recovery mode: voting closed until reconciliation passes and two people reopen it |
| Spike of fake requests | Today page alert "College C: 14 duplicate attempts today." |
| Personal data breach | Breach checklist with a 72-hour countdown |

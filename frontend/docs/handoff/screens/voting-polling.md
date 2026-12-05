# Voting control and polling screens (FR-20–30, staff and polling side)

### VOT-01 Readiness and ballot lock · `/console/voting/readiness` · P1
- **Purpose:** turn "are we ready?" into a visible checklist (DEC-14).
- **Actors / permission:** opens with Voting · View. Lock, test election, email check: Voting · Manage. Unlock (request, approve, cancel): Voting · Approve + Control voting, not college-scoped.
- **Elements, in order:** one headline ("2 checks left before voting") with a small progress bar → waiting unlock request (needs attention) → **To do** group → **Done** group (7 checks in all, each with detail and, where the viewer can open the target, one Fix / View link) → ballot lock text and **Request unlock**, only once the ballot is locked. Lock the ballot (confirm), Run test election and the email service check sit on their checks. "Preview ballot" appears once, on the ballot lock check. Blocked banner when voting day is near and checks are open.
- **States:** the screen says who can approve an unlock, before and after requesting, and says plainly when nobody can. View-only staff see no action buttons and are told why. Cancel request only for people who may cancel.
- **Validation:** unlock only before voting; reason ≥10 characters; second approver must differ.
- **Data / API:** `getReadiness` (items, `unlock`, `unlock_approvers`, `can`), `lockBallot`, `runTestElection`, `runEmailCheck`, `requestUnlock`, `approveUnlock`, `cancelUnlockRequest`.
- **Audit:** lock, test run, email check (pass or fail), unlock request / approval / cancel. Approvers are emailed.
- **Acceptance:**
  - Given 5 of 7 done, when the lock and test election are completed, then nothing is left under To do and Today's blocked banner disappears.
  - Given voting has opened, then no unlock action is available.
  - Given a user with Voting · View only, then the page opens, with no action buttons.
  - Given an unlock request, then its requester cannot approve it; approving unlocks and puts the test election back under To do.

### VOT-02 Ballot preview · `/console/voting/preview/:electionId` · P2
- **Actors:** Voting · View; college staff see only their own college election.
- **Elements:** eyebrow plus one sentence (preview only, locked or not, way back). Two views: **As voters see it** (shared ballot component; no Back on the first position) and **All names** (every position and name in ballot order, for proofreading before the lock). Election, college and position choice in a side column; below 1024 px behind one **Change** button.
- **Data / API:** `getBallotPreview({ election_id, college_id? })`.
- **Acceptance:** candidate order equals alphabetical by surname; the page never claims a locked order before the ballot is locked.

### VOT-03 Voting control · `/console/voting/control` · P1
- **Purpose:** the only place to pause, resume, extend or close, always with a reason (DEC-11, 58).
- **Actors / permission:** opens with Voting · View. Window actions: Voting · Approve + Control voting, not college-scoped. Live tally: the Publish permission, and a second person to turn it on. Actions the viewer cannot take are **not shown** (no disabled buttons); one line names the permission needed.
- **Elements, in order:** status sentence with closing time and turnout → **Reopen voting** (recovery mode only) → **Needs attention** (paused rows with Resume; an approval waiting for this person) → All voting → one row per college on-site, opened to act (Pause / Resume / Extend; **Close early** last and quiet) → live tally (request, approve, cancel request, pause, resume, switch off) → **Reports and changes** (zero report, closing report, history; Audit log link only with Records access).
- **Reopen after recovery (two people):** both need Voting · Approve + Control voting for the whole election. The first gives a reason and re-confirm code ("Start reopening"; only after reconciliation has passed), a **different** person approves with their code; the requester or another controller may cancel. Shows who asked, why, who can approve, or that nobody can. Only during the voting stage. Approvers are emailed; each step goes to the audit log and public timeline.
- **Validation:** reason ≥10 characters; extend 5–120 minutes (30 prefilled); confirm step states the consequence; 🔒 re-confirm code for every action.
- **States:** not open · open · paused (scope, since, reason, by; "Paused with all voting" when inherited) · extended · closed · closed early (one place) · recovery mode (no window or tally controls, only reopening).
- **Data / API:** `getVotingControl`, `pauseVoting`, `resumeVoting`, `extendVoting`, `closeVoting` (all `{ scope: 'all' | college_id, reason, minutes? }`), `setLiveTally`, `cancelLiveTallyRequest`, `pauseLiveTally`, `requestReopen`, `approveReopen`, `cancelReopenRequest`.
- **Audit + public timeline:** every action. A full pause also refuses online ballots; a college pause stops on-site only.
- **Acceptance:**
  - Given Maria pauses College C on-site with reason "Campus internet down", then online voting stays open, the kiosk shows a paused screen, and PUB-21 lists the pause.
  - Given All voting is paused, then online ballot submission is refused too.
  - Given live tally On requested by Maria, then it waits for a second approver until a different person with Publish approves.
  - Given recovery mode, then every window control, tally control and on-site code is refused (423 `recovery`).
  - Given a reopen request, then its requester cannot approve it (409 `same_person`); a second controller's approval ends recovery mode.

### VOT-04 Polling places and officers · `/console/voting/polling-places` · P3
- **Actors:** Voting · Manage (college-scoped for assign / remove).
- **Elements:** summary heading saying whether anything is needed; one list (place, officers, kiosks, voters; phone: labelled rows), places without an officer first. Officers are added and removed inside a place's dialog; removing asks first.
- **Validation:** candidates and party representatives cannot be officers; a person from another college is refused.
- **Data / API:** `getPollingPlaces`, `assignOfficer`, `removeOfficer`. Feeds the readiness check "every polling place has an officer".

### POL-01 Officer sign-in and PIN · `/polling/signin` · P1
- Staff sign-in on the trusted tablet, then a 6-digit PIN to set or enter; unlocks after Lock screen or Hand to voter. The Unlock button stays active and says "Type all 6 digits" if pressed early; tries left appear only after a wrong PIN.
- **Validation:** weak PINs (one repeated digit, 123456) refused.
- **Data / API:** `getOfficerState`, `officerUnlock`, `setOfficerPin`, `lockOfficerScreen`, `staffSignIn`, `verifyStaffCode`, `signOut`.
- **Acceptance:** 5 wrong PINs require a full sign-in again.

### POL-02 Check-in · `/polling` · P1
- **Purpose:** let walk-in voters vote without exposing anyone's choices (DEC-32).
- **Actors:** polling officer, or Voting · View in a college scope.
- **Elements, one step at a time:** **Step 1 of 3, find the student** (ID field first on the page, or scan) → **Step 2, check it's them** (name, college, year; "compare their face with their CMU ID"; a verdict heading such as "Eligible to vote" with facts as plain rows; Assisted voting switch; Give on-site code) → **Step 3, give the code** (large code, the kiosk to go to, expiry; hides after 20 s, Show again; Cancel code with reason; Hand to voter; Next voter). Voting status is a plain line, not a pill. A "This polling place" region holds kiosks, recent check-ins and Hand to voter; Lock screen and Incident are in the officer header.
- **Validation:** one active code per student; not already voted in all eligible elections; cancel reason ≥4 characters. The student on the desk is kept if the officer visits the incident form.
- **States:** results `eligible` · `registered_online` (may still get a code) · `already_voted` · `not_on_list` · `other_college` · `not_eligible`; paused or closed here (no codes) · campus network down (look-up fails, retry) · code expired.
- **Data / API:** `getOfficerBoard`, `lookupVoter`, `getOnsiteCode`, `issueOnsiteCode`, `cancelOnsiteCode`, `handToVoter`, `officerDesk`.
- **Audit:** every look-up, code issued / cancelled (masked ID), assisted flag.
- **Acceptance:**
  - Given Kim (not registered, eligible), when Jun gives a code, then 482 913 shows in large digits with its expiry (15 min) and the student ID is masked.
  - Given a student who already voted in all ballots, then the result says "Already voted" with no further details and no code button.

### POL-03 Kiosk start · `/kiosk` · P1
- **Elements:** place name; reading help at the top of every kiosk screen (text size **A / A+ / A++**, Read aloud; high contrast is always on, so there is no button for it); step words "Sign in · Choose · Submit"; Student ID (helper "The number printed on your CMU ID") and on-site code; connection status. The page states the real clearing time.
- **States:** loading ("Getting the kiosk ready") · paused · not open / closed · wrong or expired code with tries left · 3 wrong → "ask the officer" (a new code unlocks it) · "This ballot was cleared. Ask the officer for a new code." · handed over from the officer tablet · campus network down · recovery mode.
- **Data / API:** `getKioskState` (includes `timers`), `kioskStart`.
- **Acceptance:** the kiosk never shows any previous voter's ID after reset.

### POL-04 Kiosk ballot and reset · `/kiosk/ballot` · P1
- **Elements:** overview ("You have 2 ballots", rows marked Now / Next / Done, one button to open the current one; says positions may be left blank and nothing is sent before review) → shared ballot position and review screens (see `student.md`) with kiosk sizing → recorded. **Finish without it** asks first, names the ballot, and says a new code is needed to vote on it later.
- **States:** never optimistic ("Checking your vote…" until confirmed); idle warning at 2:00 (60 s countdown), cleared at 3:00 and code cancelled; after recording, reset after 10 s ("Finish now" ends sooner). Ballot steps live in memory, not the URL, so Back cannot reopen a ballot.
- **Data / API:** `getKioskState`, `kioskOpenBallot`, `getBallotContent`, `kioskSubmitBallot` (idempotency key), `getKioskSubmissionStatus`, `kioskClear`, `kioskFinish`.
- **Acceptance:**
  - Given no interaction for 3:00, then the ballot is cleared, the code is cancelled, and POL-03 says "This ballot was cleared. Ask the officer for a new code."
  - Given a recorded ballot, when 10 s pass, then POL-03 shows empty fields and browser Back does not return to the ballot.

### POL-05 Incident report · `/polling/incident` · P2
- "Back to check-in" above the title. Type, description (≥10 characters; privacy warning as its helper text), time (prefilled with now; not in the future) → reference; appears in REC-01. Below: one line when there are no reports, otherwise the three newest with "Show all".
- **Data / API:** `reportIncident`, `listPlaceIncidents`.

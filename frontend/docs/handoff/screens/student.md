# Student screens (Registry FR-13–19 student side, Voting FR-20–30)

Layout: StudentLayout (BareLayout for PUB-23). Actor: student on the voter list. Inside a ballot (STU-06–09, PUB-22) the nav pill is hidden. Pattern: one "what now" region first, then related facts as rows; on desktop the task is left, help and reference right; unavailable things say why in words instead of greying out.

**Help and accessibility** (no sign-in needed) is on sign in, registration, the voting page, the QR page and as "Help" in the ballot header, including practice. It offers Larger text and states only what already exists.

---

### PUB-23 Sign in · `/signin` · P1
- **Elements:** "Step 1 of 2": student ID (auto-dash `NN-N-NNNNN`) → Send code. Step 2: six code boxes (paste fills, signs in on the sixth digit, said in advance), masked email, "It works for 10 minutes.", resend timer, "Didn't get a code?" (only on this step). Register link under the form; home on its own line. Prototype only: one "Demo: sign in as" disclosure.
- **Validation:** ID format; AUD-13 limits (10 min, 5 tries → 15-min wait, resend 60 s, 5/hour).
- **States:** not registered (link to STU-01) · locked (countdown) · wrong code with tries left · expired code · email down.
- **Data / API:** `requestStudentCode`, `verifyStudentCode`, `resendCode`.
- **Acceptance:**
  - Given a registered student and the correct code, then they land on My status.
  - Given 5 wrong codes, then input is disabled with the wait time.
  - Given Resend was just used, then it is disabled with a countdown.

### STU-01 Register step 1 · `/register` · P1
- **Elements:** "Step 1 of 2 · Online, about 1 minute"; one question per view (student ID → email with privacy notice → code); "What you need" list (beside on desktop); "Wrong email? Change it"; code help. No progress bar.
- **Validation:** BR-13 not on list · BR-15 email in use · BR-14 already activated.
- **States:** registration closed (voting phase on): vote on-site with CMU ID · CMU email shortcut on → straight to Ready.
- **Data / API:** `startActivation`, `verifyActivationCode`, `changeActivationEmail`, `resendCode`.
- **Acceptance:**
  - Given ID 21-1-04834 and a fresh email, when the code is verified, then STU-02 shows the QR.
  - Given an ID already approved, then "already activated" and no request.
  - Given another student's ID with a new email, then a pending request is created and the real student is not blocked (BR-14).

### STU-02 Register QR / Waiting · `/register/qr` · P1
- **Elements:** one tile: QR (refresh 10 min with countdown), short code as its text alternative, then desk place, hours, "bring your CMU ID" (QR left, details right on desktop). Save and Share are text actions; install prompt is one quiet row.
- **States:** not started (one sentence and a button) · waiting · approved (moves to My status) · registration closed or voting phase onward: no QR, go to the polling place · request expired.
- **Data / API:** `getMyQr`, `getMyStatus` (polled so desk approval updates the screen).
- **Acceptance:** Given the desk approves Lea while this is open, then it changes to ready and announces it (aria-live).

### STU-03 My status · `/me` · P1
- **Elements:** the `h1` is the answer to "can I vote?", inside the one hero with the one next action (Show my QR appears only there). Then ballots (status per ballot, reference), then "Your voter record" (list entry, registration, key dates, correction link, practice).
- **States:** waiting · needs attention · ready · voting day: unapproved students are sent to their polling place · partly voted · all voted · after close (from the ballot window, not only the phase).
- **Data / API:** `getMyStatus`, `getMyBallots`.
- **Acceptance:** Given Lea at Voting · 1:30 PM, then both ballots show as voted with their references.

### STU-04 Correction · `/me/correction` · P2
- **Elements:** type radios, details, "What the voter list says now" beside the form, "What happens next", Cancel link. Errors sit next to their field.
- **Validation:** type required; details ≥10 characters; one open request at a time (form replaced by its status and reason).
- **Data / API:** `getMyCorrection`, `submitCorrection`, `getMyStatus`.

### STU-05 Voting event start · `/vote` (open to anyone) · P1
- **Elements:** first, whether you can vote; "You have 2 ballots today" / "1 ballot left"; one ordered list in one tile, a prerequisite-locked row reads "Opens after ballot 1" (no disabled button); one primary (Start ballot, or Register while that blocks voting); "How voting works" beside; practice link.
- **States:** signed out (sentence follows the phase; sign in) · not open · not registered (AUD-29) · paper mode · paused for all voting · closed · all voted. With the prerequisite off, any ballot can start.
- **Data / API:** `getMyBallots` (includes `voting`, `paused`, `prerequisite_first`, `grace_minutes`, `paper`).

### STU-06 Position screen · `/vote/:electionId/:positionIndex` · P1
- **Elements:** header with election, "Ballot 1 of 2", **Help** and **Exit** (confirm: choices are cleared); "Position n of N" bar; title; "Vote for 1 / up to N"; candidate cards in surname order, "View platform of …" inside each card; Leave blank card; **sticky bottom bar** with what you chose or the counter, Back, and Next. Circle marks = choose one; square = choose several.
- **Behaviour:** one-seat positions **switch** the choice on tap (radio behaviour). At the limit on multi-seat, names stay at full strength; only the mark shows the lock, with "Unselect one to choose another." Skip is a quiet button until a choice or Leave blank is made, then Next is primary. From Review only "Back to review". Yes / No: question + Yes / No / Leave blank.
- **States:** closing and grace banners ("Voting has closed. You can still submit this ballot until …") · idle warning at 13 min with "Keep voting", cleared at 15 · already recorded (reference shown) · server down · candidate notice after lock.
- **Data / API:** `openBallot`, `getBallotContent`; selections in memory only (BR-61), forgotten when the signed-in person changes.
- **Acceptance:**
  - Given 3 of 3 representatives chosen, when a 4th is tapped, then nothing changes and the sentence is announced.
  - Given a refresh, then selections are gone.

### STU-07 Review · `/vote/:electionId/review` · P1
- **Elements:** compact rows per position; blanks marked with icon and "Left blank" in the warning colour; "you can choose 1 more"; "Nothing is sent until you press Submit"; Change per position; "Last step" and Exit; Submit → confirm that counts chosen and blank.
- **Acceptance:** after a ballot is recorded, browser Back shows "already recorded" with the reference (or Checking), never an empty ballot with Submit.

### STU-08 Checking / Recorded · `/vote/:electionId/submitted` · P1
- **Elements:** Checking (keep this page open; you can't vote twice) → Recorded (large reference, time, ballot progress, Next ballot, "Do the other ballot later") / Not recorded (submit again, check my choices first, help) / Unconfirmed after 60 s (Check again, do not submit again, help).
- **States:** after a refresh: ask the server; show the reference if recorded, otherwise say how to check. Never state what the page does not know.
- **Data / API:** `submitBallot` (idempotency key reused on retries) → `getSubmissionStatus` (polling), `getMyBallots`.
- **Acceptance:**
  - Given lost_response, then "Checking your vote…" until recorded; one participation only.
  - Given confirm_timeout, then after 60 s "We couldn't confirm yet. Don't submit again." and no Submit.

### STU-09 All done · `/vote/done` · P1
- Title follows the records: **All done** · "1 of 2 ballots recorded" · "You haven't voted yet". References listed; also emailed. Only when **every** ballot is recorded: 10 s countdown (announced once) then sign out, with "Sign out now" as primary. The countdown cannot be paused (owner decision pending).
- **Acceptance:** with one ballot unrecorded there is no automatic sign-out and no "All done".

### STU-10 Notices · `/me/notices` · P2
One list; unread bold with a dot and "New"; quiet "Mark all as read". `listMyNotices`, `markMyNoticeRead`.

### STU-11 Account and display · `/me/account` · P2
Masked email with the change rule under it; theme Light / Dark / Device; Larger text ("Makes everything 20% bigger"; prototype page zoom, **use rem sizes in the build**); Sign out as the button, Sign out of all devices as a quiet destructive row (confirm).

### STU-12 New case: see `records-admin.md`.

### STU-13 My cases · `/me/cases` · P2
One list, next step and date standing out; the header button appears only when there is a list (empty state has the action). `listMyCases`. The respondent explanation form is **not built** (the API accepts `advanceCase({ id, explanation })`); see open questions.

### PUB-22 Practice ballot · `/practice` · P1
Same components and steps as STU-06–08, including a short Checking step; full-width "PRACTICE · not counted" strip on every step; Exit in the ballot header; ends "Nothing from this practice was counted or saved". `practiceBallot` (no store change). **Acceptance:** turnout, participations and audit are unchanged.

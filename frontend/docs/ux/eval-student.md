# Heuristic evaluation: student portal, ballot, candidacy and party (Dec 4)

Scope: STU-01 to STU-13, PUB-22, PUB-23, CAN-01 to CAN-11, and the shared ballot pieces.

Evidence: the audit screenshots and `report-*.json` in `%TEMP%/ehalalan-shots/audit`, extra before-state screenshots in `%TEMP%/ehalalan-shots/redesign-student/before` (voting day, review, recorded, locked cards, fix state, rejected party), and the source code (marked "code" where no screenshot shows it). The audit found no sideways overflow and one `h1` on every screen.

Severity: **Critical** can cost or distort a vote, or states something false. **High** blocks or misleads the main task. **Medium** slows or confuses. **Low** polish.

## Patterns that repeat across screens

| Pattern | Rule broken | Redesign answer |
|---|---|---|
| Many tiles of equal weight, one tile per fact | Hierarchy, common region, cognitive load (UX rules 3) | One "what now" region first, then related facts as rows in one tile |
| Main task or main button below the first screen | Content before controls (UX rules 1) | Next task at the top, or a sticky action bar in long steps |
| A narrow column with half the desktop empty | Responsive on purpose (UX rules 6) | Task on the left, reference and help on the right at 1024 px and up |
| Greyed or disabled controls with no reason | Nielsen 1 and 9 | Say what is missing in words, and offer the step that fixes it |
| The same message two or three times | Nielsen 8, Prägnanz | Say it once, in the most useful place |

## STU-01 Register step 1

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| "1 of 3" bar has no step names, and STU-02 then says "Step 2 of 2". Two counting systems | Nielsen 4 consistency, Nielsen 1 | Medium | Eyebrow "Step 1 of 2 · Online"; bar labelled with the sub-step name | A first-time user knows there are two parts and where they are | Fixed: the bar is gone; each part has a plain heading under "Step 1 of 2" |
| Nothing tells the student what to prepare or that a desk visit follows, beyond one sentence | Nielsen 6 recognition, user-centred design | Medium | "What you need" list beside the form (below it on phone) | Avoids stopping half way | Fixed |
| 1440: one small card in the middle, the rest empty | UX rules 6 | Low | Two columns on desktop | Uses the width for help, not decoration | Fixed |

## STU-02 Register QR

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| Waiting: pill, QR, two tinted buttons, a "next" tile, an install card with its own button and two more actions. Where to go starts below the first screen at 390 | Hick, visual hierarchy, content before controls | High | One tile: QR, code, then place, hours and "bring your CMU ID". Save and Share become text actions; install becomes one quiet row | The task is "show this at that desk" | Fixed |
| Not started: a large card for one sentence and one button | UX rules 3 | Low | Plain text and one button | Less decoration | Fixed |
| 1440: single 600 px column | UX rules 6 | Low | QR left, desk details right | QR and directions visible together | Fixed |
| From voting day on, a student not yet approved still sees a QR code for a closed registration (code) | Nielsen 1, AUD-29 | High | Say registration is closed and offer the polling place | The QR cannot work any more | Fixed |

## STU-03 My status

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| On voting day a student who is still "Waiting" is told "Show your QR code at the desk" although registration closed on Apr 28 (code) | Nielsen 1 and 9, domain rule AUD-29 | High | From voting phase on, unapproved students are sent to their polling place | The old advice cannot work any more | Fixed |
| The `h1` is "Hi, Lea". The answer to "can I vote?" is spread over a hero, a Registration tile and a ballots tile | Visual hierarchy, Von Restorff | High | `h1` is the answer, inside the single hero, with the one next action | Answered in the first glance and first heading read aloud | Fixed |
| "Show my QR" appears twice (hero and Registration tile) | Nielsen 8, one primary action | High | Keep it only in the hero; registration becomes a row in "Your voter record" | One way to do the next step | Fixed |
| Six tiles of equal size; 1914 px tall on phone | Cognitive load, Prägnanz, common region | High | Three regions: next step, ballots, voter record with dates and links | Related facts grouped | Fixed |
| "More" repeats the Notices tab | Nielsen 8, Hick | Low | Remove the row | Fewer choices | Fixed |
| After the 5:00 PM close on voting day the hero still depends only on the phase (code) | Nielsen 1 | Medium | Use the ballot window from `getMyBallots` | Status matches reality | Fixed |

## STU-04 Correction

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| The student must remember what the list currently says about them | Nielsen 6 | Medium | Show "What the voter list says now" beside the form | Compare, don't recall | Fixed |
| "Choose what is wrong" is shown under the details box, not at the choice (code) | WCAG 3.3.1, Nielsen 9 | Medium | Separate errors, each next to its field | The fix is where the problem is | Fixed |
| No way back except the tabs; no explanation of what happens after sending | Nielsen 3 | Low | Cancel link and "What happens next" | Safe exit, clear expectation | Fixed |
| 1440: form on the left, half the page empty | UX rules 6 | Low | Two columns | Uses the width | Fixed |

## STU-05 Voting event start

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| Not open and not registered: practice is the green button; "Finish registering first" is a second box below it | Visual hierarchy, Nielsen 1 | High | Say whether you can vote first; registration is the primary action while it blocks voting | "Can I vote" before anything else | Fixed |
| A pause for all voting is not shown; the student only finds out after pressing Start (code) | Nielsen 1 and 5 | High | Add `paused` to `getMyBallots` and show a paused state | Prevents a failed start | Fixed |
| Signed-out visitors are told "Voting opens Apr 29" even after voting closed (code) | Nielsen 1 | High | Sentence follows the election phase | True status | Fixed |
| The locked ballot is a pale disabled button plus a "Locked" pill | Semantic components, WCAG 1.4.3 readability | Medium | One ordered list in one tile; the locked row says "Opens after ballot 1" in readable text | A rule is information, not a dead button | Fixed |
| If the prerequisite is off, the second ballot still shows a lock (code) | Consistency with data | Medium | Any unlocked ballot can be started | DEC-17 | Fixed |
| First-time voters get no explanation of the steps (the spec's intro is missing) | Nielsen 10, user-centred design | Medium | Short "How voting works" beside the ballots | Reduces fear and mistakes | Fixed |
| After one ballot the title still says "You have 2 ballots today" (code) | Nielsen 1 | Medium | "1 ballot left" | Progress is visible | Fixed |
| Visitor and not-open states have two green buttons or two cards for two sentences | One primary, UX rules 3 | Low | One region, one primary | Hierarchy | Fixed |

## STU-06 Position screen (and shared PositionStep)

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| "Vote for 1": after choosing, the other candidate fades to 45% and tapping them does nothing. The voter must find out they have to unselect first | Jakob (radio buttons switch), WCAG 4.1.2, electoral neutrality | Critical | One-seat positions switch the choice on tap; nobody is dimmed | Standard radio behaviour; both candidates keep equal weight | Fixed |
| Multi-seat at the limit: unchosen names fade until hard to read | WCAG 1.4.3 readability, neutrality | High | Names stay full strength; only the tick box and surface show the lock, with a sentence | The voter must still read names to swap | Fixed |
| On long lists (Representatives, 1220 px at 390) the counter scrolls away and Next is off screen | Fitts, Nielsen 1 | High | Sticky bar with what you chose, the counter, Back and Next | Status and action stay together | Fixed |
| Before anything is chosen the biggest green button is "Skip · leave blank" | Von Restorff, Nielsen 5 | High | Skip is a quiet button until a choice (or Leave blank) is made; then Next turns green | The page invites choosing, skipping stays easy | Fixed |
| No way to leave a ballot except pressing Back through every position; Back on position 1 silently discards choices (code) | Nielsen 3 and 5 | High | "Exit" in the header with a confirm that says choices are cleared | Safe, honest exit | Fixed |
| No idle warning at 13 minutes or clearing at 15 in the online flow (code, DEC-65) | Security, WCAG 2.2.1 | Medium | Warn at 13 min with "Keep voting", clear at 15 | Required state | Fixed |
| "View platform" floats between two cards and every one has the same name | Proximity, WCAG 2.4.6 | Medium | Put it inside the candidate's card, named "View platform of …" | Clear owner | Fixed |
| Radio and checkbox look the same (circles); Leave blank is a radio inside a checkbox group (code) | Similarity, WCAG 4.1.2 | Medium | Circle for choose one, square for choose several; Leave blank matches the group | Shape tells the rule | Fixed |
| The voter can't tell this is ballot 1 of 2 | Nielsen 1 | Medium | "Ballot 1 of 2" beside the election name | Progress across the whole visit | Fixed |
| Coming from Review there are two buttons that both go back to Review | Hick | Low | Only "Back to review" | One way | Fixed |
| Opening an already recorded ballot says "You can't open this ballot" and offers polling places (code) | Nielsen 9 | Medium | Say it is already recorded, with the reference | No false alarm | Fixed |
| Unsent choices stay in memory if another person signs in on the same page load (code) | Privacy, DEC-65 | High | Forget all ballot memory when the signed-in person changes | Shared phones and computers | Fixed |
| The grace period after 5:00 PM shows no banner (code) | Nielsen 1, vote.grace | Medium | "Voting has closed. You can still submit this ballot until ..." | The voter knows the real limit | Fixed |

## STU-07 Review and submit

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| After a vote is recorded, browser Back opens Review with "You left 8 positions blank" and an active Submit (code: selections are dropped, submission id kept) | Nielsen 1, never mislead about a ballot | Critical | Review shows "already recorded" with the reference, or returns to Checking | The voter must never think their ballot is empty | Fixed |
| Blank rows differ only by grey text among eight identical rows | Von Restorff, WCAG 1.4.1 | Medium | Icon plus "Left blank" in the warning colour; show "you can choose 1 more" on short multi-seat rows | Gaps are found at a glance | Fixed |
| The confirm sheet does not say what is about to be sent | Nielsen 5 | Medium | Add "1 position chosen, 7 left blank" | Last chance to notice | Fixed |
| Progress disappears and there is no exit | Nielsen 1 and 3 | Medium | Keep ballot context ("Last step") and Exit | Consistency with positions | Fixed |
| Rows are tall; eight positions need scrolling even at 1440 | Cognitive load | Low | Compact rows | More of the ballot in one view | Fixed |

## STU-08 Checking / Recorded

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| After a refresh the page says "You haven't submitted this ballot in this session" even if the vote was recorded (screenshot "Nothing to check") | Nielsen 1 and 9, DEC-30 | High | Ask the server: if recorded, show the reference; otherwise say how to check | Never state something the page doesn't know | Fixed |
| After "Recorded" the only way forward is the next ballot; "finish later" is missing | Nielsen 3, DEC-17 | High | "Do the other ballot later" link | A ballot may be skipped | Fixed |
| Time and reference are buried in a paragraph | Visual hierarchy | Medium | Reference large, time on its own row, ballot progress below | The proof is findable | Fixed |
| Not recorded: only "Submit again"; unconfirmed: only "Check again" (code) | Nielsen 9, recovery | Medium | Add "Check my choices first" and "Where to get help" | Easy recovery | Fixed |

## STU-09 All done

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| "All done. Thank you for voting" above two ballots marked "Not voted", then auto sign-out | Never optimistic success, Nielsen 1 | Critical | Title follows the records: all done, 1 of 2 recorded, or not voted yet; sign out only automatically when all are recorded | False success can cost a vote | Fixed |
| The countdown is silent to screen readers | WCAG 4.1.3, 2.2.1 | Medium | Announce once; "Sign out now" is the primary action | Not a surprise | Fixed |

## STU-10 Notices

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| One card per message, a "New" badge, a per-card button and a pill-shaped "Mark all" | Cognitive load, semantic components | Medium | One list; unread is bold with a dot and the word "New"; quiet text actions, 44 px | Reads like an inbox | Fixed |
| "Mark all as read" is 36 px high (report) | WCAG 2.5.8, Fitts | Low | 44 px text button | Easier tap | Fixed |

## STU-11 Account

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| The email rule wraps into a four-line column squeezed beside the address | Proximity, readability | Medium | Label, value, then the rule underneath | Reads in order | Fixed |
| "Sign out of all devices" is as heavy as "Sign out", in a tile of its own | Hierarchy, Von Restorff | Low | Sign out as the button, all devices as a quiet destructive row | Common path first | Fixed |
| 1440: single column, half empty | UX rules 6 | Low | Details and sign-out left, display right | Uses the width | Fixed |
| "Larger text" changes very little, because most text sizes are fixed in pixels (screenshot) | WCAG 1.4.4, user-centred design | High | Make the setting scale every size | The setting must do what it says | Fixed in `styles/theme.css` (page zoom 1.2, changed by the main session) |

## STU-12 New case

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| The 20-character minimum is only revealed as an error (code) | WCAG 3.3.2 | Medium | Say it in the helper text | Error prevention | Fixed |
| No statement of where you are or what happens after sending | Nielsen 1 and 10 | Low | "My cases" eyebrow and "After you send" steps | Expectation set | Fixed |
| A recount request may be sent with "Not about one position" | Nielsen 5 | Low | Needs an ELECOM rule | The business rule says position is optional | Not fixed: rule not specified |

## STU-13 My cases

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| Empty: two identical green "File a case" buttons | One primary, Hick | High | Header button only when there is a list | One action | Fixed |
| One tile per case with description, dates and pill all equal (code) | Hierarchy | Low | One list; next step and date stand out | Scan by status | Fixed |

## PUB-22 Practice ballot

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| "Exit practice" floats above; "Practice ballot" and a small pill compete on the next line | Proximity, hierarchy | Medium | A full-width "PRACTICE · not counted" strip; Exit in the ballot header like the real ballot | Mode is unmistakable | Fixed |
| Practice jumps from confirm straight to done; the real flow shows Checking (code) | Jakob, learnability | Medium | A short Checking step | Practice teaches the real thing | Fixed |
| Same ballot problems as STU-06 and STU-07 | as above | Critical | Fixed in the shared pieces | One component | Fixed |

## PUB-23 Sign in

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| Four demo buttons in their own card, more controls than the real form; 36 px high (report) | Hick, WCAG 2.5.8 | Medium | One "Demo: sign in as" disclosure, 44 px rows | Demo aid stays out of the way | Fixed |
| "Didn't get a code?" shows before any code was asked for | Progressive disclosure | Low | Show it on the code step | Help when needed | Fixed |
| "New here? Register · Back to home" crowded in 13 px | Fitts, hierarchy | Low | Register under the form; home on its own line | Separate choices | Fixed |
| The code step does not say the code expires (code) | Nielsen 1 | Low | "It works for 10 minutes." | Expectation | Fixed |

## CAN-01 Before you start

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| "Continue filing" is under six documents and two tiles (1310 px at 390, below the fold at 1440) | Content and next task first, Fitts | High | Deadline and the main button at the top | Next step visible at once | Fixed |
| "Template" looks like a control but is plain text | Anything that looks clickable is clickable, Nielsen 4 | High | A real "Template" button on those rows | No dead ends | Fixed: "Download template" link under those documents |
| Countdown "102:59:59 left" | Nielsen 2 | Medium | "4 days left" (hours on the last day) | Human units | Fixed |
| A returning candidate can't see which documents are already in | Nielsen 6 | Medium | Mark uploaded rows | Recognition | Fixed |
| Guide link and privacy note in their own tile | UX rules 3 | Low | Plain links under the list | Less boxing | Fixed |

## CAN-02 Position and party (wizard 1)

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| Eight radio rows push party and Save far down (1420 px) | Hick, UX rules 2 (5 or more: select) | Medium | Position as a select | Short step | Fixed |
| "Position / Position" and "Party / Party" headings | Nielsen 8 | Low | One label each | Less noise | Fixed |
| Steps are numbers only; close is an unlabeled X (all wizard steps) | Nielsen 6, WCAG 2.4.6 | Medium | Step names (side list on desktop, "Next: …" on phone) and "Save and exit" | Know what is coming and that work is kept | Fixed |
| Errors appear in a box at the top, not at the field (code) | WCAG 3.3.1 | Medium | Error under the field | Fix where it is | Fixed |

## CAN-03 Profile and photo (wizard 2)

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| Platform points are one-line boxes that cut the text ("Longer library and study-hall hou") | WCAG 1.4.10, Nielsen 1 | Medium | Two-line text boxes | See what you wrote | Fixed |
| Zoom slider is shown whether or not there is a photo (code) | Progressive disclosure | Low | Only with a photo | Less noise | Fixed |
| Remove and add buttons under 44 px (report) | WCAG 2.5.8, Fitts | Low | 44 px targets | Easier tap | Fixed |

## CAN-04 Documents (wizard 3)

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| Three green "Upload" buttons plus green "Save and continue" | One primary, Von Restorff | High | Upload buttons are quiet; one primary | The eye knows where to go | Fixed |
| Needed and finished documents are mixed; the count is at the bottom | Show what is needed now, Gestalt | High | "Still needed (3)" first, "Uploaded (3)" after | Task list | Fixed |
| Explanations cut off with "…" on phone | WCAG 1.4.10 | Medium | Let them wrap | Nothing hidden | Fixed |
| File rules come after the list; a sample card comes before it | Content before controls, Nielsen 5 | Medium | Rules in one line above; sample as a text link | Know the limit first | Fixed |
| "Demo: try a 7 MB file" looks like a product action | Nielsen 8 | Low | Quiet text at the very end | Demo aid | Fixed |

## CAN-05 Contact, review and receipt (wizard 4 and 5)

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| "Email / Mobile" switch has no visible label | WCAG 3.3.2 | Medium | "How should ELECOM contact you?" | Meaning is clear | Fixed |
| The privacy promise is made three times | Nielsen 8 | Low | Once, beside the fields | Less to read | Fixed |
| Review: greyed "Submit" under a warning; the fix is a "Change" link elsewhere | Nielsen 9 | High | The primary button becomes "Go to step 3: Documents" until everything is done | Always a next action | Fixed: the button reads "Go to step N" and the box above names each missing step |
| Review omits photo, platform points and mobile choice detail | Nielsen 6, error prevention | Medium | Show everything voters and ELECOM will get | Check before filing | Fixed |
| The receipt does not list what happens next | Nielsen 1 | Low | Three short next steps | Expectation | Fixed |

## CAN-06 Tracker

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| The same fact three or four times: header pill, hero or callout, timeline, message | Nielsen 8, cognitive load | High | One "now" block per state: what is needed, by when, where, one action | What is needed now | Fixed |
| The block differs in shape for every state (hero, callout with small button, info box) | Nielsen 4 | Medium | Same place and structure for all states | Learn once | Fixed |
| "Withdraw my candidacy" sits like an equal option beside materials | Error prevention, hierarchy | Medium | Quiet link at the end | Rare destructive action stays out of the way | Fixed |
| Count badge "1" on messages; a stray hidden status word (code) | Decoration, WCAG 1.3.1 | Low | Remove both | Less noise | Fixed |
| 1440: narrow single column | UX rules 6 | Low | Now and messages left, progress right | Both in view | Fixed |

## CAN-07 Fix deficiencies

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| The one document to fix is fourth among five locked ones; its upload button is off screen at 390 | Show what is needed now, Fitts | High | Flagged documents first; locked ones folded into one line | One task | Fixed |
| "Submit fixes" is greyed with no reason | Nielsen 1 | Medium | Say "Choose a new file to continue" | Explains itself | Fixed: the button appears once a file is chosen; until then the sentence says what to do |

## CAN-08 Campaign materials

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| The empty form comes before the existing materials, so a rejection reason is below it | Content before controls | Medium | Materials first on phone; form beside them on desktop | See status first | Fixed |

## CAN-09 Withdraw

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| Faint pink disabled button with no reason; "Keep" is a text link far below | Nielsen 1 and 5, WCAG 1.4.3 readability | Medium | Say what to type; keep and withdraw side by side, keep first | Safe choice is obvious | Fixed: both buttons work; pressing Withdraw without the word says what to type |
| Does not name the candidacy being withdrawn | Nielsen 6 | Low | "President · Party Alpha · reference" | Certainty before a final step | Fixed |

## CAN-10 Party registration

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| One long unlabelled run of fields; the 3-officer rule is under the list (code) | Proximity, WCAG 3.3.2 | Medium | Two headed sections; the rule above the officer fields | Chunking, prevention | Fixed |
| The officer error link cannot move focus to anything (code) | WCAG 3.3.1 | Low | Point it at the first officer field | Works by keyboard | Fixed |
| Already registered: a blue box with a button on an empty page | UX rules 3 | Low | Plain sentence and one button | Less decoration | Fixed |

## CAN-11 Party dashboard

| Problem (seen) | Principle / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| The three decisions waiting for the rep are mixed into seven positions, below the first screen | Hierarchy, show what is needed now | High | "Waiting for your decision" first, then the slate as a compact read list | The job is on top | Fixed |
| Rejected party: "No candidate yet" seven times and a live "Add watcher" form (screenshot, Party Gamma) | Nielsen 5 and 8 | Medium | Reason and "Register again" only; slate and watcher form hidden until a party can use them | No pointless actions | Fixed |
| Watchers and representatives in two large tiles | UX rules 3 | Low | One "People" tile | Related facts together | Fixed |

## Five-second test and cognitive walkthrough

**This is an expert review, not user testing.** No students were observed. One reviewer looked at the redesigned screens (390 x 844 screenshots, plus Playwright click-throughs on the mock) and asked the questions below while imagining four readers. Real testing with first-year students, including people who use a screen reader or large text, is still needed before voting day.

Readers imagined: **A** first-time voter with low technical literacy. **B** someone in a hurry who only scans. **C** someone on a small phone (320 to 390 px). **D** someone with access needs (keyboard, screen reader, larger text, low vision).

### Five-second test

What is read first, and can the reader answer "where am I" and "what do I do now" without scrolling.

| Screen | Seen first | Where am I | What to do now | Verdict | What could still go wrong |
|---|---|---|---|---|---|
| PUB-23 Sign in | "Step 1 of 2", "Sign in", one field, green "Send code" | Yes | Type the student ID | Pass | A may not know the code arrives in another app |
| STU-01 Register | "Step 1 of 2 · Online", title, what you need, one field | Yes | Type the student ID, Continue | Pass | B may miss that a desk visit follows; it is now in the first sentence |
| STU-02 QR | Title, where to take it, large QR, short code | Yes | Take this to the desk | Pass | A may think the QR alone finishes registration; "Waiting for desk check" counters this |
| STU-03 My status | One green block: "You can vote now" (or what is missing) | Yes | One button in that block | Pass | The Notices and Account tabs above compete a little |
| STU-05 Vote | "You have 2 ballots today", numbered list, "Start SSC ballot" | Yes | Start ballot 1 | Pass | A may try the locked row; it says why it is locked |
| STU-06 Position | "Position 1 of 8", position name, "Vote for 1", names | Yes | Tap a name, then Next | Pass | "Leave blank" and "Skip · leave blank" are two routes to the same thing (kept: both are required) |
| STU-07 Review | "Review your ballot", "Nothing is sent until you press Submit", blank warning | Yes | Read, then Submit at the end | Pass with note | On an 8-position ballot Submit is just below the first screen. Kept on purpose so the list is read first |
| STU-08 Checking, recorded | A spinner and "Checking", then a tick, "Your vote was recorded", the reference | Yes | Wait, then Next ballot | Pass | B may close the page while it is checking; the text says to keep it open |
| STU-09 All done | "All done", both references, "Sign out now" | Yes | Nothing, or sign out | Pass with note | 10 seconds is short for copying a reference. It is the required timing; the screen says the references are also emailed |
| PUB-22 Practice | Yellow "PRACTICE · not counted", "Position 1 of 3", names | Yes | Tap a name | Pass | None found |

### Cognitive walkthrough

For each step: will the reader try the right action, notice it, connect it with the goal, and see that it worked.

| Task and step | Try and notice | Understand | Feedback | Risk by reader | Result |
|---|---|---|---|---|---|
| Sign in: type ID | One labelled field, example under it, dashes added automatically | "It's on your CMU ID" | Error sits under the field and says the format; unregistered ID links to Register | A: low. D: label and error are announced | Pass |
| Sign in: type code | Six boxes, focus already there, paste works | Says where it was sent and that it lasts 10 minutes | Signs in on the sixth digit, said in advance; wrong code says tries left; "Didn't get a code?" opens steps | A: switching to email is the hard part. C: boxes fit 320 px | Pass with note |
| Register: ID, email, code | One question per view with its own heading | The three-part path shows the desk visit and voting day | Voter-list problems send the person to the desk | A: needs an email they can open now; said before starting | Pass |
| Register: show QR | Nothing to press; show the screen | Place, hours and "bring your CMU ID" beside it; short code if scanning fails | Page updates itself and moves to My status when approved | C: details are one short scroll. D: the QR has a text alternative (the short code) | Pass |
| Vote: start | One green button on the first ballot | Order and lock are written out | Opens position 1 with "Ballot 1 of 2" | B: low | Pass |
| Vote: choose | Whole card is the target; circle or square shows one or several | "Vote for 1" or "Vote for up to 3" under the title | The bar at the bottom repeats the choice or the count | A: tapping another name switches; at the limit it says "Unselect one to choose another". D: arrow keys move without choosing; no one is faded | Pass |
| Vote: leave blank or skip | Dashed "Leave blank" card; quiet Skip button | Same words as the review | Review lists "Left blank" with an icon and a count | B: could skip by habit; the review warning catches it | Pass |
| Vote: leave or get help | "Help" and "Exit" in the header | Exit says choices will be cleared | Help opens over the ballot and keeps the choices | A: low | Pass |
| Review and submit | Change beside each position; Submit at the end | "You can't change your ballot after you submit it" | Confirm sheet counts choices and blanks | A: low. D: each Change is named with its position | Pass |
| After submit | Nothing to press while checking | "You can't vote twice" | Recorded, not recorded, or not confirmed after 60 s, each with one next step. Browser Back never offers a second submit. After a refresh the page says only what the records show, and a recorded ballot cannot be opened again | A: "not confirmed" is the hardest message; it says not to submit again and where to get help | Pass |
| Finish | "Next ballot" or "Do the other ballot later" | "1 of 2 ballots recorded" | All done lists references and signs out | C and D: 10 s auto sign-out cannot be extended (security rule) | Pass with note |
| Practice | Same screens as the real ballot | Strip on every step | Ends with "Nothing from this practice was counted or saved" | None found | Pass |

### Accessibility help without signing in

"Help and accessibility" is on sign in, registration, the voting page, the QR page and, as "Help", in the ballot header (including practice). It offers Larger text and states only what already exists: keyboard and screen reader use, bigger text and read aloud on the polling place screen, and help from an officer there. It links to the Voter guide and Help. No new election procedure was added.

## Checks run after the changes

All on the mock, in Microsoft Edge, through Playwright. These are automated and expert checks, not user testing.

- Click-throughs (`%TEMP%/ehalalan-shots/redesign-student/journeys.py`): J1 voting steps 6 to 8, practice ballot, registration to the QR screen, sign in, J3 candidate steps 1 to 5, J4 party representative, and recovery cases (refresh, browser Back, not recorded, lost response, not confirmed after 60 s, idle warning and clearing, exit, voted, closed and not-registered states): 70 of 70 checks passed. A separate run for "voting paused for everyone" passed 3 of 3.
- Kiosk J2, which reuses the ballot pieces (the voting area's script, run from a copy): 29 of 29 passed.
- Screenshots at 390, 768 and 1440 px in light and dark, and at 320 px with Larger text, with checks for one `h1`, sideways scrolling and console errors: no problems and no console errors. (Two 390 px captures were taken while the page was still loading; both were captured again and were correct.) After the last small layout fixes, J3 and J4 were run again with the changed screens: 19 of 19 passed. The typecheck is clean and a production build succeeds. After "Larger text" changed to page zoom, key screens were captured again at 320 and 390 px with it on: no sideways scrolling and no console errors (a few 320 px captures were taken while still loading; they were captured again after loading, with no problems).
- J3 step 6 (hardcopy received) and J1 step 3 (desk approval) are staff screens owned elsewhere and were not run here.

## Needs a change outside these files

| Problem | Where | Severity |
|---|---|---|
| `Segmented`, `ChoiceCard` and `BlankCard` have no single-seat or locked variants | `components/patterns/ChoiceCard.tsx` | Low (ballot now uses its own cards) |
| Demo button covers content at 390 px in screenshots | `src/demo/DemoBar` | Low |
| Desktop header links are 39 px high | `layouts/PublicLayout.tsx` | Low |
| The 10 second sign-out after voting cannot be paused | Needs an owner decision (DEC rule) | Low |
| A decision on a correction should send notice N-13; check the mock desk endpoint sends it | `mock/api/registry.ts` | Low |

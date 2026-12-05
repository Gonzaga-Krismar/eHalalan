# Heuristic evaluation: voting control and polling place (Dec 4)

Scope: VOT-01 to VOT-04 and POL-01 to POL-05.

Evidence: the before-state screenshots and `report-*.json` in `%TEMP%/ehalalan-shots/audit`, the journey screenshots in `%TEMP%/ehalalan-shots/voting` (kiosk ballot states), and the source code (marked "code" where no screenshot shows it). The audit shot of POL-04 has no voter session, so it shows the start screen or a spinner; the ballot findings come from the journey screenshots.

This is an expert review. No officer, voter or accessibility user has tested these screens.

Severity: **Critical** can cost or distort a vote, or states something false. **High** blocks or misleads the main task. **Medium** slows or confuses. **Low** polish.

## Measured before the redesign

| Screen | Height at 390 px | Controls at 1440 px | Other findings |
|---|---|---|---|
| VOT-01 | 1892 | 23 | 17 px sideways scroll (shared staff header) |
| VOT-02 | 1649 | 30 | Contrast 4.41:1 on the selected position row; 17 px sideways scroll |
| VOT-03 | 3066 | 51 | 43 controls on a phone; 2021 px tall even at 1440 |
| VOT-04 | 2828 | 35 | 17 px sideways scroll |
| POL-01 | 844 | 5 | None measured |
| POL-02 | 1085 | 8 | None measured |
| POL-03 | 961 | 11 | Six code boxes are 42 px wide at 390 (below 44) |
| POL-04 | journey shots | journey shots | Not measurable by the audit without a session |
| POL-05 | 1233 | 8 | None measured |

No `text` contrast failures other than VOT-02. Each screen had one `h1`.

## Measured after the redesign

Same measures as `tools/audit.py`, at 390, 768 and 1440 px light and 390 and 1440 px dark, for all nine screens and their main states (ballot locked, view only, opened college row, officer dialog, student found, code shown, kiosk ballot list and first position). Screenshots and `report-*.json` are in `%TEMP%/ehalalan-shots/voting/after`.

| Screen (default state) | Height at 390 px, before to after | Controls at 1440 px, before to after |
|---|---|---|
| VOT-01 | 1892 to 1391 | 23 to 22 |
| VOT-02 | 1649 to 919 | 30 to 31 (same list, plus two view tabs) |
| VOT-03 | 3066 to 2375 | 51 to 33 (43 to 24 at 390) |
| VOT-04 | 2828 to 1139 | 35 to 25 |
| POL-01 | 844 to 844 | 5 to 5 |
| POL-02 | 1085 to 1082 | 8 to 8 (the ID field and Look up are now in the first screen) |
| POL-03 | 961 to 844 | 11 to 12 (text size is now three buttons) |
| POL-05 | 1233 to 991 | 8 to 8 |

Results: no sideways scrolling, no text contrast failure and one `h1` on every measured view. The only target flagged under 44 px is the shared on/off switch on check-in (drawn 50 x 30); its code adds an invisible hit area of about 58 x 46.

Journey script: J2 steps 1 to 5, J6 steps 1 and 3, J8 step 3, the extra checks and the new interaction checks all pass.

## Patterns that repeat across screens

| Pattern | Rule broken | Redesign answer |
|---|---|---|
| Every item gets its own card, pill and buttons | Hick, Von Restorff, UX rules 2 and 3 | One list with rows; actions appear on the row you open |
| The same fact two to four times | Nielsen 8, Prägnanz | Say it once, where the decision is made |
| What needs attention looks like everything else | Visual hierarchy, Nielsen 1 | A "needs you" area first, then the rest |
| Status drawn as a pill next to buttons drawn as pills | Similarity, Nielsen 4 | Status as plain text with a shape cue; pills only for a rare live state |

## VOT-01 Readiness and ballot lock

| Problem (seen) | Principle / WCAG | Severity | Fix | Why | Status |
|---|---|---|---|---|---|
| Progress is stated four times: warning box, "5 of 7 done" header, ring "5/7" and a large "5 of 7" | Nielsen 8, Prägnanz | Medium | One headline ("2 checks left before voting") with a small bar | One glance, one number | Fixed |
| Open checks are mixed between finished ones; the second open check is sixth, below the first screen on a phone | Visual hierarchy, content before controls | High | "To do" group first, "Done" group after, each with its count | The next job is visible at once | Fixed |
| Each row has a done icon and a Done / To do pill | Nielsen 8, similarity | Low | Group headings and the icon carry the state | Fewer shapes to read | Fixed |
| "Preview ballot" appears twice | Nielsen 4 and 8 | Low | One link, on the ballot lock check; the header button is gone | One way to one place | Fixed |
| A large "Ballot lock" card holds one sentence while the ballot is not locked | UX rules 3 | Low | The ballot lock text appears only once the ballot is locked; a waiting request gets its own area at the top | No empty card | Fixed |
| "Request unlock" was offered with no word on whether anyone could approve it. Only one seeded person holds Control voting (code) | Nielsen 1 and 5; two-person rule | High | State who can approve before and after the request, and say plainly when nobody can | Nobody waits for an approval that cannot come | Fixed |
| View-only staff saw action buttons they could not use (code) | Nielsen 5; role rules | High | Buttons are hidden and the page says why | No dead ends | Fixed |
| "Cancel request" was offered to people who cannot cancel (code) | Nielsen 5 | Medium | Shown only with the permission | No action that always fails | Fixed |

## VOT-02 Ballot preview

| Problem (seen) | Principle / WCAG | Severity | Fix | Why | Status |
|---|---|---|---|---|---|
| The page opens with two chips (one in capitals) and no title; the `h1` is a position name far down the page | Nielsen 1 and 6, WCAG 2.4.6 | Medium | Eyebrow, then one sentence: preview only, locked or not, with the way back | The reader knows what this page is before reading the ballot | Fixed |
| At 390 px the ballot starts below two selects and an 8-row list | Content before controls, progressive disclosure | High | Side column on desktop; below 1024 px one "Change" button opens election, college and position | The ballot is the content | Fixed |
| Heading says "Locked order" even when the ballot is not locked | Nielsen 2; states something false | High | That heading is gone; the lock state is said once, in words, at the top | Accurate status before locking | Fixed |
| Secondary text on the selected row is 4.41:1 | WCAG 1.4.3 | Medium | Dark green text on the selected row | Meets 4.5:1 | Fixed |
| Proofreading means opening 8 positions one by one | Nielsen 6 and 7 | Medium | Second view "All names": every position and name in ballot order | Names can be checked in one pass before locking | Fixed |
| "Back" on the first position jumps to the last one (code) | Nielsen 2 and 4 | Low | No Back button on the first position | Predictable movement | Fixed |

## VOT-03 Voting control

| Problem (seen) | Principle / WCAG | Severity | Fix | Why | Status |
|---|---|---|---|---|---|
| 11 windows each show three buttons: 43 to 51 controls, 3066 px on a phone | Hick, Nielsen 8, cognitive load | Critical | All voting and anything paused first; each college is one row that opens its actions | Under pressure the person finds the right college quickly | Fixed |
| A red "Close early" sits on every row, next to Extend | Nielsen 5 error prevention, Fitts | High | Closing is the last, quiet action inside an opened row | An irreversible action is not one slip away | Fixed |
| A pause waiting to be resumed has the same weight as rows with nothing to do | Von Restorff, Nielsen 1 | High | "Needs attention" area with Resume | The urgent job is first | Fixed |
| An approval waiting for this person sits far down on a phone | Nielsen 1; two-person rule | High | It joins the "Needs attention" area | The second person cannot miss it | Fixed |
| The hero uses chips and coloured dots to repeat what the rows say | Nielsen 8, WCAG 1.4.1 | Medium | One status sentence and the closing time | Words, not colour | Fixed |
| Zero report, closing report and history are three large tiles, two usually holding one sentence | UX rules 3 | Medium | One "Reports and changes" region with rows | Less scrolling, related facts together | Fixed |
| View-only roles got disabled buttons (code) | Nielsen 5 and 9 | High | Buttons are not shown; one line says which permission is needed | No dead buttons | Fixed |
| "Audit log" link shown to people who cannot open Records (code) | Nielsen 5 | Low | Shown only with access | No link to a no-access page | Fixed |

## VOT-04 Polling places and officers

| Problem (seen) | Principle / WCAG | Severity | Fix | Why | Status |
|---|---|---|---|---|---|
| Ten large cards repeat "Staffed", "Officer on file", the kiosk sentence and "Assign officer"; 2828 px at 390 | Nielsen 8, UX rules 2 and 3 | High | One list: place, officer, voters; places without an officer grouped first | Compare ten places at a glance | Fixed |
| A bare X removes an officer at once, with no confirmation | Nielsen 3 and 5, WCAG 3.3.4 | High | Removing is inside the place's dialog and asks first | Prevents leaving a place unstaffed by a slip | Fixed |
| "10 of 10 places have an officer" is small grey text above the cards | Visual hierarchy | Low | Summary heading that says whether anything is needed | Answers the page question first | Fixed |
| 1440 px: a three-column card grid with a lone tenth card | UX rules 6 | Low | Full-width list with columns | Uses the width evenly | Fixed |

## POL-01 Officer sign-in and PIN

| Problem (seen) | Principle / WCAG | Severity | Fix | Why | Status |
|---|---|---|---|---|---|
| "5 of 5 tries left" warns before any mistake | Nielsen 8 and 9 | Low | Show remaining tries only after a wrong PIN, next to the field | Calm start; the warning means something | Fixed |
| Title, subtitle and field label all say "PIN" | Nielsen 8 | Low | One heading, the officer's name, the field | Faster to read | Fixed |
| "Unlock" looks faded and does nothing until six digits (code) | Nielsen 1 and 9, WCAG 3.3.1 | Medium | Button stays active; pressing early says "Type all 6 digits" | Explains itself | Fixed |
| 1440 px: narrow form with no sense of place on a large screen | UX rules 6 | Low | Centred column with place name above | Reads as a lock screen | Fixed |

## POL-02 Check-in

| Problem (seen) | Principle / WCAG | Severity | Fix | Why | Status |
|---|---|---|---|---|---|
| A first-time officer is not told what comes after look-up | Nielsen 6 and 10, cognitive walkthrough | High | "Step 1 of 3" to "Step 3 of 3" with a verb heading per step | One clear next action, also for a hurried officer | Fixed |
| Above the Student ID field: shared header buttons, page header, a status pill shaped like a button and "Hand to voter" | Content before controls, similarity | High | Status becomes a plain line; "Hand to voter" moves to the code step and to a row in the polling place panel | The ID field is first; status no longer looks tappable | Fixed |
| The "eligible" answer is three grey boxes that look like buttons, under the name | Nielsen 4, similarity | High | A verdict heading ("Eligible to vote") with facts as plain rows | The yes or no is read first | Fixed |
| "Compare the person with their CMU ID" is a large tile on the empty state, and is gone when the officer needs it | Nielsen 6 | Medium | Say it on the step where the person is checked | Instruction at the moment of use | Fixed |
| After a code is given, "Hand to voter" is far above, outside the code area | Proximity, Fitts | Medium | It sits under the code | The next action follows the result | Fixed |
| Kiosk list: three identical green "Free" pills; large tile for a closed "Recent check-ins" | Von Restorff, UX rules 2 and 3 | Medium | Plain rows in one "This polling place" region | Highlights only what changes | Fixed |
| The code card carries four lines of small facts | Cognitive load | Medium | Big code, then where to go and when it ends; the rest as one quiet line | Officer reads it aloud without searching | Fixed |

## POL-03 Kiosk start

| Problem (seen) | Principle / WCAG | Severity | Fix | Why | Status |
|---|---|---|---|---|---|
| "High contrast" button looks like a setting but only shows a message | Nielsen 1 and 4; dead control | High | Removed the button. High contrast is always on, so there is nothing to switch | No control that does nothing | Fixed |
| Text size and Read aloud sit below the card, after the form | Universal design, WCAG 3.2.6 | High | Move them to the top, side by side on phones | People who need them find them before reading | Fixed |
| Six code boxes are 42 px wide at 390 | WCAG 2.5.8, project 44 px rule | Medium | Less padding and gap on small screens | Easier to hit | Fixed (no target under 44 px measured) |
| Nothing says what will happen after signing in | Nielsen 1 and 10 | Medium | Three numbered words: Sign in, Choose, Submit, with the current one marked (sign-in and ballot list) | A first-time voter knows the length of the task | Fixed |
| "00-0-00000" placeholder does not say where to find the number | Nielsen 2 and 6 | Medium | Helper: "The number printed on your CMU ID" | Plain, concrete | Fixed |
| "This screen clears ... after 2 minutes idle" but half-typed details clear after 3 minutes; 2 minutes is the warning on the ballot (code) | Nielsen 1; states something false | High | Show the real clearing time | Accurate promise | Fixed |
| The loading state already says "Start your ballot" above a spinner | Nielsen 1 | Low | "Getting the kiosk ready" | State is clear | Fixed |

## POL-04 Kiosk ballot

The position, review and result pieces are shared with the online ballot and are evaluated in `eval-student.md`. This table covers the kiosk wrapper.

| Problem (seen) | Principle / WCAG | Severity | Fix | Why | Status |
|---|---|---|---|---|---|
| "Finish without it" ends the session at once while a ballot is still unfilled (code) | Nielsen 5, WCAG 3.3.4 | Critical | Ask first, name the ballot, and say a new code from the officer is needed to vote on it while voting is open | One mis-tap must not cost a voter a ballot | Fixed |
| The ballot list is a grey box inside the card, with icons that look like check boxes | UX rules 3, similarity | Medium | Plain rows in order that say "Now", "Next" or "Done" | Reads as a sequence, not as choices | Fixed |
| The overview does not say that positions may be left blank or that nothing is sent before review | Nielsen 5 and 10 | Medium | "Pick names or leave a position blank. You check everything before it is sent." under the step words | Lowers fear of mistakes | Fixed |
| Text size and Read aloud are below the ballot's bottom bar | Universal design | High | At the top of every kiosk screen. Text size is three buttons (A, A+, A++) so the current size shows | Consistent help | Fixed |
| 390 px: kiosk header wraps into two rows, then three stacked buttons at the bottom | Prägnanz | Low | Place name row, one row of reading help, nothing under the ballot | More ballot on screen | Fixed |

## POL-05 Incident report

| Problem (seen) | Principle / WCAG | Severity | Fix | Why | Status |
|---|---|---|---|---|---|
| "Check-in" back button is on the far right, away from where reading starts | Jakob, Nielsen 3 | Medium | "Back to check-in" link above the title | Expected place for going back | Fixed |
| A large empty tile with an icon announces that there are no reports | UX rules 3, Nielsen 8 | Low | One plain line when empty; otherwise the three newest with "Show all" | Form stays the focus | Fixed |
| The privacy warning is in the page intro, away from the description box | Nielsen 5 and 6, proximity | Medium | Put it as helper text under Description | Seen while typing | Fixed |
| The time field looks like something that must be filled in | Nielsen 6 | Low | Helper says it is filled with the time now | Skip it safely | Fixed |
| The shared officer header still offers "Incident" on this page | Nielsen 4 | Low | Needs a change in the shared officer layout | Listed under shared needs | Open (shared) |

## Kiosk and check-in: five-second test and cognitive walkthrough

**Expert review, not real user testing.** One reviewer looked at each before-state screenshot for about five seconds and then walked the task asking: will the person try the right thing, see the control, connect it with the goal, and see that it worked? No procedure is changed by the fixes.

### Five-second test (before)

| Screen | "What is this?" | "What do I do next?" | Verdict |
|---|---|---|---|
| POL-02 empty | Clear: on-site check-in | Student ID field is found, but only after a row of four button-like shapes | Partly |
| POL-02 voter found | A student's card | Several equal shapes (three boxes, switch, Compare photo, Give code) | Partly |
| POL-02 code | Clear: a large code | "Show again" and "Cancel code" are nearest; handing over is out of the area | Partly |
| POL-03 start | Clear: start your ballot | Two fields and one button | Pass |
| POL-04 overview | Clear: two ballots | One large button | Pass |
| POL-04 position | Clear: President, vote for 1 | Names, then Next | Pass |

### Cognitive walkthrough (before)

| Step | Risk for a first-time, hurried, low-literacy or accessibility user |
|---|---|
| Officer looks up the ID | "Look up" and "Scan QR" are clear. The status pill invites a tap |
| Officer checks the person | The instruction to compare with the CMU ID has disappeared by now |
| Officer gives the code | "Assisted voting" is understandable; the main button is clear |
| Officer passes on the code | Where the voter should go is in small text |
| Voter signs in at the kiosk | Bigger text and Read aloud are below the form; a screen-zoom user may never reach them |
| Voter picks the first ballot | The grey list looks selectable |
| Voter finishes the first ballot | "Finish without it" looks as harmless as any text link |
| Voter leaves | The countdown and "step away" message are clear |

### Five-second test (after)

Same method, on the new screenshots.

| Screen | "What is this?" | "What do I do next?" | Verdict |
|---|---|---|---|
| POL-02 empty | On-site check-in, "Step 1 of 3, Find the student" | One field, then Look up | Pass |
| POL-02 voter found | "Check it's them", then "Eligible to vote" | Compare with the CMU ID, then one large "Give on-site code" | Pass |
| POL-02 code | "Tell Kim the code" | The code and "Send them to Kiosk 2"; then Next voter | Pass |
| POL-03 start | "Start your ballot", step 1 of Sign in, Choose, Submit | Two labelled fields and one button | Pass |
| POL-04 overview | "You have 2 ballots", Now and Next | "Open the SSC ballot" | Pass |
| POL-04 position | President, vote for 1 | Names, then Skip or Next | Pass |

### Cognitive walkthrough (after)

| Step | What the person sees | Remaining risk |
|---|---|---|
| Officer looks up the ID | Step 1, one field, helper "The number on their CMU ID" | None seen |
| Officer checks the person | Name, college, year, "Compare their face with their CMU ID", verdict and facts | Demo has initials, not photos; test with real photos |
| Officer gives the code | One large button; assisted voting above it | A hurried officer may miss the assisted switch; the helper must be set before the code |
| Officer passes on the code | Large code, the kiosk to go to, hides after 20 s | "Hand to voter" is only for using the officer tablet as the kiosk; confirm officers understand the difference |
| Voter signs in at the kiosk | Reading help first, step words, two fields | Read aloud reads the card text, not each field as it is typed; test with a blind voter |
| Voter picks the first ballot | "Now: SSC ballot", one button | None seen |
| Voter fills positions | Large names, current choice stated above Back and Next | At 390 px "Leave blank" starts under the bottom bar, so it needs one scroll |
| Voter finishes the first ballot | "Next ballot" is the large button; "Finish without it" asks first and names the ballot | None seen |
| Voter leaves | Countdown, "Finish now" | None seen |

## Needed in shared files (not edited by this area)

| Need | Where | Why |
|---|---|---|
| Hide "Incident" while on the incident page | `layouts/OfficerLayout.tsx` | A link to the page you are on |
| Visible edges for kiosk surfaces (canvas and tile are both white) | `styles/theme.css` | Each kiosk screen has to add borders by hand |
| `dark:` styles should follow the device setting, not only the manual override | `src/index.css` `@custom-variant dark` | In device dark mode the unfilled parts of the shared ballot progress bar and `StepperBar` stay light, so they look more complete than the filled part (seen on VOT-02; check-in now draws its own bar) |
| Let a passed `className` override a button, tile or field default (or add size and tone props) | `lib/format.ts` `cn`, `components/ui` | `cn` only joins classes, so for example `bg-field` on a secondary button or `text-danger-fg` on a text button silently loses. This area uses `!` as a workaround. Other areas and the shared dialog "Cancel" button are likely affected |

## Not fixable in the prototype

- Only one seeded person holds "Control voting", so a ballot unlock cannot be approved by anyone. The screen says so. Granting the permission to a second person is a System Administrator decision, not a screen change.
- The kiosk and check-in need a short test with real first-time voters and officers, including people who use zoom, read-aloud and assisted voting.

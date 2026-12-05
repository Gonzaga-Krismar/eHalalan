# Heuristic evaluation: tally, records and administration

Staff screens TAL-01–08, REC-01–06 and ADM-01–06. Written before the redesign; the **Status** column is updated afterwards.

## Evidence

- `tools/audit.py` screenshots and measurements at 390, 768 and 1440 px, light and dark (`ehalalan-shots/audit`).
- Extra "before" screenshots of states the sweep did not reach: after certifying, ready and scheduled to publish, count mismatch, recount, role safety rule (`ehalalan-shots/redesign-tally/before`).
- Source reading of the screens and their mock API.
- Expert review only. Nobody has user-tested these screens yet.

Severity: **Critical** blocks a task or hides information · **High** likely to cause errors or exclude users · **Medium** slows or confuses · **Low** polish.

## Problems shared by all 20 screens

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| Tally, Records and Admin each have one sidebar entry and no way to move between their own screens; most pages can only be reached by a notification or a typed address | Nielsen 6 (recognition), Jakob, WCAG 2.4.5 multiple ways | High | One underlined tab row per area, showing only the pages this person may open | People can see what exists and where they are | Fixed |
| Maria has no Admin entry, so pending approvals (ADM-03) are only reachable from Today | Nielsen 7, user-centred design | High | "Approvals" tab in Records for the ELECOM head | She is the person who must approve | Fixed |
| Two-person and 🔒 actions describe the state, the people and the consequence in different places, or not at all (TAL-03, TAL-04, REC-05, ADM-02, ADM-03, ADM-06) | Nielsen 1 and 5, proximity, common region | High | One block per decision: where it stands, who has acted, who can act next, what happens, then the button | These actions are hard or impossible to undo | Fixed |
| Pills used for dates, categories, counts and "all is fine" rows | Von Restorff, similarity, UX-RULES §2 | Medium | Plain text; a pill only for a state that can change and needs attention | A highlight only works when it is rare | Fixed |

## Tally

### TAL-01 Turnout monitor

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| The current exception (College C on-site voting paused) is at the bottom, inside "Window events" | Nielsen 1, visual hierarchy | High | "Needs attention" line directly under the headline number | A monitor exists to show what is wrong now | Fixed |
| 3,046 px tall on a phone: three chart tiles, each with a Chart/Table switch, plus a second "By college, in numbers" table repeating one of them | Nielsen 8, cognitive load, Hick | High | One table of colleges with an inline bar; charts for time behind one disclosure | The same numbers should appear once | Fixed |
| College chart labels collide at 390 px | Prägnanz, WCAG 1.4.10 reflow | High | Rows (college, voted, percent) instead of columns | Labels get a full line | Fixed |
| "Ballots in box" is separated from "voted"; the reconciliation the officer checks has to be assembled by eye | Proximity, Nielsen 6 | Medium | Voted, ballots in box and difference side by side | Comparison needs adjacency | Fixed |
| The "counts are sealed" message appears twice | Nielsen 8 | Low | Say it once, under the headline | Less to read | Fixed |
| Large mostly empty tiles at the top on desktop | Visual hierarchy, desktop width | Medium | Compact headline band, content starts in the first screen | The table is the content | Fixed |

### TAL-02 Count and checks

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| Three separate cards repeat the same check names; elections cannot be compared, and the desktop grid has a hole | Similarity, proximity, Prägnanz | Medium | One list: one row per election with its verdict, failed and flagged checks open | The question is "which election cannot be certified?" | Fixed |
| Six buttons (two per card), none clearly next | Hick, Von Restorff | Medium | One next step per election; re-run as a quiet text action | The next step is obvious | Fixed |
| A failed check shows "1,350 participation records vs 1,347 ballots" and the incident only exists after pressing "Run checks again" | Nielsen 9, domain rule BR-73 | High | State the inequality and the gap; open the incident as soon as the failure is seen (once) | A failed check must never wait for a click to be recorded | Fixed |
| Loading shows three blank white tiles | Nielsen 1, WCAG 4.1.3 | Low | Skeleton lines with a loading label | Blank looks broken | Fixed |
| A tie flag is buried among passed checks, and "Passed" repeats on every line | Von Restorff, cognitive load | Medium | Passed checks collapse to a count; flags and failures stay visible | Exceptions stand out | Fixed |

### TAL-03 Certify results

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| On a phone the results table is cut off: vote counts read "4,21" and margins are off screen | WCAG 1.4.10, Nielsen 1 | Critical | Phone: one block per position with candidate, votes and percent on labelled lines | Certifiers must read every number | Fixed |
| At 768 px the checks are squeezed to one word per line and the results are cut | WCAG 1.4.10, responsive layout | Critical | Single column until there is room for two | Same | Fixed |
| The Certify button is about 1,750 px down on a phone and apart from the list of who has approved | Fitts, proximity, common region | High | One certification block near the top: x of 2, who certified, who can certify next, what certifying does, the button | State and action belong together | Fixed |
| The next approver is never named ("waiting for another approver") | Nielsen 1, two-person rule | High | Name the people who still can | Maria knows whom to call | Fixed |
| Only four university races and the tie are shown before certifying; the rest is "in the full report" and "Download PDF" produces no file | Nielsen 2, certification integrity | High | All positions available on the page, extra ones behind "Show all"; remove the pretend download or label it | Nobody should certify what they cannot see | Fixed: every position is on the page (other councilor races behind one row). The PDF button now says no file is made in the demo |
| Stage bar made of pills and hidden below 1024 px | Nielsen 1, Jakob | Medium | Plain numbered step line at every width | Orientation matters most on a small screen | Fixed |
| Margins, "uncontested" and ties are pills | Similarity | Low | Plain text; only a tie keeps a status mark | Pills lose meaning | Fixed |
| Greyed "publish" tile uses a fixed light colour | WCAG 1.4.3 dark mode | Medium | Use tokens; replace the tile with one line | Readable in both themes | Fixed: tile removed |
| "Incident opened" links to the case list, not the case; eyebrow says "Apr 29, after closing" whatever the date | Nielsen 2 and 6 | Medium | Link to the case; derive the date | Accurate and direct | Fixed |

### TAL-04 Publish

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| When not certified, the page does not say how far certification is or who must act | Nielsen 1 and 9 | High | "0 of 2" or "1 of 2" with names and a link to Certify | A blocked state must explain the way out | Fixed |
| Ready state spreads timing, consequence and certification across a callout, a tile and a separate "Ready" tile; certifiers are not named | Proximity, common region | High | One block: certified by whom and when, what becomes public, when, then the two choices | Publishing cannot be taken back | Fixed |
| Scheduled state does not say who scheduled it | Nielsen 1, accountability | Medium | "Scheduled by … for …" with Cancel beside it | Staff need to know whom to ask | Fixed |
| Stage bar hidden on phones | Nielsen 1 | Medium | Same step line at every width | Orientation | Fixed |

### TAL-05 Ties

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| Recording a resolution starts without saying it will be public and attached to the results | Nielsen 5 | High | State the consequence above the form and in the confirmation | Avoids careless entries | Fixed |
| Primary button lives inside a card, with a large empty page around it | Visual hierarchy, Fitts | Low | Tie, evidence and action in one reading column | One task, one flow | Fixed |
| No way back to the count or to certification | Nielsen 3 | Medium | Area tabs and a link back | Escape route | Fixed |

### TAL-06 Result versions

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| "Publish a correction" is offered to people without the Publish permission, who get an error after filling it in | Nielsen 5 | High | Show it only to those who can; otherwise say who can | Never offer what will be refused | Fixed |
| Election picker floats on its own with long constructed labels | Prägnanz, proximity | Low | Labelled select with plain names beside the title | Filter sits with what it filters | Fixed |
| A correction needs two stacked dialogs | Cognitive load | Medium | One form, then one 🔒 confirmation | Fewer steps | Fixed |
| Versions are separate tiles on a mostly empty page; the current one is not clearly current | Visual hierarchy | Medium | One timeline list, current first and marked | History reads top to bottom | Fixed |

### TAL-07 ZipGrade import

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| For an electronic election the whole import form is shown behind a blue note saying it is not needed | Progressive disclosure, Nielsen 8 | Medium | Say it is not used; keep the form behind "Show the import anyway (demo)" | Do not invite work that is not needed | Fixed |
| "Choose a CSV file" does not open a file picker | Nielsen 2, Jakob | Medium | Label it as a sample file in this demo | Honest control | Fixed: renamed "Load the sample file", with a line saying the demo cannot open files |
| "Check the file" is disabled with no reason | Nielsen 1 | Medium | Show the steps in order; the check appears once a file is chosen | No dead controls | Fixed |
| Preview shows only 8 rows, so errors further down are invisible | Nielsen 9 | High | Show every error row first, then a sample | Errors must be findable | Fixed |
| 7-column preview on a phone | WCAG 1.4.10 | Medium | Labelled rows on phones | Reflow | Fixed |

### TAL-08 Recount

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| `/console/tally/recount/case-1` (a complaint, not a recount) shows a raw red "Not found" with no `h1` and no way on | Nielsen 9, WCAG 1.3.1 / 2.4.6 | Critical | Proper "not a recount request" page with a title and the list of recount requests | A dead end must offer the next step | Fixed |
| First count and recount are two separate tables; the difference is left to the reader | Nielsen 6, comparison | High | One table: candidate, first count, recount, difference | The whole point is the difference | Fixed |
| "Open the case" leads to no access for a canvasser | Nielsen 5 | Medium | Link only for people who can view records | No dead links | Fixed |
| Nothing in Tally leads to a recount | Nielsen 6 | Medium | List recount requests on the Count and checks page | Discoverable | Fixed |

## Records

### REC-01 Cases

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| Overdue cases look like all the others | Von Restorff, Nielsen 1 | High | Overdue first, with the due date in words | Deadlines drive this screen | Fixed |
| Filter pills mix two questions (type, and open/closed); 36 px tall; sort headers 32 px | Hick, similarity, Fitts, WCAG 2.5.8 | Medium | Open / Closed tabs plus one Type select | One control per question | Fixed. Sort headers (32 px, desktop table only) belong to the shared DataTable |
| Mostly empty "Respondent" column and an Election column with the same value | Nielsen 8 | Low | One row per case: what, who, where it stands, due | Less scanning | Fixed |
| Data incidents sit at the bottom without their 72-hour state | Nielsen 1; privacy rule | High | Notice at the top while a breach is open, with the deadline | Legal deadline | Fixed |
| Walk-in dialog is titled "complaint" but also files incidents, and offers three hard-coded filers | Nielsen 2 | Medium | "Record a walk-in case" with a student search | Matches reality | Fixed |

### REC-02 Case detail

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| On phone and tablet the tiles squeeze side by side, headings and buttons overlap | WCAG 1.4.10, responsive layout | Critical | One column below desktop | The page is unreadable | Fixed |
| "Open the recount in Tally" points to an address that does not exist | Nielsen 9 | High | Link to the recount of this case, only for those allowed | Broken path | Fixed |
| The next step and its deadline are not prominent | Nielsen 1, visual hierarchy | High | "Where this case stands" block first: step, due, next action | Officers need to act on time | Fixed |
| Deciding a case does not say it cannot be edited and will be shown to both parties | Nielsen 5 | High | Consequence stated beside the decision and in the confirmation | Irreversible | Fixed |
| A whole tile for the offense count; "Change deadline" is 36 px | Common region, Fitts | Low | One fact line; 44 px target | Proportion | Fixed |

### REC-03 Audit log

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| Nine module pills (36 px), two date fields and a search all at once before any entry | Hick, progressive disclosure, Fitts | High | Search and one Area select; dates behind "Date range" | Content first | Fixed |
| On a phone each entry is a "What happened" label with a right-aligned wrapped sentence; 3,727 px tall | Prägnanz, WCAG 1.4.8 readability | High | Day-grouped list: time and person, then the sentence left-aligned | A log is read as sentences | Fixed |
| The verification result appears only as a passing toast | Nielsen 1 | Medium | Keep the result on the page with the time checked | Evidence should stay visible | Fixed |
| "Export" is offered to people who cannot export | Nielsen 5 | Medium | Show only with the right permission | No refused actions | Fixed |

### REC-04 Data breach

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| Long unbreakable buttons push the page sideways (182 px at 390, 101 px at 768) | WCAG 1.4.10 | Critical | Short button on the current step; text wraps | Content must fit | Fixed |
| The step to do now is buried among six equal rows | Visual hierarchy, Von Restorff | High | Current step opened first with its template and one primary button | 72-hour deadline | Fixed |
| Message templates are always open, away from the step that sends them | Proximity, progressive disclosure | Medium | Template inside its step | Right text at the right moment | Fixed |
| Completed steps show no person; spec asks who and when | Nielsen 1, accountability | Medium | Record and show who | Audit trail | Fixed |
| Undo happens without confirmation; Copy buttons 36 px | Nielsen 5, Fitts | Medium | Confirm undo; 44 px | Avoid accidental changes | Fixed |
| Empty left column on desktop | Desktop width | Low | Summary and deadline beside the steps | Balance | Fixed |

### REC-05 Archive and deletion

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| The person who requested deletion is also shown "Approve" and gets an error | Two-person rule, Nielsen 5 | High | Requester sees "waiting for a second person" and who that is | Make the rule visible | Fixed |
| Nobody besides the requester may hold the permission, and the page does not say so | Nielsen 9 | High | Say when no second approver exists and how to give the permission | Otherwise the request waits for ever | Fixed on screen. The seed still has no second Records approver (see report) |
| Disabled "Delete" with the reason only in a hover title | WCAG 1.3.3 / 3.3.2, Nielsen 1 | High | Write the reason in the row; no disabled button | Touch users never see a title | Fixed |
| Results row reads "delete on Never" | Nielsen 2 | Low | "Kept permanently" | Plain words | Fixed |
| Deletion consequence is not unmistakable; five 36 px buttons | Nielsen 5, Fitts | High | Comparison table; confirmation names the data, the count and that it cannot be undone | Irreversible | Fixed |

### REC-06 Handover

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| "Export and mark done" creates no file and ignores an export error | Nielsen 1 and 9 | High | Produce the file, show the error, mark done only on success | The archive must really exist | Fixed |
| Role list uses check marks as though already done; raw dates like 2027-04-29 | Nielsen 2 | Medium | Plain list with readable dates | Do not imply completion | Fixed |
| Steps do not link to where the work is done | Nielsen 6 and 7 | Medium | Link to Roles, System and Archive when allowed | Shorter path | Fixed |
| On phones the step list pushes the details far down | Proximity | Medium | Each step carries its own details | One thing at a time | Fixed |

## Administration

### ADM-01 Users

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| "Reset backup codes" runs at once and cancels the person's old codes | Nielsen 5 | High | Confirm, naming the person and the effect | Can lock someone out | Fixed |
| The invite form offers sensitive roles, then refuses them | Nielsen 5 | High | Leave them out and explain how they are granted | Prevent the error | Fixed |
| Green "Active" pill on every row | Von Restorff | Medium | Mark only what differs (invited) | Highlight the exception | Fixed |
| Rows do not look clickable; long repeated cards on phone with college hidden | Signifiers, Nielsen 6 | Medium | Name, role and college per row with a chevron; search | Scannable | Fixed |

### ADM-02 Roles

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| The editor scrolls sideways: 306 px at 390, 220 px at 768 | WCAG 1.4.10 | Critical | One row per area with one access-level select | Fits any width | Fixed |
| 21 switches and 6 pill-like sensitive buttons at once; switches 50 × 30; 29–32 targets under 44 px | Hick, Fitts, cognitive load | High | Access level (None, View, Manage, Approve) per area; sensitive actions as checkboxes with explanations | 7 choices instead of 27 | Fixed |
| Saving a 🔒 change does not ask for the re-confirm code | Domain rule (manage roles is sensitive) | High | Confirmation lists who gains what, then asks the code | Role grants are high-stakes | Fixed |
| Locked base roles still look editable | Nielsen 5, signifiers | High | Read-only, with the reason | Locked means locked | Fixed |
| Asking again for a permission already waiting creates a second request | Nielsen 5 | Medium | Replace the waiting request | One decision per change | Fixed |
| "Waiting for approval" does not say who can approve; its 13 px text is 4.41:1 | Nielsen 1, WCAG 1.4.3 | High | Name the approver; darker token | Visible and actionable | Fixed |
| Save and Cancel only at the very bottom; Save disabled without a reason | Fitts, Nielsen 1 | Medium | Save area that stays in view and says why it is blocked | Feedback where you work | Fixed |
| List page: locked base roles first and cut off; a seven-rule panel with ticks always shown; empty right half with an arbitrary button | Nielsen 8, Hick, desktop width | Medium | Custom roles first; rules behind a disclosure | Common work first | Fixed |

### ADM-03 Approvals

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| A request does not explain what the permission allows, its scope, or what approving does | Nielsen 2 and 5 | High | Plain consequence and scope in each request | Informed second decision | Fixed |
| The title says "Waiting for you" even for your own request | Nielsen 1, two-person rule | Medium | Separate "needs your decision" from "your requests", naming who can decide | Accurate | Fixed |
| Decided requests do not show who decided or when | Accountability | Medium | Store and show both | Audit | Fixed |

### ADM-04 Watchers

The "no access" screenshot used Maria. The route needs Admin · Manage, so that state is correct; the screen was re-checked as Rico.

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| A red "Revoke" on every row | Von Restorff, Nielsen 8 | Medium | Quiet text action; red only in the confirmation | Red should mean danger now | Fixed |
| A separate tile just to say what a watcher can do | Common region | Low | One sentence under the title | Proportion | Fixed |

### ADM-05 System

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| No overall answer; four tiles each with a green pill and five "Verified" pills | Nielsen 1, Von Restorff | Medium | One overall sentence, then a list; marks only for problems | Answer "is it fine?" first | Fixed |
| Reopening after recovery needs two people, but no screen has that control | Two-person rule | High | Needs a voting-area control and shared state | Outside these files | Open: needs a control in the voting area and shared state |

### ADM-06 Settings

| Problem | Principle / criterion | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|
| Sign-out times are swapped: staff shown 15 minutes, students 30. The rules say staff 30, student ballot 15 | Nielsen 1, domain rule | High | Correct the numbers and say what each covers | Wrong security information | Fixed |
| Confirmations ask "Turn this on?" without naming the setting | Nielsen 5 and 6 | Medium | Name the setting in the title | Know what you confirm | Fixed |
| A pending setting does not say who must approve | Nielsen 1 | Medium | Name the approver and link when allowed | Actionable | Fixed |
| Right half of the desktop page is empty; switches are the only state signal | Desktop width, WCAG 1.4.1 | Low | One list with the state in words | Readable | Fixed |

## Verification after the redesign

- Click-through of J6 steps 4–7 and J7 (plus the Voting 1:30 PM numbers) at 1440 and 390 px: all 9 groups pass, no console errors. Numbers match review-checklist §D.
- 29 views (all 20 screens plus states) at 390, 768 and 1440 px, light and dark: no sideways scrolling, one `h1` each, no text below the contrast limit. A few views timed out while three browsers ran at once and were re-run alone.
- "Unnamed control" hits in the sweep are fields inside closed disclosure rows. Switches draw at 50 × 30 but their touch area is larger (shared component).
- `npx tsc --noEmit -p .` and `npx vite build` pass.
- Not tested with real users.

## Still open or outside these files

| Item | Where it belongs |
|---|---|
| Two-person reopening after recovery mode has no control anywhere | Voting area and shared state |
| Only Maria holds Records · Approve, so a deletion can never get its second approval until someone else is given it; the screen says so | Seed data / owner decision |
| `domain-rules.md` lists publishing as two-person; the TAL-04 spec and J6 use one person plus the re-confirm code. Behaviour kept | Owner decision |
| The public results page (PUB-12) does not mention the protest window; Home and News do | Public area |
| On phones, toasts can cover the top or the main button | Shared Toast |
| Table sort headers are 32 px | Shared DataTable |
| On phones the area tab row scrolls sideways; the current tab is kept in view | Shared LinkTabs |


# eHalalan heuristic evaluation

Started Dec 4. Findings are grouped by area; each area file lists every screen with problem, principle, severity, fix, reason and status. The rules the redesign follows are in [UX-RULES.md](UX-RULES.md).

| Area | File |
|---|---|
| Shared foundations and Candidates | this page |
| Voter Guide (own redesign, five-second test, walkthrough, user-test script) | [eval-guide.md](eval-guide.md) |
| Public site | [eval-public.md](eval-public.md) |
| Student portal, ballot, candidacy, party | [eval-student.md](eval-student.md) |
| Staff console, Info, screening, registry | [eval-staff.md](eval-staff.md) |
| Tally, records, administration | [eval-tally-records.md](eval-tally-records.md) |
| Voting control and polling place | [eval-voting.md](eval-voting.md) |

## Method
- `tools/audit.py` opened 105 views (every screen plus variants) at 390, 768 and 1440 px in light mode and 1440 px in dark mode, and measured text contrast, target size, sideways scrolling, heading count, unnamed controls, wrapped control labels and console errors.
- Screens were then reviewed against Nielsen's 10 heuristics, WCAG 2.2 AA and the laws of Hick, Fitts, Jakob, proximity, similarity, common region and Prägnanz.
- This is an expert review. No students have tested it yet; a short test with 5 first-time voters is the recommended next check.

Severity: **Critical** blocks a task or hides information · **High** likely to cause errors or exclude users · **Medium** slows or confuses · **Low** polish.

Dark-mode figures are complete for the public pages only: the dark-green fix landed while the sweep was running, so later pages were measured after it.

## Shared foundations

| Problem (measured) | Principle | Severity | Fix | Why | Status |
|---|---|---|---|---|---|
| Green text and icons in dark mode at 3.2:1 on tiles (18 public pages, incl. Menu and Sign in) | WCAG 1.4.3 | High | Separate lighter green for text in dark mode | Links and actions must be readable | Fixed |
| Every staff page at 390 px scrolls 17 px sideways because of the header (about 40 pages) | WCAG 1.4.10 reflow | High | Help moves into the Menu on small phones | Content must fit the width | Fixed |
| Tabs, filters, status and buttons all look like pills | Similarity, Jakob, Nielsen 4 | High | Tabs are underlined text; one component per job (UX-RULES §2) | People should know what a control does from its shape | Tabs fixed; filters and badges per area |
| Dropdowns have no arrow | Nielsen 6, signifiers | High | Down arrow on every select | A select looked like a text box | Fixed |
| Small buttons, filter pills, pagination and the Demo button are 36–40 px on phones | Fitts, project 44 px rule | Medium | 44 px below tablet width | Fewer mis-taps | Fixed in shared components |
| Dialog moved focus whenever the page behind it redrew | WCAG 2.4.3 focus order | High | Dialog effect runs only on open and close | Typing in a dialog was interrupted | Fixed |
| Pausing all voting did not stop online voting, and the banner said online voting was not affected | Nielsen 1; domain rule | Critical | Online ballots are refused during a full pause; banner text corrected | Wrong system state in an election | Fixed |
| Staff who can only view voting could not open the readiness and control pages needed to approve as a second person | Nielsen 3; two-person rule | High | Pages open with view access; actions are checked by the API | A second approver must be able to see what they approve | Fixed in routes; screens in voting area |

## Candidates (PUB-07)

| Problem (seen) | Principle | Severity | Fix | Why | Status |
|---|---|---|---|---|---|
| 17 position buttons shown at once | Hick, progressive disclosure, Nielsen 8 | High | Grouped list: university officers, then college councilors behind one picker with "your college" first | 7 officer choices plus 1 college choice instead of 17 equal ones | Fixed |
| Candidates start low on the page, below the filters | Visual hierarchy, user-centred design | High | Side list on desktop; one position control on phone | Candidates are the content. First card now at 343 px on desktop and 536 px on a phone | Fixed |
| Party name unreadable in dark mode (1.1:1) | WCAG 1.4.3 | Critical | Party shown as text on the card surface | Party is essential information | Fixed |
| Large initials block dominates; platform needs another page | Information hierarchy, Nielsen 6 | High | Small portrait; three platform points on every card | Students can compare without memorising across pages | Fixed |
| Election labels wrap onto two lines | Prägnanz | Medium | Native select | Scales to more elections | Fixed |
| "Choose up to 1" shown for single-seat races | Nielsen 2; code error | Medium | Correct seat wording | Plain, correct instructions | Fixed |
| Nothing says this is not the ballot | Nielsen 1 and 5 | High | "For reading only: you don't vote here" plus voting day or a link to vote | Prevents thinking a vote was cast | Fixed |
| No way to find a candidate by name | Nielsen 7 | Medium | Search across all positions | Students often know a name, not a position | Fixed |
| Compare controls compete with candidates | Von Restorff | Medium | 2–3 candidates: one "Compare" button; more: tick boxes and a bar | Controls appear only when they help | Fixed |
| No way to move to the next position without scrolling up | Fitts, Nielsen 7 | Low | Previous and Next under the list | Reading all positions is the common task | Fixed |

**Open:** on phones the first candidate is visible but only its top half fits the first screen. Moving the election choice into the position sheet would gain about 80 px; test with students first.

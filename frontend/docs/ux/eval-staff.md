# Heuristic evaluation: staff console (shell, Today, Info, screening, voter registry)

Evaluated Dec 4, before any source change in this area. Evidence: screenshots and measurements in
`%TEMP%/ehalalan-shots/audit` and `%TEMP%/ehalalan-shots/redesign-staff/before` (390, 768, 1024, 1440),
plus reading the screen source. Rules: `docs/ux/UX-RULES.md`.

Severity: **Critical** blocks or seriously slows a core task, or breaks a rule/permission. **High** causes
confusion or errors for many users. **Medium** adds effort or inconsistency. **Low** polish.

Abbreviations: N1–N10 = Nielsen heuristics. WCAG = WCAG 2.2.

Fixed in shared components before this pass (not repeated below): dark green contrast, console header overflow at
390, underlined tabs, select arrows, 44 px small buttons on phones, dialog focus.

## Console shell (StaffLayout)

| # | Problem (observed) | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| S1 | No secondary navigation. Info's News, Pages and Voting event can only be reached through search. Candidacy sub-pages only through dashboard links. | N6 recognition, N3 user control, IA, WCAG 2.4.5 Multiple Ways | Critical | One section navigation per module, defined in the shell: indented list under the active item on desktop, underlined links above the page on phone and tablet. | Primary and secondary navigation become two clear, predictable levels (Jakob). | Done: pages of the module listed under it (desktop) and behind one "Pages" control (phone, tablet) |
| S2 | Voter registry shows 7 equal tabs including rare Import and Refresh; at 390 the row is cut off at "Progress". | Hick, progressive disclosure, N8 | High | Daily views first (Voter list, Desk mode, Exceptions, Progress, Corrections); Import and Refresh under "More" / "List updates". | Common path first. | Done: five daily pages, then "List updates" |
| S3 | Sidebar badges are numbers with no unit; Registry shows "58" for Maria and "128" for Ana with different meanings; the screen reader label says "waiting" for both. | N2 match real world, N4 consistency, WCAG 2.4.6 | Medium | Each badge gets a spoken and hover label that says what it counts. | The number must mean something. | Done |
| S4 | The notification bell always has a red dot, even with nothing unread. | N1 visibility of status, Von Restorff | Medium | Show the dot only when there are unread items; say the count in the button name. | A permanent alarm stops being read. | Done |
| S5 | Pages for rare roles (watcher) and Ana show a sidebar with 1–4 items and no hint of scope. | N1 | Low | Show the person's scope (College C) under their name. | Users should know the data is limited. | Done another way: the user card shows the full title (it names the college) and college lists say "College C only" |

## STF-01 Staff sign-in

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Two eHalalan logos on one screen (layout logo and screen logo). | N8, Prägnanz | Medium | Remove the screen's own logo; keep "Staff console" in the eyebrow. | One identity mark. | Done |
| 2 | Seven demo role pills under the form compete with the real sign-in. | Hick, Von Restorff, N8 | High | Put demo accounts behind one "Demo accounts" disclosure with a plain list (name and role). | Form is the task; demo help is secondary. | Done |

## STF-02 Today

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | No obvious next action: hero only names the phase; for Maria at Campaign there is no primary button; list is not ordered by urgency. | Visual hierarchy, Fitts, N6 | Critical | Replace hero and stat tiles with a ranked work list; the first item is a "Do this next" tile with the one primary button. | The screen answers "what do I do now". | Done |
| 2 | Readiness is repeated up to 4 times (warning callout, hero chip, ring tile, list item). | N8, cognitive load | High | State readiness once, as a work item. | Repetition reads as 4 problems. | Done |
| 3 | Ring stat tiles squash text at 1024 and 390 ("5 / of / 7" stacked, "6,412 of 15,000 voters" broken). | WCAG 1.4.10 Reflow, readability | High | Replace tiles with one "Where things stand" list: label left, number right. | Rows reflow at every width. | Done |
| 4 | On a phone the first work item starts near y=920, below the first screen. | UX-RULES §1, content before decoration | Critical | Work list directly under the title. | Task in first screen. | Done |
| 5 | Facts are not permission-filtered: the system admin sees registration, readiness and screening; the watcher sees "Open cases" (STF-02 acceptance: watcher sees only turnout, timeline, certification invite); Ana sees an unscoped "Screening 0". | Permissions (domain rules), N2 | Critical | Filter facts by the same permissions as work items; scope screening to the college. | Rule correctness. | Done |
| 6 | "Today's log" shows entries weeks old, truncated mid-sentence, with mixed time formats (08:00 vs 5:00 PM). | N2, N4, readability | Medium | Rename to "Recent activity", full sentences, one time format with date, vertical list. | Honest and readable. | Done |
| 7 | Voting phase: two hero buttons plus a primary "Resume voting" compete. | One primary (UX-RULES §2), Von Restorff | High | Only the next action is primary; monitoring links are plain links. | Pause must stand out. | Done |
| 8 | Watcher view is mostly empty; Setup hero says only "Setup" and shows an empty "Turnout by college" tile. | N1, N10, empty states | Medium | Plain sentence about the phase and what comes next; no empty chart. | First-time users need orientation. | Done |
| 9 | Chart labels overlap at 1024; Chart/Table switch overlaps the bars at 1440 (watcher). | Prägnanz, WCAG 1.4.10 | Medium | Give the chart the full content width; show per-college turnout as labelled bar rows. | Labels never collide. | Done: one labelled bar per college, drawn to true scale |

## STF-03 Search (overlay)

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Before typing, the dialog gives little help about what can be searched; results have no visible count and "Students (masked, logged)" is terse. | N6, N10 | Low | One hint line with examples; plain group notes ("IDs are partly hidden. Searches are logged."). | Sets expectations about logging. | Done |

## STF-04 Notifications

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Every item is bold with a dot; audit noise is mixed with items that need action; order is by time only. | Visual hierarchy, Von Restorff | High | Two headed groups: "Needs your action" first, then "Updates"; bold only unread. | Action items are found at a glance. | Done |
| 2 | Pill squeezes the title at 390. | Reflow, Pill rule | Medium | Remove pills; the group heading carries the state. | Fewer decorations, more room for words. | Done |

## STF-05 Help and first-login tour

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Help for all modules is shown at once in a long scroll; the dialog title scrolls out of view. | Progressive disclosure, Hick, N10 | Medium | Open the topic for the current page; other topics collapsed. Only modules the person can use. | Help in context. | Done |

## INF-01 Elections

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | "New election" and "New from previous" both open the same page. | N4, Hick | High | One "New election" button. | Two buttons that do one thing mislead. | Done |
| 2 | Row click and a per-row "Edit setup" button do the same; "Kind" and "Mode" columns repeat the same values. | N8 | Medium | Name is the link; show kind and mode as one plain line; row actions as text links (Setup, Guide, Voting event). | One clear target per row, useful actions. | Done |
| 3 | A pill on every row; phone cards are tall label/value stacks with no visible action. | Pill rule, reflow | Medium | Compact phone rows; phase as text, pill only for "Voting open". | Faster scanning. | Done |

## INF-02 Election setup editor

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Seven tabs inside a tile; at 390 the row scrolls sideways and hides most of them. | Hick, UX-RULES §2 (5 or more: list or select) | High | Grouped step list beside the form on desktop; "Section" picker on phone; Previous/Next at the bottom. | All sections visible and ordered. | Done |
| 2 | No sign of unsaved changes; leaving a section silently loses nothing but gives no cue. | N1, N5 | Medium | Show "Unsaved changes" next to Save and mark the section. | Prevents false confidence. | Done: message beside Save (sections are not marked one by one) |
| 3 | Narrow form floats in a very wide tile. | Layout, line length | Low | Form column at readable width beside the section list. | Uses desktop width. | Done |
| 4 | Link to the filing guide is the only path to INF-04 and is easy to miss. | N6 | Low | List "Filing guide" and "Voting event" in the section list. | Related tasks in one place. | Done |

## INF-03 Voting event

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Overflows sideways by 67 px at 390. | WCAG 1.4.10 Reflow | Critical | Stack election rows; controls wrap below names. | No sideways scroll. | Done |
| 2 | Election names wrap one word per line beside the controls. | Readability | High | Name gets the full row; controls below on phone. | Legible. | Done |
| 3 | Switches measure 50 x 30. | WCAG 2.5.8 (24 px met), Fitts 44 px rule | Low | Switch rows are full-height labels (shared component). | Bigger target. | No change needed: the shared switch already extends its hit area to about 58 x 46 px |

## INF-04 Filing guide builder

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | 12 checkboxes and 6 size inputs shown at once; checkboxes 25 px high; 2280 px tall on phone. | Hick, Fitts, progressive disclosure | High | One row per document with a summary ("Required · template · 5 MB"); open one to edit. | Edit one thing at a time. | Done |
| 2 | Save is only at the very bottom. | Fitts, N1 | Medium | Sticky save bar that appears when something changed. | Save is always reachable. | Done |
| 3 | "Guide text" heading and field label duplicate each other. | N8 | Low | Keep one. | Less noise. | Done |

## INF-05 News

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | "Published" pill on 10 of 11 rows, so the one draft does not stand out. | Von Restorff, Pill rule | Medium | Pill only for drafts; published shows its date as text. | The exception is visible. | Done |
| 2 | Phone list is 2088 px of label/value cards. | Reflow, cognitive load | Medium | Compact rows: title, date line. | Scannable. | Done |

## INF-06 News editor

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Side box is titled "Publish" even when the post is already published. | N1, N2 | Low | Title reflects state ("Draft" / "Published"). | Truthful status. | Done |

## INF-07 Pages and documents

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Category pills in the Type column. | Pill rule | Medium | Group by Pages and Documents with headings. | Grouping instead of decoration. | Done |
| 2 | "Edit text" only shows a toast: a dead end that looks like an editor. | N5, N9, "anything that looks clickable works" | High | Open a real text dialog that saves through savePage; if the API has no body, say so inline instead of offering a button. | No fake controls. | Done: the dead-end button is gone; pages say they are edited in the full system and link to the public page |

## INF-08 New election from previous

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Two lists (copied, not copied) sit as equal blocks; fine overall. | N8 | Low | Keep; tighten into one summary tile beside the form. | Already clear. | Kept; added a way back |

## CNS-01 Candidacy overview

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Counts are status pills used as category links; zero rows get equal weight. | Pill rule, N8 | High | One "Needs you" list with only non-zero work; first has the primary button; all statuses as a plain count list. | Work before numbers. | Done |
| 2 | "Still open: Business Manager, College Councilor, College C, College Councilor, College D…" is unreadable. | N2, readability | Medium | Say how many seats are open and list them one per line behind "Show". | Comprehensible. | Done |
| 3 | Venue repeated in each deadline. | N8 | Low | Show venue once. | Less repetition. | Open (low): the venue is part of each deadline label |

## CNS-02 Screening queue

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Opens on "All" (28 rows) instead of the work to do. | Default to context, Hick | High | Default view "To screen"; keep ?filter= links working. | The queue is the work. | Done |
| 2 | Six filter pills. | UX-RULES §2 (5+ = select) | Medium | One "Show" select with counts. | One control. | Done |
| 3 | Phone page is 5618 px of 7-line cards. | Reflow, cognitive load | Critical | Compact rows: name, position and party, status, oldest first. | Triage on a phone. | Done |
| 4 | "Fix by" column is empty for most rows and wraps at 768; pill on every row; rows do not look clickable. | N8, N6 | Medium | Merge fix-by under status; candidate name is a link with a chevron. | Fewer columns, visible action. | Done |

## CNS-03 Application review

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | 6 pills and 18 buttons for documents, including disabled "Accept" on accepted documents. | Hick, N8 | Critical | One row per document: state as text, "View" always, Accept / Needs fixing only while undecided; "Change" for decided ones. | Only possible actions shown. | Done: state as text, accepted documents show only "View"; "Change to needs fixing" appears once the document is open |
| 2 | On a phone the decision sits after documents and history (below 1900 px). | Fitts, task order | High | Status summary and "Go to decision" at the top; decision before history. | The outcome is reachable. | Done: the "next step" panel is first on phones |
| 3 | No way back to the queue and no next application. | N3, efficiency (N7) | High | Back link above the title; "Next to screen" after the decision. | Repeated work without detours. | Done |
| 4 | Four decision buttons of similar weight. | Hick, Von Restorff | Medium | Approve primary, Send fix notice secondary, Recommend and Deny as text. | Common path first. | Done |

## CNS-04 Hardcopy desk

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | "Extend or deny" and "Open the application" go to the same page. | N4, N8 | Medium | One link: "Extend, deny or open the application". | One path, one link. | Done |
| 2 | No list of who is still expected. | N6 recognition | High | "Waiting for hardcopy" list with due date; pick one without typing. | Faster desk, fewer typos. | Done |
| 3 | After receiving, the field keeps the old reference. | N7 efficiency | Medium | "Next pack" clears and refocuses the field. | Repeated work. | Done |

## CNS-05 Parties

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Pending party is not surfaced; Prev/Next pagination shown disabled on 3 rows. | N8, hierarchy | Medium | "Waiting for your decision" first with Approve / Reject; others listed below; no pagination for one page. | Decisions first. | Done |

## CNS-06 Campaign materials

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Pending and decided materials are mixed. | Hierarchy, Hick | High | Tabs "Waiting" (default) and "Decided". | The queue shows the queue. | Done |

## REG-01 Voter list

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Four stat tiles repeat the filters and push the list down. | N8, content first | High | One summary sentence; counts live in the filter. | List starts sooner. | Done |
| 2 | Six filter pills. | UX-RULES §2 | Medium | One "Show" select with counts. | One control. | Done |
| 3 | A pill on every row; IDs and "College C" wrap at 768; phone page 5180 px. | Pill rule, reflow | High | Compact rows with status as text and dot; ID never wraps. | Readable list. | Done |

## REG-02 Import wizard

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | The list shows as frozen at every demo moment, including Setup and Preparation, so the wizard can never be used. | Domain rules (freeze on Apr 22), N1 | Critical | Derive "frozen" from the moment's readiness / freeze date in registry.ts. | Behaviour must follow the calendar. | Done: frozen from the freeze date on the demo clock (registry.ts) |
| 2 | Step bar sits alone in its own tile. | Containers rule | Low | Steps above the step content without a tile. | Less chrome. | Done |

## REG-03 Refresh (what changed)

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Save is at the very bottom, disabled, with the reason far from it. | N1, N9 | Medium | Summary and Save with its reason at the top; samples below. | State and action together. | Done |
| 2 | Three stat tiles for three numbers. | Related facts = one tile | Low | One summary list. | Grouping. | Done |

## REG-04 Desk mode

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | On a phone, after a scan the student card and Approve are about 1340 px down, below a large camera box and demo buttons. | Fitts, N7, task speed | Critical | When a student is loaded, their card replaces the scanner at the top; sticky Approve bar. | One glance, one tap. | Done |
| 2 | Demo buttons are mixed with real controls. | N8, N2 | High | Put them under a "Demo shortcuts" disclosure. | Staff do not mistake them for features. | Done |
| 3 | "142 approved today" looks like a button. | "Looks clickable is clickable" | Low | Plain text in the subtitle. | Honest affordance. | Done |
| 4 | Check rows look like buttons; progress and attention tiles compete with the scan. | Hierarchy, common region | Medium | Plain checklist text; queue facts as a quiet side list. | Focus on the student. | Done |

## REG-05 Exceptions

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Group headings repeat the count shown in the side box; 12 row actions of equal weight. | N8, Hick | Medium | Group filter with counts; each row one main action "Fix", "Student help" as a quiet link. | One obvious step. | Done |

## REG-06 Progress and reminders

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | 20 reminder buttons (two per college). | Hick, N8 | Critical | One row per college with one "Send reminder" that offers Waiting or Not started in the confirm dialog; own college first. | 10 decisions instead of 20. | Done: one "Remind" per college that asks who; two clear buttons when there is one college |
| 2 | Four stat tiles above the table. | Grouping | Low | One summary line. | Less chrome. | Done |

## REG-07 Corrections

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Two green primary buttons can appear ("Apply" and "Give second approval"). | One primary per view | High | Only the oldest waiting item is primary; others tonal. | Von Restorff. | Done |
| 2 | "Ana P.." double period. | N4 | Low | Fix the sentence. | Polish. | Done |
| 3 | Deciding a correction sent the student nothing (notice N-13 was missing; found by the student-area evaluation). | N1, handoff message catalogue N-13 | High | decideCorrection sends "Your voter information: {status}" with the reason; the toast says the student gets a notice. | The student learns the outcome. | Done |

## REG-08 Student help

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| 1 | Three actions with no guidance about which one fixes which problem. | N6, N10 | Medium | Each action has a one-line "use this when"; the likely fix (bounced: change email; else resend) is primary. | Low-literacy users choose correctly. | Done |
| 2 | "Back to exceptions" is shown even when the person came from the voter list or search. | N3 | Low | Back link to the voter list; exceptions reachable from section nav. | Predictable. | Done |

## Cross-screen (DataTable)

| # | Problem | Principle | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| D1 | Phone cards print every column as a label/value row, so lists are several thousand pixels tall. | Cognitive load, reflow | High | New optional `phoneRow` renderer for a compact row; default cards get tighter. Existing props unchanged. | Other areas keep working. | Done: used by Elections, News, Queue and Voter list |
| D2 | Pagination controls appear even when there is only one page. | N8 | Medium | Hide when one page. | No dead controls. | Done |
| D3 | Many filters become a row of pills. | UX-RULES §2 | Medium | Use a select when there are 5 or more filters, underlined tabs below that. | Same component for the same job. | Done |

## Verification (after the redesign)

- Screenshots at 390, 768, 1024 and 1440, light and dark: `%TEMP%/ehalalan-shots/redesign-staff/after`.
  Checked for one `h1`, sideways scrolling, console errors, contrast, unnamed controls and small targets.
  Flags that came from live theme switching, content inside closed sections, or the PC running out of
  memory were measured again with a fresh page load and were clean.
- Click-through at 1440 and 390 (`redesign-staff/journeys.py`): J5 steps 1 to 5, J3 step 6, J6 step 2 and
  J7 step 2 all pass with no console errors.
- Empty, server-down, no-access and not-found states, and correction notice N-13 (`redesign-staff/states.py`): pass.

## Still open (outside these files)

| Item | Where | Severity |
|---|---|---|
| Checkbox label is only one text line high (about 25 px), so the tap target depends on a wrapper (done locally on the hardcopy desk only) | `components/ui/Controls.tsx` | Medium |
| Switch measures 50 x 30; its hit area is extended invisibly, but under 44 px tall by measurement is possible | `components/ui/Controls.tsx` | Low |
| `ListRow` rounds its own corners, which bends the divider lines in a `ListGroup` (overridden locally) | `components/ui/ListRow.tsx` | Low |
| A not-found or server-down state has no `h1` unless the screen keeps its own title outside `ScreenState` | `components/patterns/States.tsx` | Low |
| The floating Demo button covers content on phones | `demo/DemoBar.tsx` | Low |
| Candidacy deadlines repeat the venue (CNS-01 #3) | `mock/api/screening.ts` | Low |

# Public site: heuristic evaluation (redesign, Dec 4)

Scope: PUB-01 to PUB-21, PUB-24 and the shared header, menu and phone navigation. PUB-22 (practice ballot) and PUB-23 (sign in) belong to other areas.

Evidence: audit screenshots and `report-*.json` (`ehalalan-shots/audit`), plus extra "before" captures of other moments and states (`ehalalan-shots/redesign-public/before`), and the screen source. Binding rules: `docs/ux/UX-RULES.md`.

Severity: **Critical** breaks an election rule or blocks the task · **High** most users will struggle or be misled · **Medium** slows people down · **Low** polish.

Status: Planned → Fixed / Not fixed (reason).

## Shared: header, menu, phone navigation

| ID | Problem (seen) | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| S1 | Desktop header has 7 links **and** a Menu button that opens the same 7 links again among 20 others. | Hick; Nielsen 4 consistency, 8 minimalism | High | Desktop: the button becomes "More" and lists only pages that are not in the header. Phone: "Menu" lists only pages that are not in the bottom pill. | Each page has one obvious place; fewer choices to read. Changes `screens-and-routes.md` §7 ("Menu lists every public page"): every page is still one tap away through header, pill or menu. | Fixed |
| S2 | No "Vote" link in the desktop header, although the phone pill has it. On voting day desktop users must find it in the Menu. | Nielsen 4; Fitts; recognition over recall | High | Header order: Home, Candidates, Vote, Results, then News, Schedule, Guide. Elections moves to More and the footer. | Same first four places on every device; the main election task is always visible. | Fixed |
| S3 | Every header item is a pill (current page, Menu, Sign in), so navigation, actions and filters look alike. | Similarity; Von Restorff; Jakob | Medium | Primary navigation is underlined text; Menu is a text button; only Sign in keeps a button shape. | One visual language per job (UX-RULES §2). | Fixed |
| S4 | No footer. Secondary pages (About, Documents, Privacy, Polling places, staff sign-in) exist only inside the Menu dialog. | Jakob's law; Nielsen 6 recognition | Medium | A quiet footer with the secondary links. | Websites put these at the bottom; primary and secondary navigation become visibly different. | Fixed (footer links are 44 px or larger on phones) |
| S5 | Menu does not mark the current page. | Nielsen 1 visibility; WCAG 2.4.8 | Low | `aria-current` and bold green text on the current page. | Users know where they are. | Fixed |
| S6 | Dark theme: "Menu", "Sign in" and green links measured 3.21:1 in the old audit. | WCAG 1.4.3 | High | Already fixed by the shared `text-green` token; re-measure after the redesign. | | Fixed (re-measured: no low contrast in light or dark; floating pill forced to solid white, which cures the 4.46:1 inactive labels in dark mode) |
| S7 | Loading and "server busy" states on Home, detail pages, Compare and Officials have no `h1` (measured h1=0). | WCAG 1.3.1, 2.4.6; Nielsen 1 | Medium | Keep a page title while loading or failing (`PageState` helper). | Screen-reader users and everyone else know which page failed. | Fixed (loading, errors and server busy keep one `h1`; measured on 20 routes with `server_down`) |

## PUB-01 Home

| ID | Problem (seen) | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| H1 | Two competing headlines: `h1` "Campaign period" and a larger hero "Meet your candidates". | Visual hierarchy; Prägnanz | High | One headline: the thing to do now is the `h1`, inside the single hero, with the election and phase as eyebrow. | A first-time visitor reads one sentence and one button. | Fixed |
| H2 | Six to eight tiles each with their own button or link ("Choose", "Try the ballot", "See candidates", Quick links). Candidates is offered three times, Practice twice. | Hick; Nielsen 8; common region | High | Hero (one primary) → one "also" list for the phase → dates → news. Remove Quick links and duplicate tiles. | Related choices sit in one list; nothing is offered twice. | Fixed |
| H3 | Candidate avatar stack shows the first three surnames only, with clipped initials ("KA", "FC", "LD"). | Electoral neutrality; Gestalt (figure) | High | Remove the stack; state the number of candidates in plain words. | No candidate gets extra exposure. | Fixed |
| H4 | "Live count" tile draws decorative bars of unequal height before showing any data. | Neutrality; Nielsen 2 (match real world) | High | Replace with a text row "Live count · Unofficial". | A fake chart reads as a ranking during voting. | Fixed |
| H5 | A student who voted in the SSC election but still has a college ballot sees no way to finish (button hidden). | Domain DEC-17; Nielsen 3 user control | Critical | Show the reference, say how many ballots are left, keep "Finish voting". | Ballots can be skipped and finished before close. | Fixed |
| H6 | Recovery mode and paper-supported mode are ignored: "Vote now" still shows. | Domain §12, DEC-13; Nielsen 1, 5 error prevention | High | Recovery: "Voting is closed for now", link to status. Paper: "Voting is held on paper", link to polling places. | Never send people into a flow that cannot work. | Fixed |
| H7 | Signed-in students who are waiting or need attention get the visitor message ("Register now"). | User-centred design; Nielsen 1 | High | Hero follows the student's own status: show QR code, or see what to fix; on voting day, unregistered students are told to vote on-site (AUD-29). | The next step differs by person. | Fixed |
| H8 | At 390 px the countdown to voting and the tasks are buried under a half-width "Candidates" tile with empty space beside it. | Gestalt; white space; responsive design | Medium | Phone: one column. Desktop: hero + dates side by side, tasks + news below. | Intentional layout at each width. | Fixed |
| H9 | "Compare" button says "Choose" and goes to the whole candidate list. | Nielsen 2; WCAG 2.4.4 link purpose | Medium | "Compare candidates" row opens the compare chooser. | Link text says what happens. | Fixed |

## PUB-02 News list

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| N1 | Six category chips as a wall of pills; at 390 px "Resolution" is cut and three options are hidden off-screen. | Hick; UX-RULES §2; WCAG 1.4.10 | High | Desktop: category side list. Phone/tablet: a labelled select. | All options are reachable and the control looks like a filter. | Fixed |
| N2 | The election filter required by the spec is missing. | Spec PUB-02; Nielsen 7 | Medium | Add an "Election" select kept in the URL. | Completes the required behaviour. | Fixed |
| N3 | Posts are a two-column card grid, so "newest first" zig-zags. | Gestalt continuity; reading order | Medium | One chronological list with rows. | Eyes move down one path. | Fixed |
| N4 | Category is a blue status pill on every card. | Von Restorff; UX-RULES §2 (pills only for state) | Medium | Plain text "Apr 13 · Meeting". | Metadata is not a status. | Fixed |
| N5 | Empty state says "No posts match" even when there is no filter. | Nielsen 9; clarity | Low | Separate "No news yet" and "No posts match" with Clear filters. | The advice fits the cause. | Fixed |

## PUB-03 News post

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| P1 | "Back to News" sits below the body as a large button; "Share" floats far away at the right edge. | Nielsen 3; proximity; Jakob | Medium | "All news" link above the title; Share under the article. | Back is where people look; share belongs to the text. | Fixed |
| P2 | Desktop leaves most of the page empty and offers no next read. | Use of width | Low | "More news" list beside the article. | Keeps people oriented. | Fixed |
| P3 | Category shown as a pill glued to the title. | UX-RULES §2 | Low | Plain eyebrow text. | Less noise. | Fixed |

## PUB-04 Schedule

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| C1 | Countdown "7:59:58" has no units; low-literacy users may read it as a time of day. | Nielsen 2; cognitive load | High | Words with units ("7 hr 59 min") plus the date. | Readable without decoding. | Fixed |
| C2 | Desktop hero stretches into a tall, almost empty green block. | Aesthetic-usability; Prägnanz | Medium | Hero keeps its natural height beside the timeline. | Size should match importance. | Fixed |
| C3 | "Timeline" and "List" show the same order and data. | Nielsen 8 | Low | Keep the toggle (spec); List groups "Coming up" first and "Already happened" after. | Each view answers a different question. | Fixed |
| C4 | Time zone is not stated. | Spec PUB-04; Nielsen 2 | Low | "Times are Philippine time." | Removes doubt. | Fixed |
| C5 | Eleven dates in one undifferentiated column; a student cannot tell which ones ask something of them. | User-centred design; student journey; cognitive load | Medium | A short "For you" line on the dates where a student acts (registration closes, voting day, protest window), taken from the domain rules; nothing new is invented. | Understandable at a glance. | Fixed |

## PUB-05 Elections

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| E1 | Two pills per card, repeating "Campaign" and "Online and on-site" three times. | UX-RULES §2; Von Restorff | Medium | Rows with name, who can vote and mode as plain text; one phase word as state. | Differences become visible. | Fixed |
| E2 | A signed-in student cannot tell which elections are theirs. | User-centred design; recognition | Medium | "You vote in this election" under their elections. | Default to the person's context. | Fixed |
| E3 | "See details" looks like a link but the whole card is the target. | WCAG 2.4.4; clickable looks clickable | Low | Whole row with chevron. | One clear target. | Fixed |

## PUB-06 Election detail

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| D1 | The archived paper election says "You must be on the voter list and registered to vote online" and lists today's polling places. | Nielsen 2; correctness | High | Past and paper elections say voting was (is) on paper; no registration advice. | Wrong instructions destroy trust. | Fixed |
| D2 | 17 position rows, ten of them "College Councilor … Choose 1"; at 390 px who can vote and the dates are three screens down. | Hick; progressive disclosure; hierarchy | High | Key facts first; the ten councilor seats fold into one disclosure row (the student's own college shown). | The common questions are answered first. | Fixed |
| D3 | Four separate tiles for related facts, one with an "All" text button. | Common region; WCAG 2.5.8 ("All" 29 px wide) | Medium | One facts tile with headings; link "See all polling places". | Fewer boxes, clearer link. | Fixed |
| D4 | No way back to the elections list except the browser. | Nielsen 3 | Low | "All elections" link. | | Fixed |

## PUB-07 Candidates and parties (already redesigned: real defects only)

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| K1 | With 3 chosen, the reason other boxes are disabled is only in a `title` tooltip, invisible on touch and keyboard. | WCAG 3.3.2; spec acceptance "disabled with 'You can compare up to 3.'" | High | Show "You can compare up to 3." in the helper line. | The rule is visible when it applies. | Fixed |
| K2 | Changing election keeps the old ticks, which silently count against the limit of 3. | Nielsen 1, 5 | Medium | Reset search and selection when the election changes. | No hidden state. | Fixed |
| K3 | Two fast clicks before redraw can select a 4th candidate. | Nielsen 5 | Low | Cap the selection inside the toggle. | Rule enforced, not only drawn. | Fixed |

## PUB-08 Candidate profile

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| R1 | A withdrawn or disqualified candidate is said to be "not on the ballot", even after ballot lock when the name stays on it. | Domain DEC-40 | Critical | Wording follows ballot lock: "Their name stays on the ballot with a notice." | Voters must not be told something false. | Fixed |
| R2 | The page never says it is not the ballot. | UX-RULES §9; distinguish browsing from voting | Medium | "For reading only: you don't vote here." | Prevents false belief of having voted. | Fixed |
| R3 | "Compare with others" opens the list, not a comparison; there is no plain way back. | Nielsen 3; WCAG 2.4.4 | Medium | Back link to the position; "Also running" list; compare goes straight to the comparison when 2–3 run. | One step to the promised thing. | Fixed |
| R4 | Three tiles plus boxed platform points (box inside box) for a few lines of text. | Prägnanz; UX-RULES §3 | Medium | One profile tile with headings and a numbered list. | Reads as one person's page. | Fixed |

## PUB-09 Party page

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| Y1 | "Slate" mixes 2027 candidates with 2026 officers in one 17-row list. | Nielsen 2; grouping | High | Group by election; past elections behind a disclosure. | A voter must not think past candidates are running. | Fixed |
| Y2 | A full-width card contains only the words "Party Alpha" again. | Nielsen 8 | Medium | Party colour and name become the eyebrow; remove the card. | No empty decoration. | Fixed |
| Y3 | No way back to the parties list. | Nielsen 3 | Low | "All parties" link. | | Fixed |

## PUB-10 Compare

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| M1 | At 390 px only the first candidate is visible; the second is off-screen. "Publish the council budget every month" is cut. | Neutrality; WCAG 1.4.10 reflow | Critical | Phone: labelled rows with every candidate under each label. Replaces the spec's "swipe 1 of 3". | All candidates get equal exposure without a hidden gesture. | Fixed |
| M2 | Comparing by URL shows candidate names during Screening, before the official list. | Domain: no names before the official list | Critical | API refuses until the list is published; page explains the date. | Equal treatment before the list is final. | Fixed (API refuses with `not_public`) |
| M3 | Column order follows the order boxes were ticked. | Neutrality; DEC-28 | High | Alphabetical by surname. | Same order as everywhere else. | Fixed |
| M4 | Different positions shows a red "We couldn't load this · Try again". | Nielsen 9 | High | Plain explanation and a list of comparisons that work. | Retrying can never fix it. | Fixed |
| M5 | Menu "Compare candidates" lands on a dead end that sends you elsewhere. | Recognition over recall | Medium | Chooser: positions with two or more candidates. | The task can start here. | Fixed |
| M6 | Withdrawn or disqualified notice is not shown when comparing; no "not the ballot" line. | UX-RULES §9; DEC-40 | Medium | Add both. | | Fixed |

## PUB-11 Live turnout and tally

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| L1 | With the live tally on, "Candidate 1" gets the dark bar and the others pale ones. | Neutrality | Critical | One bar colour for every candidate; blank stays grey. | No candidate looks like the leader by decoration. | Fixed |
| L2 | After close the page still says "Live turnout · refreshes every 30 seconds". | Nielsen 1, 2 | High | "Final turnout" and "Voting has closed". | Honest status. | Fixed |
| L3 | An active pause appears only at the bottom of "Voting window". | Nielsen 1; hierarchy | High | Warning at the top while a pause is active. | Affects what a voter does now. | Fixed |
| L4 | A large blue box "The live count is off" sits above the turnout number. | Content before explanations; UX-RULES §1 | Medium | One quiet line inside the turnout tile. | The number is what people came for. | Fixed |
| L5 | A paused live tally looks the same as "off": no reason, no next-update time. | Spec PUB-11 | Medium | Paused message with reason; "next update" time. | Completes required states. | Fixed (paused: reason from the public timeline, API code `live_tally_paused`; no candidate numbers sent) |
| L6 | A second "Unofficial" pill repeats the label in a footnote. | UX-RULES §2 | Low | Keep one large label at the top. | | Fixed |

## PUB-12 Results

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| T1 | 17 large chart cards, each with its own Chart/Table switch and the same footnote: 6,304 px at 390 px. Finding one winner means scrolling for screens. | Hick; progressive disclosure; Nielsen 8 | Critical | A "Who won" list, one row per position; the bars open on demand (President open). | Scan first, detail when wanted. | Fixed |
| T2 | Election chips cut off "SSC 2026" at 390 px and look like actions. | UX-RULES §2; WCAG 1.4.10 | High | Underlined link tabs. | They switch views of results. | Fixed |
| T3 | Green hero and "Runner-up" card for President only; other positions look minor. | Equal prominence; hierarchy | Medium | Every position has the same row; turnout moves to a summary tile. | One rule for all races. | Fixed |
| T4 | Blank votes are only a footnote; spec asks for a grey blank bar. | Spec PUB-12 | Medium | "Left blank" bar in grey. | | Fixed |
| T5 | No party scoreboard (spec element). | Spec PUB-12 | Low | "Seats won" lines, alphabetical. | Derived from the published winners. | Fixed |
| T6 | "Certified by Maria R. and Jose C.. Version 1." (double full stop). | Aesthetic-usability | Low | Fix punctuation. | | Fixed |
| T7 | By-college breakdown and turnout compared with 2026 (spec) are not on the page. | Spec PUB-12 | Low | Not in this redesign (new content, not a usability defect of what exists). | | Not fixed: missing feature, listed in report |

## PUB-13 Results reveal

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| V1 | At 390 px the "Next position" button is below the first screen, under the navigation. | Fitts; UX-RULES §1 | High | Next sits inside the winner card. | The only action is always reachable. | Fixed |
| V2 | Winner, share and margin appear twice (hero and card below); a tile holds only a progress bar; an empty "Revealed so far" panel fills half the desktop. | Nielsen 8; cognitive load | Medium | One winner card, bars below, the running list only once it has content. | Less to read per step. | Fixed |
| V3 | No way back one position. | Nielsen 3 | Medium | "Previous" action. | Missed names can be re-read. | Fixed |
| V4 | Spec's share action missing; auto-play missing. | Spec PUB-13 | Low | Add "Copy link". Auto-play not added. | Moving content would need pause controls (WCAG 2.2.2). | Fixed (copy link). Auto-play not added: WCAG 2.2.2 |

## PUB-14 Elected officials

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| O1 | One 17-row list; the position is bold and the person's name is small grey. | Hierarchy; grouping | Medium | Groups (university officers, college councilors) in two columns; name bold. | People look for names. | Fixed |
| O2 | The tie row has no avatar and breaks the alignment. | Similarity | Low | Same row shape with a neutral mark. | | Fixed |
| O3 | No link to the numbers behind the roster. | Nielsen 7 | Low | "See full results"; names open profiles. | | Fixed |

## PUB-15 About ELECOM

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| A1 | "College representatives" is only the ten college names: no representative, no action. | Nielsen 8; meaningful content | High | List the representatives known, by college, and link to desks. | A section must answer its heading. | Fixed |
| A2 | University commissioners and college staff are mixed in one list. | Grouping | Low | Split the two. | | Fixed |

## PUB-16 Voter guide

Handled separately, see `eval-guide.md` (the owner asked for a special redesign of the Voter Guide; `PUB-16-Guide.tsx` is not edited in this pass).

## PUB-17 Rules and documents

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| U1 | Rows look like plain text; nothing says they download. | Clickable looks clickable; Nielsen 6 | High | Each row ends with "Download" and an arrow icon. | Predictable result. | Fixed |
| U2 | At 768 px three narrow columns wrap file names. | Responsive design | Low | One column until desktop. | | Fixed |

## PUB-18 Polling places

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| Q1 | Ten cards repeat the same voting and desk hours; 1,895 px at 390 px. | Nielsen 8; cognitive load | High | Shared hours once; ten short rows. | Only differences are listed. | Fixed |
| Q2 | A signed-in student must find their college among ten. | Default to own context | Medium | "Your polling place" shown first. | | Fixed |
| Q3 | A paused college is not marked here during voting. | Nielsen 1 | High | "On-site voting paused" on that row and a notice. | Saves a wasted walk. | Fixed |
| Q4 | The page lists places but not what happens there. | Student journey; Nielsen 10 | Medium | Three short steps (bring your CMU ID, get a one-time code from the officer, vote on the kiosk), as already written in the domain rules. | A first-time voter knows what to expect before walking. | Fixed |

## PUB-19 Help

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| F1 | No contact details, although the spec asks for them and the page is where people look. | Spec PUB-19; Nielsen 10 | High | "Talk to someone": ELECOM office and college desks. | Some problems need a person. | Fixed |
| F2 | When email is down the ladder still says "ask for a new code". | Domain §12; Nielsen 1 | Medium | Notice "Email codes are delayed. You can vote at your college polling place now." | | Fixed (new `getHelpState`) |
| F3 | After sending there is no way to report something else. | Nielsen 3 | Low | "Send another report". | | Fixed |
| F4 | Desktop stretches the steps card to the height of the form. | Aesthetic-usability | Low | Natural heights. | | Fixed |
| F5 | Accessibility help is only a paragraph inside the guide; the settings it mentions need sign-in. | Owner standard; WCAG 3.2.6 consistent help | High | "Accessibility help" on this page, linked from the footer and menu, using only documented facts (officer help, kiosk text size and Read aloud, keyboard and screen reader). | Findable by anyone without signing in. | Fixed |
| F6 | Help is organised as "a list and a form", not around what the student is stuck on. | User-centred design; student journey | Medium | "What do you need help with?": code, accessibility, talk to someone, then report. Details open on demand. | A hurried student finds their case at a glance. | Fixed |

## PUB-20 Privacy

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| I1 | The short notice is stretched into a large empty card beside the form. | Prägnanz; use of width | Low | Notice as reading text; only the form is a tile. | The form is the region you act in. | Fixed |
| I2 | After sending there is no way to send another request. | Nielsen 3 | Low | "Send another request". | | Fixed |

## PUB-21 Status and timeline

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| W1 | Says "eHalalan is working normally" during a College C pause and in recovery mode. | Nielsen 1; honesty | Critical | The headline reports pauses and recovery mode. | This page exists to tell the truth about problems. | Fixed |
| W2 | Newest events are at the bottom of the timeline. | Hierarchy; recency | Medium | Newest first, labelled. | "What happened now" is on top. | Fixed |
| W3 | All eight phases listed with typed check marks plus a "Voting" pill. | Nielsen 8; progressive disclosure | Low | "Step 5 of 8: Voting" with "See all steps". | | Fixed |

## PUB-24 Not found

| ID | Problem | Principle / heuristic / WCAG | Severity | Proposed fix | Why | Status |
|---|---|---|---|---|---|---|
| X1 | The old audit logged a nested `h1` inside a `p` (hydration error). | WCAG 4.1.1; correctness | Medium | Already fixed in the shared `EmptyState`; re-check. No layout change: two clear exits, one primary. | Page already meets the rules. | Fixed |

## Found while verifying the redesign

| ID | Problem (measured) | Principle / heuristic / WCAG | Severity | Fix | Why | Status |
|---|---|---|---|---|---|---|
| Z1 | At 320 px the header ran 13 px past the screen ("Menu" + "Sign in"). | WCAG 1.4.10 | High | Tighter spacing and no sign-in icon below 360 px; the header may wrap. | No sideways scroll, signed in or out. | Fixed |
| Z2 | Footer link "Help" was 31 px wide on phones. | WCAG 2.5.8; UX-RULES (44 px on phones) | Medium | Minimum 44 px below desktop width. | Reliable tap target. | Fixed |
| Z3 | Dark mode: inactive labels in the floating pill measured 4.46:1. | WCAG 1.4.3 | Medium | The pill is solid white (it stays white, owner rule). | Passes 4.5:1. | Fixed |
| Z4 | At 320 px the live turnout tiles pushed the page 44 px wide. | WCAG 1.4.10 | High | One bounded column on phones. | Charts shrink to the screen. | Fixed |
| Z5 | The "SSC" results tab was 35 px wide. | WCAG 2.5.8 | Low | Minimum width on the tab label. | Easier to tap. | Fixed |
| Z6 | A pause was described twice ("online voting continues. Online voting is not affected"). | Nielsen 8 | Low | The reason is shown once; the extra sentence only when the reason does not mention online voting. | Shorter notice. | Fixed on Live and Status. The Home notice text comes from the shared API (see report) |

## Verification (after the redesign)

- Screens PUB-01 to PUB-15, PUB-17 to PUB-21 and PUB-24 captured at 390, 768 and 1440 px, light and dark, plus 320 px light (`ehalalan-shots/redesign-public`). Checks: one `h1`, no sideways scroll, text contrast, small targets, console errors.
- Other moments and states (`.../redesign-public/states`): Home across all ten moments for a visitor and for students, recovery mode, paper mode, server busy, empty lists, live tally off / on / paused / closed, withdrawn candidate before and after ballot lock, comparison errors.
- Interaction checks passed: compare limit of 3 with visible reason and reset on election change; news category kept in the URL; results figures unchanged (President 4,210 / 51.4%, 3,987 / 48.6%, blank 2,215, won by 223); live tally shows no names, no uncontested position and one bar colour; compare hides names before the official list; skip link, menu and accessibility deep link.
- The audit helper reports "unnamed" controls inside closed disclosures (past party slate, chart/table switch inside a closed result). They have visible names once opened.

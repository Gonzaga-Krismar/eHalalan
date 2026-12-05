# Staff shell and Info screens (cross-cutting + FR-01–05)

Layout: StaffLayout (BareLayout for STF-01). Shell and navigation: `../../screens-and-routes.md` §7. Staff pattern: lead with the one next task; work before numbers; only possible actions are shown; phone lists are compact rows; long lists default to the work to do.

### STF-01 Staff sign-in · `/console/signin` · P1
- **Purpose:** protect the most powerful accounts (DEC-60).
- **Elements:** email, password (12+), then a 6-digit code or a backup code. One logo. Prototype only: a "Demo accounts" disclosure (name and role).
- **Validation:** lock 15 min after 5 failures; backup code single use.
- **States:** locked (countdown) · email down (backup code path) · new device (N-15).
- **Data / API:** `staffSignIn`, `verifyStaffCode`, `getLockState`, `getBackupCodesLeft`.
- **Acceptance:** Given 5 wrong passwords, then the form is locked with a countdown and an audit entry exists.

### STF-02 Today · `/console` · P1
- **Purpose:** a ranked work list for the phase and the person's permissions (DEC-15).
- **Elements, in order:** the "Do this next" tile with the only primary button → other waiting work → "Where things stand" rows (label left, number right) → Recent activity (full sentences, dated). Monitoring links are plain links. No ring tiles or stat tiles; readiness appears once, as a work item.
- **States:** nothing to do (says the phase and what comes next, no empty chart) · recovery mode · watcher: read-only, per-college turnout bars.
- **Data / API:** `getTodayItems`, `getTourState`. Facts are filtered by the same permissions and college scope as work items.
- **Acceptance:**
  - Given Ana at the Campaign moment, then items and numbers are College C only.
  - Given the Voting moment, then nothing shows candidate vote counts (BR-70).
  - Given Paolo (watcher), then only turnout, timeline and the certification invite appear.

### STF-03 Search · overlay (Ctrl K) · P2
Hint line with examples; grouped, permission-filtered, college-scoped results; "IDs are partly hidden. Searches are logged." `searchConsole`. Acceptance: Carmen (College F) searching "Lea" finds no student.

### STF-04 Notifications · `/console/notifications` · P3
Two groups, "Needs your action" then "Updates"; only unread bold; no pills. The bell shows a dot only when something is unread, and names the count. `listNotifications`, `markNotificationRead`.

### STF-05 Help panel and tour · overlay · P2
Opens on the topic for the current page; other topics collapsed; only modules the person can use. 3-step tour on first sign-in, once per role (`completeTour`).

### INF-01 Elections · `/console/info/elections` · P2
One **New election** button (opens INF-08). Election name is the link; kind and mode on one plain line; text actions Setup, Guide, Voting event; phase as text, pill only for voting open; compact phone rows. `listConsoleElections`.

### INF-02 Election setup · `/console/info/elections/:id` · P2
- **Elements:** one section at a time: grouped side list on desktop, "Section" select below it, Previous / Next. Basics · Phases and dates · Positions · Eligibility (live match count) · Candidacy · Voting · Results, plus links to Filing guide and Voting event. "Unsaved changes" beside Save.
- **Validation:** a passed date needs a reason (BR-08); seats ≥1; 1 approval shows a warning; after ballot lock positions are read-only (BR-04).
- **Data / API:** `getElection`, `listColleges`, `getConsoleEvent`, `saveElection`, `saveEvent`.

### INF-03 Voting event · `/console/info/events/:id` · P2
Ballot order (Move up / Move down buttons), SSC-first prerequisite, skippable, hours; election rows stack on phones. `getConsoleEvent`, `saveEvent`.

### INF-04 Guide builder · `/console/info/elections/:id/guide` · P3
Guide text; one row per document with a summary ("Required · template · 5 MB"), opened to edit; sticky save bar when something changed. `getConsoleFilingGuide`, `saveFilingGuide`.

### INF-05 News list · `/console/info/news` · P2
Pill only for drafts; published posts show the date; compact phone rows. `listConsoleNews`.

### INF-06 News editor · `/console/info/news/:id` · P2
Title, category, election, body, pin, preview; side box titled by state (Draft / Published); Publish (Info · Approve, confirm); Copy for Facebook. `getConsoleNews`, `saveNews`, `publishNews`. Acceptance: the published post appears on PUB-02.

### INF-07 Pages and documents · `/console/info/pages` · P3
Grouped Pages and Documents; upload or replace a document file; pages link to the public page (page text editing is not built in the prototype). Info · Manage. `listPages`, `savePage`.

### INF-08 New election from previous · `/console/info/elections/new` · P3
Pick source; one summary of what is copied and not (BR-07); name and date; create; back link. `listConsoleElections`, `createElectionFromPrevious`. Acceptance: the new election has positions but no candidates, voters or results.

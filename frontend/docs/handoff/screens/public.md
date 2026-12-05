# Public site screens (Info module, FR-01–05)

Layout: PublicLayout (navigation in `../../screens-and-routes.md` §7). Actor: anyone (signed-in students see personalised actions). Public pages are cached with a "Last updated" line (stale-while-revalidate in the PWA).

Common: every page keeps one `h1` while loading or failing; detail pages have a back link above the title; metadata is plain text, not pills; candidates and parties get equal space in neutral order.

---

### PUB-01 Home · `/` · P1
- **Purpose:** tell anyone, in one look, where the election is and the one thing to do next.
- **Elements, in order:** urgent pinned notice → one hero whose headline is the `h1` (eyebrow: election and phase) with ONE primary action (screens-and-routes §8, personalised if signed in) → turnout (voting) or coming dates → one "also" list of other tasks for the phase → latest news. No quick-links tiles and no candidate avatars; a live tally that is on appears as a text row "Live count · Unofficial".
- **States:** per phase × signed-out / student status (waiting: show QR; needs attention: what to fix; unregistered on voting day: vote on-site) · voted but another ballot left (reference, ballots left, Finish voting) · paused voting · recovery mode ("Voting is closed for now", link to status) · paper mode ("Voting is held on paper", link to polling places).
- **Data / API:** `getSiteState`, `getSchedule`, `listNews`, `getTurnout`, `listCandidates`, `getMyStatus`.
- **Acceptance:**
  - Given phase Preparation and a signed-out visitor, then the headline invites online registration and the only primary button is **Register now**.
  - Given phase Voting and Lea has voted in every ballot, then her reference shows and there is no Vote button.
  - Given Lea voted in SSC but not her college ballot, then Finish voting is offered.
  - Given an urgent pinned notice, then it appears above the hero on every phase.

### PUB-02 News list · `/news` · P2
- **Elements:** search, category (side list on desktop, labelled select below it), election select, one chronological list (pinned first, then newest) with plain "date · category", 10 per page, filters in the URL.
- **States:** "No news yet" · "No posts match" with Clear filters.
- **Data / API:** `listNews(q)`, `listElections`.
- **Acceptance:** Given category "Resolution", then only resolutions show and the URL contains `category=resolution`.

### PUB-03 News post · `/news/:slug` · P2
- "All news" above the title; category and date as eyebrow; body; Share (copy link) under the article; "More news" beside it on desktop. Drafts show Not found (`getNews(slug)`).

### PUB-04 Schedule · `/schedule` · P2
- **Elements:** countdown in words with units ("7 hr 59 min") and the date; Timeline / List toggle (List groups "Coming up" then "Already happened"); a short "For you" line on dates where a student acts; "Times are Philippine time."
- **Data / API:** `getSchedule`, `getSiteState`.
- **Acceptance:** the next upcoming milestone is marked as next, with a countdown. The "For you" lines need ELECOM confirmation (open questions).

### PUB-05 Elections · `/elections` · P2
- Rows (whole row opens): name, who can vote and mode as plain text, one phase word; "You vote in this election" for a signed-in student; past elections listed separately. `listElections`.

### PUB-06 Election detail · `/elections/:id` · P2
- **Elements:** "All elections" link; one facts tile (who can vote, mode, key dates, polling places link) first; positions with "vote for up to N", the councilor seats folded into one disclosure row (the student's college shown); candidates link; Yes/No question text for College F.
- **States:** past or paper elections say voting was (is) on paper, with no registration advice.
- **Data / API:** `getElection(id)`. **Acceptance:** College C Representatives reads "Choose up to 3".

### PUB-07 Candidates and parties · `/candidates` · P1 (reference implementation of the UX rules)
- **Purpose:** read about and compare candidates fairly. Browsing only, and it says so ("For reading only: you don't vote here"), with voting day or a link to vote.
- **Elements:** election as a native select; positions grouped (university officers, then college councilors behind one picker with "your college" first): side list on desktop, one position control on phones; equal cards (small portrait, name, party as text, college and year, three platform points), alphabetical by surname; name search across all positions; Candidates / Parties tabs; Previous / Next position. Compare: with 2–3 candidates one Compare button; with more, tick boxes and a bar (max 3, "You can compare up to 3.", selection resets when the election changes).
- **States:** before the official list: no names, with the date it comes out · withdrawn / disqualified notices.
- **Data / API:** `listElections`, `getElection`, `listCandidates`, `listColleges`, `listParties`.
- **Acceptance:** cards have equal size and fields; a 4th compare choice is refused with the visible reason; in Screening no names show.

### PUB-08 Candidate profile · `/candidates/:id` · P2
- One profile tile with headings and a numbered platform; fixed public fields only (DEC-39); approved materials; back to the position; "Also running"; Compare goes straight to the comparison when 2–3 run; "not the ballot" line. Withdrawn / disqualified wording follows ballot lock ("Their name stays on the ballot with a notice").
- **Data / API:** `getCandidate(id)` (never returns documents or contact).

### PUB-09 Party page · `/parties/:id` · P2
- "All parties" link; party colour and name; platform; slate grouped by election, past elections behind a disclosure. Non-approved party → Not found.

### PUB-10 Compare · `/compare?ids=` · P2
- 2–3 candidates of one position, **alphabetical by surname**, equal columns. Phone: labelled rows with every candidate under each label (no swipe). With no pair chosen, a chooser of positions with two or more candidates. Notices for withdrawn / disqualified; "not the ballot" line.
- **States:** different positions: plain explanation and working comparisons (no retry) · before the official list: refused with the date.
- **Data / API:** `compareCandidates(ids)` (404 `not_public`, 422 `too_few` / `different_positions`), `listCandidates`.

### PUB-14 Officials roster · `/officials` · P3
Latest **published** results (2026 until 2027 is published). Two groups (university officers, college councilors), names in bold and linked; tie row in the same shape; "See full results".

### PUB-15 About ELECOM · `/about` · P3
Mandate; university commissioners; college representatives by college with a link to desks; contact.

### PUB-16 Voter guide and FAQ · `/guide` · P2
- **Elements, in order:** "Larger text" and "Listen to the steps" (no account) → date and hours → the one next step for this phase and this student → two ways to vote with their requirement ("At a polling place: no registration, bring your CMU ID") → only the chosen path as numbered picture steps (pictures labelled "Example"; "More about this step") → practice ballot → help (my code didn't arrive first; college desk; report a problem; assisted voting and kiosk) → common problems accordion. Quiet "Jump to" links.
- **Data / API:** `getSiteState`, `listElections`, `listColleges`, `getMyStatus`.
- **Prototype vs real:** "Larger text" zooms the page by 1.2 in the prototype; build it with rem-based sizes. Read-aloud uses the device voice and is hidden when none exists.
- **Acceptance:** no horizontal scroll at 320 px, including larger text; every statement comes from domain-rules §5–7.

### PUB-17 Rules and documents · `/documents` · P3
Rows ending in "Download" with an icon; one column until desktop. `listPublicPages` equivalent in the real build.

### PUB-18 Polling places · `/polling-places` · P3
"Your polling place" first for a signed-in student; shared voting and desk hours once; ten short rows; "On-site voting paused" on an affected row plus a notice; three steps on what happens there (CMU ID, one-time code, kiosk). The wording needs ELECOM confirmation.

### PUB-19 Help · `/help` (`?topic=access`) · P3
- "What do you need help with?": my code didn't arrive (domain-rules §5) · accessibility help · talk to someone (ELECOM office, college desks) · report a problem → reference, with "Send another report". Email delay notice: "You can vote at your college polling place now."
- **Data / API:** `getHelpState`, `submitHelpReport`, `listColleges`, `getMyStatus`.

### PUB-20 Privacy · `/privacy` · P3
Notice as reading text; DPO request form (Access / Correction / Deletion) → reference, "Send another request". `submitPrivacyRequest`.

### PUB-24 Not found · `*` · P3
"We can't find that page." with Home (primary) and Help.

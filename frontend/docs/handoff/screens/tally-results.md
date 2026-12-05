# Tally and results screens (FR-31–37)

Tally has **one underlined tab row** listing only what this person may open: Turnout · Checks · Certify · Publish · Ties · Versions (ZipGrade only while on it). A plain numbered step line (checks → certify → publish) shows at every width. 🔒 and two-person decisions are one block: where it stands, who acted, who can act next, what happens, the button.

### TAL-01 Turnout monitor · `/console/tally/turnout` · P1
- **Actors:** Tally · View, or party watcher.
- **Elements:** headline turnout; voted, ballots in box and the difference side by side; "Needs attention" line directly under it (e.g. an active pause); one table of colleges with inline bars; time charts behind one disclosure; "counts are sealed" said once. Refresh 30 s.
- **Data / API:** `getTurnoutMonitor`.
- **Acceptance:** Given the Voting moment, then 6,412 of 15,000 (42.7%), 6,412 ballots in box, and no candidate names or vote counts.

### TAL-02 Count and checks · `/console/tally/checks` · P1
- **Actors:** Tally · Manage.
- **Elements:** one list, one row per election with its verdict; failed and flagged checks open, passed ones as a count; one next step per election (re-run is a quiet text action); a failed check states the inequality and gap; list of recount requests.
- **States:** voting still open · running · passed · failed (blocked, no override) · loading skeleton.
- **Data / API:** `listElections`, `getTallyOverview`, `runChecks`, `recordFailedChecks` (opens the incident as soon as a failure is seen, once), `listRecounts`.
- **Acceptance:** Given count_mismatch, then College F shows 1,350 records ≠ 1,347 ballots, Certify is unavailable, an incident exists in REC-01 and nothing overrides it (BR-73).

### TAL-03 Certify · `/console/tally/certify/:electionId` · P1
- **Actors:** Tally · Approve + "certify"; party watchers get a read-only witness view.
- **Elements:** certification block near the top (x of 2, who certified, who can certify next by name, what certifying does, button); checks; **every position** on the page (other councilor races behind one row; labelled lines per candidate on phones); watchers present; link to the incident case when failed. The PDF button says no file is made in the demo.
- **Validation:** checks passed; different person; 🔒.
- **Data / API:** `getCertifyView`, `certify`.
- **Acceptance:** Given Maria certified, when Jose certifies with the code, then 2 of 2, ready to publish, results still not public. Maria cannot certify twice.

### TAL-04 Publish · `/console/tally/publish/:electionId` · P1
- **Actors:** Tally · Approve + "publish". **One person plus the re-confirm code** (domain-rules lists publish as two-person: open question).
- **Elements:** one block: certified by whom and when, what becomes public, Publish now or Schedule (9:00 PM default). Not certified: how far (0 or 1 of 2), names, link to Certify. Scheduled: by whom, for when, countdown, Cancel schedule.
- **Effects:** results public, News post, 24 h protest window counted from the moment of publication.
- **Data / API:** `getTallyOverview`, `publish`, `cancelSchedule`.

### TAL-05 Ties · `/console/tally/ties` · P2
Tie, evidence and action in one column; says the resolution will be public and attached to the results, again in the confirmation; method from the election's rule; area tabs and a link back. `listTies`, `recordTieResolution`. Acceptance: before resolution PUB-12 shows a tie awaiting ELECOM; after, the resolution note.

### TAL-06 Result versions · `/console/tally/versions/:electionId` · P3
Election select beside the title; one timeline list, current first and marked; "Publish a correction" only with the Publish permission (otherwise says who can): one form, one 🔒 confirmation. New version supersedes, the old one stays visible with the reason; News notice. `listResultVersions`, `publishCorrection`.

### TAL-07 ZipGrade import · `/console/tally/zipgrade` · P3
Paper mode only; for an electronic election it says it is not used ("Show the import anyway (demo)"). Steps in order; prototype "Load the sample file" (build: real file picker); preview shows every error row first then a sample; labelled rows on phones. CSV columns: college_code, position_code, candidate_code, votes, blank_votes. `getZipGradeTemplate`, `importZipGrade`.

### TAL-08 Recount · `/console/tally/recount/:caseId` · P3
One table: candidate, first count, recount, difference. A case that is not a recount shows a titled explanation and the list of recount requests. Case link only with Records access. `getRecount`, `listRecounts`, `runRecount`.

### PUB-11 Live turnout and tally · `/live` · P1
- **Elements:** active pause warning at the top → UNOFFICIAL label (tally on) → turnout number → detail. Off: one quiet line inside the turnout tile. On: shuffled labels, exact counts and %, **one bar colour for every candidate**, blank in grey, uncontested hidden, updated / next update times.
- **States:** off · on · paused (reason from the public timeline, no numbers sent) · after close ("Final turnout", "Voting has closed").
- **Data / API:** `getTurnout`, `getLiveTally` (403 `live_tally_off` / `live_tally_paused`).
- **Acceptance:** with the tally off or paused, no per-candidate numbers appear on the page or in any response.

### PUB-12 Results · `/results`, `/results/:electionId` · P1
- **Elements:** election link tabs; certified line, download, results night link; corrected-version notice; **protest window notice while open** ("Protests can be filed until …", File a complaint); **"Who won"** list, one row per position (university officers, college councilors; "Your college"), votes open on demand (first contested race open), "Left blank" in grey; turnout ring with **comparison with 2026**; "Seats won" by party, alphabetical; **results by college** (position choice; Chart / Table; one-sentence summary; a college with fewer than 10 ballots is hidden); "Show all results as a table"; certifiers and version.
- **States:** not published · published · corrected.
- **Data / API:** `getResults` (also returns `colleges`, `protest_closes` from the first publication, `previous_turnout`), `listElections`.
- **Prototype vs real:** download is simulated.
- **Acceptance:**
  - Given published SSC results, then President shows Carlo Mendoza 4,210 (51.4%), Benjo Navarro 3,987 (48.6%), blank 2,215, won by 223.
  - Given more than 24 h since first publication, then the protest notice is gone.

### PUB-13 Results reveal · `/results/reveal` · P1
One winner card per position with **Next** inside it, Previous, bars below, running list once it has content, Copy link. **No auto-play** (WCAG 2.2.2). Reduced motion: final numbers on first paint.

### PUB-21 Status and timeline · `/status` · P2
The headline reports recovery mode and active pauses first (never "working normally" during them); "Step n of 8" with all steps on demand; timeline newest first. `getStatus`, `listColleges`. Acceptance: a pause from VOT-03 appears with its scope and time.

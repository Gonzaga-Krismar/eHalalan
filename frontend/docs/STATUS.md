# eHalalan prototype: status

December 4. A clickable demo of the CMU student election system. All names and numbers are made up. A grey **Demo · synthetic data** strip appears on every type of page.

## How to run it

1. `npm install`
2. `npm run dev`
3. Open http://localhost:5180
4. Use the **Demo** button (or Alt+D) to change who you are, the election stage, and test situations. Emails and codes appear in its **Inbox** tab.

Stay in one browser tab while demonstrating: reloading the page forgets anything you did, such as an on-site voting code.

## What is done

- All 104 screens exist.
- The whole interface was redesigned around how a student or officer completes a task, not just restyled. The rules used are in `docs/ux/UX-RULES.md`; the problems found and fixed are in `docs/ux/HEURISTIC-EVALUATION.md` and the files it links to.
- Examples: candidates are shown first with positions grouped; the voter guide is a picture-based walkthrough with larger text and read-aloud; the ballot asks one thing per screen; staff home pages lead with one next task.
- Several real bugs were fixed along the way, including: a first choice locking other candidates, an empty ballot after pressing Back, "All done" showing when nothing was recorded, and a full voting pause that did not stop online voting.

## Test results

| Check | Result |
|---|---|
| Type check and build | Pass |
| Every screen at phone, tablet and desktop width, plus dark mode | No sideways scrolling, no faint text, no page errors, one main title each (105 views) |
| Sideways scrolling, before and after | 48 screens → 0 |
| Faint text in dark mode, before and after (public pages) | 18 pages → 0 |
| The 11 election stages | All pages agree with the stage |
| The 8 user journeys | All steps pass. One candidate-journey run failed once while the computer was busy and passed when run alone |

The only remaining measured flag is the on/off switch, which looks small but has a larger touch area.

**Not tested with real people.** All usability judgements are expert review. A short test script for 5 to 8 students is in `docs/ux/eval-guide.md`. It has also not been tried with a screen reader.

## Decisions needed from ELECOM

| Question | The demo currently does |
|---|---|
| Should publishing results need two people? The rules say two; the screen spec says one person plus a code | One person plus a code |
| Who besides the SSC head can control voting and approve deletions? With only one holder, a ballot unlock, or a deletion the head requests, can never be approved | Only the SSC head; the screen says so |
| Should students be signed out 10 seconds after voting, with no way to pause? | Yes |
| Can a recount be requested without naming a position? | Yes |
| Please check the plain-language lines on the schedule and polling places pages, especially the protest deadline | Written as summaries of the rules |

## Missing or simplified

- A reopen after recovery can be requested but not finished with the demo's own people (only one holds the permission).
- Results by college cover President and Vice-President, and the 2026 comparison is overall turnout only: the demo data has nothing more.
- A scheduled publication makes results public on time but does not create the news post.
- Results night does not play automatically.
- Downloads, camera scanning, uploads and email are simulated.
- English only.
- The design now differs from the earlier reference pictures. Where they disagree, follow `docs/ux/`.

The full list, with other rule gaps for the real build, is in `docs/handoff/10-open-questions.md`.

## For the developers

- Start at `README.md`, then `docs/handoff/README.md`.
- "Larger text" zooms the page. In the real build, size text in `rem` instead.
- Test tools (Python with Playwright, using Microsoft Edge; the dev server must be running): `tools/audit.py` (every screen), `tools/moments.py` (election stages), `tools/journeys/` (user journeys). Run one at a time to avoid running out of memory.

# Requirements audit before prototyping

**Date:** 3 Dec 2026 · **Sources checked:** `FRONTEND_IMPLEMENTATION_PLAN.md` (74 decisions, 8 rounds), the v3 design canvas (18 boards), `src/` (old React Blueprint), `guidelines/` (old Figma Make rules), `src/content/ehalalan-content.json`.

**How to read this:**

- Every finding has an **interim resolution**. The prototype and the handoff docs already use that resolution, so work is not blocked.
- Findings marked **Team** or **ELECOM** need someone to confirm. If they decide differently, change the files listed under "Where applied".
- IDs (AUD-xx) are cited throughout `01-guidelines/`, `03-prompts/` and `04-handoff/`.

---

## 1. Decisions confirmed with the user (3 Dec)

| ID | Decision | Effect |
|---|---|---|
| AUD-01 | **The Figma Make prototype is a clickable spec, not the production code.** Figma Make writes React; production is Vue 3 + Inertia + Laravel (DEC-01). Developers rebuild each screen in Vue, using the prototype for layout, behaviour, states, copy and data shapes. | Prototype code is structured to map 1:1 onto Vue pages and Laravel endpoints (screen IDs + mock API with the real endpoint names). |
| AUD-02 | **"Ready for deployment" means ready for the demo and mock election** (DEC-00): synthetic data, about 25 participants. Integrity and secrecy rules are still built for real. | Specs state demo scale. The "Prototype vs real" column in every screen spec says what must be real. |

---

## 2. Contradictions found (and how they are resolved)

| ID | Contradiction | Interim resolution | Confirm | Where applied |
|---|---|---|---|---|
| AUD-03 | **Old Figma Make rules would hijack generation.** Figma Make reads the project's `guidelines/` folder on every prompt. The current files describe the old "Blueprint" planning workspace (BrewedOps, Geist, inspector panels), which the plan says no longer governs the app. | Start a **new** Figma Make project. Put only the files from `01-guidelines/` into its `guidelines/` folder. Never copy the old ones. | — | README, P00 |
| AUD-04 | **Phone navigation has three versions.** Plan §8 says "Home · Candidates · Vote · Results · More" and also "Home · Candidates · Vote · Results". The canvas uses "Home · Candidates · Results · News" (public) and "Home · Vote · Results · Me" (student). | **One phone nav for the whole public + student app: Home · Candidates · Vote · Results · Me.** "Vote" leads to the right next step (register, sign in, ballots, or "voting opens Apr 29"). "Me" is Sign in when signed out, and My status / My candidacy / Notices / Account when signed in. The rest of the site map opens from a **Menu** button in the top bar. | Team | design-system §6, screens-and-routes §2 |
| AUD-05 | **Live tally vs "only turnout during voting".** §5a.7 says only the turnout counter shows during voting; DEC-57 adds the live anonymous tally. | Both are right: the live tally exists **only when the election setting is ON (default OFF, needs ELECOM approval)**. With it OFF, the Live page shows turnout only. The prototype shows both states through the Demo controls. | ELECOM (DEC-57) | domain-rules §7, PUB-11 |
| AUD-06 | **Party watchers vs custom-role safety rule 4.** Q6.1b makes watchers "a read-only custom role named by each party", but R1.11 rule 4 says Party Representatives and candidates can never hold staff roles. | **Party watcher is its own limited role**, not a staff custom role. Read-only: turnout monitor, public timeline, certification session. Named by a Party Representative, approved by ELECOM. A candidate cannot be a watcher. | Team | roles-permissions §2, ADM-04 |
| AUD-07 | **Kiosk idle timing.** DEC-32 says warn at 2 min, clear at 3 min. The canvas Kiosk board says "clears after 2 minutes idle". | DEC-32 wins: **warning at 2:00, cleared at 3:00.** Copy fixed in specs. | — | POL-03 |
| AUD-08 | **Certification times don't add up on the canvas.** Certify board: approver 1 at 8:52 PM, approver 2 at 9:04 PM, but publish is scheduled for 9:00 PM and Results says "Certified 8:52 PM". | Seed data: approver 1 **8:41 PM**, approver 2 **8:52 PM** (= certified time), publish **9:00 PM**. | — | seed.ts |
| AUD-09 | **Data scale.** The canvas shows a 15,000-voter election (10,412 ballots). The demo seed in §12.3 is about 300 voters. | **Prototype uses the "presentation dataset"**: 15,000-scale totals (matching the canvas) plus about 50 fully detailed people. **The real dev seed stays at about 300 voters** (DEC-09). Both are labelled synthetic. | — | seed.ts, handoff/02 |
| AUD-10 | **Candidate and Party Representative listed as roles** in §7, but §5a.3 lists only 5 locked base roles. | Candidate and Party Representative are **capabilities attached to a Student account**, not roles. They appear in the role switcher for demo convenience only. | — | roles-permissions §1 |
| AUD-11 | **Kiosk "Read aloud" button** appears on the canvas, but the plan only mentions the device's own screen reader with headphones (DEC-68). | Keep as a **proposed improvement [R]** using the browser's built-in speech (Web Speech API). If the team rejects it, remove the button; nothing else depends on it. | Team | POL-03 |
| AUD-12 | **The Ocular Committee** approves campaign materials (Q4.7), but the permission grid has no such module. | It is an **office label**. The permission is **Candidacy · Approve** (materials). | — | roles-permissions |

---

## 3. Gaps: behaviour nobody specified yet

Each gap now has an interim rule so the prototype and developers don't guess.

| ID | Gap | Interim rule | Confirm |
|---|---|---|---|
| AUD-13 | **Email login code** lifetime and attempts | 6 digits · valid **10 min** · **5 wrong tries** locks that code, wait 15 min · resend after 60 s, max 5 per hour (already §5a.2) | Team |
| AUD-14 | **On-site code** (polling place) lifetime | 6 digits · **single use** · valid **15 min** · bound to that student and that polling place · cancelled if the kiosk is abandoned | ELECOM |
| AUD-15 | **"Checking your vote…" time limit** (DEC-30 says retry, not for how long) | Retry with the same key every 3 s for up to 60 s. Then show **"We couldn't confirm yet. Don't submit again."** with **Check again** (same key) and a link to My status. Never shows success or failure without the server. | Team |
| AUD-16 | **Grace period: what counts as "opened"** (DEC-31) | A ballot session counts as opened when the student reaches the first position screen **before** closing time. Server-timed (Asia/Manila). | ELECOM |
| AUD-17 | **Students not on the masterlist** have no online way to report it (Step 1 fails, so they can't sign in to use "Something wrong with my info?") | Step 1 error tells them to visit their college desk. The **desk files the correction** (REG-07) after viewing the COR. No unauthenticated online form, to avoid spam and data collection. | Team |
| AUD-18 | **Running in two elections at once** (SSC and college on the same voting day) | **One active application per person per voting event.** | ELECOM |
| AUD-19 | **Yes/No question thresholds** ("whether any required threshold was met") | Per question setting: *No threshold* · *Minimum turnout %* · *Minimum Yes %*. Results show "Threshold met / not met". | ELECOM |
| AUD-20 | **ZipGrade import format** (paper mode) is undefined | Placeholder CSV per college: `college_code, position_code, candidate_code, votes, blank_votes`. Replace when a real ZipGrade export sample is available. | Team (get sample) |
| AUD-21 | **Second Party Representative** | Up to **2** representatives per party. The first (who registers the party) invites the second; ELECOM approves both with the party. | Team |
| AUD-22 | **Staff password and officer PIN** | Staff password at least 12 characters (plus emailed code, DEC-60). Polling officer sets a **6-digit PIN** at first sign-in on election day, used to unlock the tablet after handing it to a voter (DEC-32). | Team |
| AUD-23 | **Notifications** are mentioned in many places but never listed | Full catalogue (email + in-app) written in `04-handoff/07-messages-and-notifications.md`. | Team review |
| AUD-24 | **Tables: search, filter, sort, pagination** not specified for staff lists | One standard table pattern (design-system §8): search box, filter chips, sortable columns, 25 rows per page, filters kept in the URL, CSV export only where a permission allows it. | — |
| AUD-25 | **Error, empty and success copy** has principles but no wording | Message catalogue in handoff/07. The prototype uses those exact strings. | Team review |
| AUD-26 | **Public Home content per phase** not defined | Phase matrix in screens-and-routes §4 (what the hero says and the one next action for each of the 8 phases). | Team |
| AUD-27 | **Dark theme** exists in the old tokens, but v3 only defines light colours | v3 dark tokens defined in design-system §2 and `theme.css`. Kiosk stays high-contrast light (DEC-67). | Team |
| AUD-28 | **Time zone** | All times are server time, **Asia/Manila**, shown as "5:00 PM". | — |
| AUD-29 | **Student who hasn't finished registration tries to vote online** | Sign-in shows: "You haven't finished registering, so you can't vote online. Vote at your college polling place today (8 AM–5 PM)." with the polling place link. | — |

---

## 4. Items still waiting for ELECOM or the university

These are already in the plan's decision log. The prototype shows the interim behaviour and marks it with a small **"Interim rule"** tag (prototype only, inside the help panel) so reviewers know it may change.

| Item | Interim behaviour in the prototype | Ref |
|---|---|---|
| Electronic voting authorisation | Electronic mode shown; Paper-supported mode also demoed | B14, DEC-13 |
| Live anonymous tally | Setting OFF by default; Demo controls can turn it on | DEC-57 |
| Blank votes allowed | "Leave blank" option on every position | DEC-25 |
| Candidate order | Alphabetical by surname | DEC-28 |
| 10-minute grace period | Grace period shown in voting control and ballot banner | DEC-31 |
| Hardcopy step | Deadline Apr 9, 5:00 PM, ELECOM Office, Student Center Room 2 | DEC-35 |
| Withdrawal / disqualification after lock | Name stays with a notice; votes flagged | DEC-40 |
| Eligibility rules, shifted students | Per-election rules; freeze decides | DEC-44, 45 |
| Ties, result corrections | Flag + ELECOM decides; versioned results | DEC-51, 52 |
| Data retention periods | Retention checklist with the plan's table | DEC-56 |
| Assisted voting | "Assisted" tick, count only | DEC-68 |
| 1-step CMU email shortcut | Setting OFF | DEC-20 |
| SSC position list | President, Vice-President, General Secretary, General Treasurer, Auditor, Public Information Officer, Business Manager, plus College Councilor. **Placeholder: check against the Code's 7 executive offices.** | AUD-30 |
| College names | College A–J placeholders, configurable in Setup | AUD-31 |

---

## 5. Dependencies (build and test order)

```
Info: election setup ──► Candidacy (needs positions, checklist, deadlines)
        │                    │
        ▼                    ▼
Voter Registry ──────► Ballot lock + readiness ──► Voting ──► Tally ──► Results (Info)
(masterlist, activation)                                      │
                                                              ▼
                     Records (audit log, cases) is written to by every module
Admin (roles) gates everything; Demo controls move the phase clock.
```

- The prototype must seed **every phase**, so any screen can be shown without walking the whole timeline (DEC-09).
- The **voting event** links SSC + College C + the Yes/No question, so Voting, Tally and My status must read the same event.

---

## 6. Coverage gaps in the design canvas

The canvas has 18 boards. These areas have **no visual design yet**. Figma Make designs them from the specs and the design system, and they get extra review (05-validation):

- Info: election setup, voting event, guide builder, news editor, pages
- Candidacy staff: screening queue, application review, hardcopy desk, parties, materials
- Voter Registry: import wizard, refresh diff, exceptions, progress, corrections, student help
- Voting: readiness checklist and ballot lock, voting control, polling places
- Tally: turnout monitor, count and checks, publish, ties, versions, ZipGrade, recount
- Records: cases, audit log, breach checklist, archive, handover
- Admin: users, sensitive grant approvals, party watchers, system and backups
- Public: news, schedule, elections, profiles, compare, roster, about, guide, documents, polling places, help, privacy, status, practice ballot, sign-in

---

## 7. Housekeeping

| ID | Item | Action |
|---|---|---|
| AUD-32 | The manuscript PDF is still not in the folder (F14), so individual FR numbers can't be traced; only module ranges (FR-01–05 …). | Add the manuscript to the repo, then fill the FR column in `04-handoff/09-traceability.md`. |
| AUD-33 | Manuscript Figure 2.10 and wireframes A.7, A.9, A.10 still show the old identity model (code sent to the masterlist email). | Fix in the manuscript (DEC-06). The prototype follows DEC-06. |
| AUD-34 | `src/` (old Blueprint) is a Figma Make project too. | Keep it frozen as reference. Don't build the new prototype on top of it. |

## 8. Canvas text conflicts found while building the seed

The reference images are **layout references**. Where their sample text disagrees, the seed and the guidelines win. Developers should not copy these numbers from the images.

| ID | Conflict on the canvas | Resolution used in the prototype |
|---|---|---|
| AUD-35 | (a) Candidates board lists Candidate C as Party Beta and D as Independent; Results and Certify show D as Party Beta. A party can't run two VP candidates. (b) Candidates board shows Candidate G under Treasurer; Certify shows Treasurer as uncontested and G in the College C councilor tie. (c) Officer check-in shows **Lea S.** getting an on-site code at 9:45 AM, but Lea registers online and votes online at 10:42 AM. (d) Filing board says "up to 10 MB" and "3 of 5"; the plan says 5 MB and a 4-step wizard. (e) Staff Today says "3h 12m left" while the live tally says "Updated 1:30 PM" with the same 6,412 total. (f) Results show President percentages as share of candidate votes (51.4 / 48.6), which leaves 2,215 blanks. | (a) C = Party Alpha, D = Party Beta. (b) Treasurer = E only; G = College C councilor (Independent). (c) The walk-in voter is **Kim Navarro** (never registered); Lea stays the online voter. (d) **5 MB**; the wizard has **5 steps** (Contact details added as step 4, from §5d.1 A). (e) The voting moment is **1:30 PM** (3h 30m left). (f) Percentages are share of candidate votes; blank votes are shown separately in grey. The 2,215 blanks are synthetic. |
| AUD-36 | The previous summary listed "Juan D." as the desk officer, but the Desk mode board shows Juan D. as the **student** being approved. | Juan Dela Cruz = student at the desk (duplicate attempt). The desk officer is **Rina V.** (College C desk). |
| AUD-37 | The canvas uses "Candidate A…S" placeholders. | The prototype uses synthetic full names. Each candidate keeps `canvas_label` in the seed, so "Candidate A" = Carlo Mendoza. The mapping is in `02-assets/reference-screens/README.md`. |

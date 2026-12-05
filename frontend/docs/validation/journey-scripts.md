# Journey scripts (J1–J8)

Click-through scripts for the plan's user journeys (§11). Each step says the **Demo bar setup**, the **action**, and the **expected result**. Run on a phone width (390 px) for student journeys and desktop (1440 px) for staff journeys. Reset the demo before each journey.

## J1 · First-year student: register to voting remotely

| # | Setup | Action | Expected |
|---|---|---|---|
| 1 | Moment *Preparation · Apr 3*, Act as Visitor | Open Home | Hero "Register to vote online", one button **Register now** |
| 2 | — | Register: ID 21-1-04834 → email → code from Demo inbox | QR screen "Step 2 of 2", fallback K7Q-4PX, desk hours, install card |
| 3 | Act as Rina V., open Desk mode (REG-04) | Type K7Q-4PX → Approve | Card shows Lea; toast "Lea S. approved · Undo · 10 s"; back to scanning |
| 4 | Act as Lea | My status | "You're ready to vote online"; email N-02 in the inbox |
| 5 | — | Practice ballot | "PRACTICE · not counted" on every step; nothing changes in turnout |
| 6 | Moment *Voting · 9:45 AM*, Act as Lea | Home → Vote now | "You have 2 ballots today" |
| 7 | — | SSC: 8 positions (try Leave blank once) → Review → Submit → confirm | Blank warning on review; Checking → Recorded 7KQ-4P2-XM |
| 8 | — | Next: College C → Representatives choose 3 → Submit | 4th card locks; Recorded; All done; signed out after 10 s |

## J2 · Walk-in voter without a phone

| # | Setup | Action | Expected |
|---|---|---|---|
| 1 | Moment *Voting · 9:45 AM*, Act as Jun T. | Officer check-in: type 23-1-02158 | Kim N., College C · 2nd year, masked ID, Eligible, ballots SSC + College C |
| 2 | — | Tick Assisted voting → Give on-site code | 482 913 in large digits, expires in 15 min; hides after 20 s |
| 3 | Open `#/kiosk` | Enter 23-1-02158 + 482913 | Ballots start in kiosk mode (large, high contrast) |
| 4 | — | Vote both ballots | Recorded; reset after 10 s; Back shows nothing |
| 5 | Scenario Fast timers | Start again with a new code, then wait | Warning at 2:00, cleared at 3:00, code cancelled |

## J3 · Candidate

| # | Setup | Action | Expected |
|---|---|---|---|
| 1 | Moment *Preparation*, Act as Carlo | Me → Candidacy | Wizard resumes at step 3 of 5, "Saved just now" |
| 2 | — | Upload remaining docs (try a 7 MB file) → Contact → Review → Submit | 7 MB rejected with the rule; receipt "Filed (not yet approved). Reference COC-2027-0142." |
| 3 | Moment *Screening · Apr 5* | Tracker | Amber "Needs fixing · COR by Apr 9, 5:00 PM"; only COR unlocked |
| 4 | — | Fix COR → submit | Back to Under review |
| 5 | Moment *Screening · Apr 6* | Tracker | "Approved online. Submit your hardcopy by Apr 9…" + print pack |
| 6 | Act as Maria → Hardcopy desk | Search COC-2027-0142 → Hardcopy received | Toast: Official candidate + registration approved |
| 7 | Act as Carlo | Tracker | Official candidate ✓ |

## J4 · Party representative

| # | Setup | Action | Expected |
|---|---|---|---|
| 1 | Moment *Screening · Apr 6*, Act as Bea | Me → Party | Party Alpha Approved; slate by position |
| 2 | — | Confirm one waiting member, decline another with a reason | Statuses update; the declined candidate gets a notice |
| 3 | — | Name a watcher | Watcher listed; gets the Party watcher role |
| 4 | Act as Ivy (Other… search) at *Campaign* | Me → Party | "Rejected · The officer list was incomplete when filing closed." |

## J5 · College head on an activation day

| # | Setup | Action | Expected |
|---|---|---|---|
| 1 | Moment *Campaign*, Act as Ana P. | Today | College C items only: 128 waiting, 6 needing attention |
| 2 | — | Desk mode → Demo: scan Juan | Duplicate warning; Approve → toast; other request cancelled |
| 3 | — | Exceptions | "6 bounced emails" → fix one after an ID check |
| 4 | — | Progress → Remind 128 waiting → confirm | Toast; reminder emails in the inbox |
| 5 | Scenario duplicate_attempt | Today | Spike alert "College C: 14 duplicate attempts today" |

## J6 · SSC head: voting day to results

| # | Setup | Action | Expected |
|---|---|---|---|
| 1 | Moment *Campaign*, Act as Maria | Readiness | 5 of 7; Lock the ballot + Run test election → 7 of 7 |
| 2 | Moment *Voting · 1:30 PM* | Today | College C on-site paused chip; turnout 6,412 (42.7%); no vote counts |
| 3 | — | Voting control → Resume College C → Extend 44 min with reason → re-confirm | Logged; PUB-21 timeline shows pause, resume, extension |
| 4 | Moment *Counting · 8:30 PM* | Tally → Checks | SSC passes; 1 tie flagged |
| 5 | Act as Maria → Certify (approver 1) | Then Act as Jose → Certify (approver 2) | Same person can't certify twice; "Certified by 2 of 2"; still not public |
| 6 | — | Publish → Schedule 9:00 PM → re-confirm | Countdown; Moment *Results* → PUB-12 live, News post, protest window |
| 7 | Scenario count_mismatch at *Counting* | Checks | College F blocked, incident opened, no override |

## J7 · New ELECOM after handover

| # | Setup | Action | Expected |
|---|---|---|---|
| 1 | Moment *Archived*, Act as Maria | Records → Handover wizard | Steps: roles expire, access transfer, restore drill, retention, export |
| 2 | — | Info → New election from previous (SSC 2027) | Positions copied; 0 candidates, voters, results |
| 3 | Act as Rico | Roles → edit a role, try to give himself Certify | Blocked by rule 1 and rule 3, inline messages |
| 4 | — | Add Control voting to Ana's role → Save and request approval | Pending; Act as Maria → Approvals → approve with code |

## J8 · Public visitor or watcher

| # | Setup | Action | Expected |
|---|---|---|---|
| 1 | Moment *Campaign*, Visitor | News → Schedule → Candidates → Compare President A vs B | Equal cards; aligned compare |
| 2 | Moment *Voting · 1:30 PM* | Live | Turnout only (live tally off) |
| 3 | Act as Maria → Voting control → Live tally On; Act as Jose → approve | Back to Visitor → Live | UNOFFICIAL, Candidate 1/2 bars, uncontested hidden |
| 4 | Moment *Results · 9:05 PM* | Results reveal → Results → download | Reveal one by one; numbers match seed; Show as table works |
| 5 | Act as Paolo (watcher) at *Counting* | Today / Certification | Read-only turnout, timeline, certification invite; no write buttons |

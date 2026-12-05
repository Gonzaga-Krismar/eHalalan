# 10 · Open questions and known gaps

`../domain-rules.md` is the authority for election rules. Where the prototype or another document differs, the difference is listed here; the rule was **not** changed to match the code. Ask the owner / ELECOM before building the affected part.

## A. Owner decisions pending

| # | Question | Conflict | The prototype currently does |
|---|---|---|---|
| 1 | Should publishing results need two people? | `domain-rules.md` lists publish as a two-person action. The TAL-04 spec, journey J6 and BR-75 use one person plus the re-confirm code | One person with Publish plus the code. Publish now, schedule, cancel schedule and publishing a corrected version are all single-person. Certification before it needs two people |
| 2 | Who, besides the SSC ELECOM head, holds Control voting and Records · Approve? | Two-person actions need a second holder, and only one seeded person has these. System administrators may not hold electoral permissions | Ballot unlock, reopening after recovery, and data deletion can be requested but never approved; the screens say nobody can. A System Administrator or Canvassing head listed as "second" in older role tables does not hold the permission |
| 3 | Should students be signed out 10 seconds after voting with no way to pause? | Security rule against WCAG 2.2.1 (adjustable timing) | Yes: countdown only when every ballot is recorded; "Sign out now" is offered; no pause. References are shown and emailed |
| 4 | May a recount be requested without naming a position? | The rules do not say; position is optional in the data model | Yes ("Not about one position") |
| 5 | Are the plain-language summaries on the schedule ("For you" lines, especially the protest line) and on polling places (what happens there) correct? | Written as summaries of the rules, not approved wording | Shown as written |

## B. Other conflicts and gaps found

| # | Topic | Rule or document | The prototype currently does |
|---|---|---|---|
| 6 | 24-hour complaint and recount window (BR-80: reference and countdown) | Applies to complaints and recounts | The student form (STU-12, `submitMyCase`) has no countdown, closed state or window check, for either type. Only `fileCase` refuses a late or too-early recount (message has a fixed date), and it does not limit complaints. **Enforce on the server** |
| 7 | Respondent's explanation in a case (due process, DEC-54) | STU-13 originally had an explanation form before the step deadline | No form on My cases. `advanceCase({ id, explanation })` exists; staff record the explanation on REC-02 |
| 8 | Reopening after recovery mode (BR-88) | "Voting closed until reconciliation passes and two people reopen" | Two-person reopening on VOT-03. Reconciliation is only stated in the dialog text; nothing checks it |
| 9 | Protest window after a corrected result | Not specified | Counted from the first publication; a corrected version does not restart it |
| 10 | Opening a data breach incident | Breach checklist exists (DEC-64) | No screen or function opens a new breach; the seeded one is used |
| 11 | Results by college and small colleges (BR-78) | Hide colleges with fewer than 10 ballots | Done in the page. The real API must also withhold the numbers, not only the page, and must stop a hidden college being worked out by subtracting the others from the total |
| 12 | Phone candidates page | Content should start in the first screen | The first candidate card is only half visible at 390 × 844. Test with students before changing |
| 13 | Results night | Spec once asked for auto-play | Manual Next / Previous only (auto-play would need pause controls, WCAG 2.2.2) |

## C. Simplified or missing in the prototype

- Finishing a reopen after recovery cannot be shown with the seeded people (see question 2).
- Results by college exist in the data only for President and Vice-President. For 2026 there is only the overall turnout, so there is no comparison by college.
- Scheduled publication is applied when results are read. The real build needs a server job that publishes, posts the news item and notifies on time; the prototype does not create the news post for a scheduled publication.

- Downloads (results PDF, certification report), camera scanning, file uploads and email are simulated.
- English only.
- "Larger text" zooms the page by 1.2; the real build should size in `rem`.
- Editing the text of public pages (INF-07) is not built.
- Results night does not play automatically.
- Switches are drawn 50 × 30 (larger hit area); desktop table sort headers are 32 px.
- No testing with real students or officers, and none with a screen reader. A short test script is in `../ux/eval-guide.md`.

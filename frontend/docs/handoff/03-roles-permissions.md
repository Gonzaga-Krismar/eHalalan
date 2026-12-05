# 03 · Roles and permissions

Source: plan §7, §5a.3, R1.11 (DEC-04, 19), and `../domain-rules.md` §1–3. **The server is the authority.** The UI hides what a user can't do, and every endpoint checks again.

## Permission model

`permission = module × level`, held through a role that has a **scope** (University · one college · one election) and an **expiry** (end of ELECOM term).

Levels: **View** (read) · **Manage** (create/edit, routine actions) · **Approve** (decisions that change outcomes). 🔒 sensitive actions need a re-confirm code; ⚖ actions need two different people.

## Matrix: module actions × seeded roles

✓ = allowed within scope · — = not allowed · W = read-only as a watcher

| Action | Student | Candidate cap. | Party rep cap. | Watcher | Polling officer | College rep (desk) | College head | SSC screener | SSC head | Head, Canvassing | System admin |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Read public site, certified results | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Register, My status, correction, vote | ✓ | ✓ | ✓ | ✓ | — | — | — | — | — | — | — |
| File / track / fix / withdraw application | — | ✓ own | — | — | — | — | — | — | — | — | — |
| Register party, confirm slate, name watchers | — | — | ✓ own party | — | — | — | — | — | — | — | — |
| File complaint / recount / incident | ✓ | ✓ | ✓ | — | ✓ incident | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| Info: setup, news, guide | — | — | — | — | — | — | View | — | ✓ | View | — |
| Candidacy: screen, notices | — | — | — | — | — | — | ✓ college | ✓ SSC | ✓ | — | — |
| Candidacy: approve / deny (counts toward N) | — | — | — | — | — | — | ✓ college | ✓ SSC | ✓ | — | — |
| Hardcopy received, parties, materials | — | — | — | — | — | — | ✓ college | ✓ SSC | ✓ | — | — |
| Registry: search voters (logged) | — | — | — | — | masked lookup | ✓ college | ✓ college | — | ✓ | — | — |
| Registry: import / refresh | — | — | — | — | — | — | ✓ college file | — | ✓ | — | — |
| 🔒 Approve activations (desk mode) | — | — | — | — | — | ✓ college | ✓ college | — | ✓ | — | — |
| Corrections (first decision) | — | — | — | — | — | ✓ college | ✓ college | — | ✓ | — | — |
| ⚖ Correction after freeze (second approval) | — | — | — | — | — | — | — | — | ✓ | — | — |
| 🔒 Export voter data | — | — | — | — | — | — | — | — | ✓ | — | — |
| Voting: view readiness, preview, control page | — | — | — | — | — | — | ✓ view | — | ✓ | ✓ view | — |
| Voting: lock, test run, polling places | — | — | — | — | — | — | — | — | ✓ | — | — |
| ⚖ Unlock ballot (before voting) | — | — | — | — | — | — | — | — | ✓ | — (see open questions) | — |
| 🔒 Control voting (pause/extend/close) | — | — | — | — | — | — | — (grant pending) | — | ✓ | — | — |
| 🔒⚖ Live tally on/off | — | — | — | — | — | — | — | — | ✓ | ✓ (2nd) | — |
| Check-in, issue/cancel on-site code | — | — | — | — | ✓ place | — | — | — | — | — | — |
| Turnout monitor | — | — | — | W | — | — | ✓ | — | ✓ | ✓ | — |
| Run checks, ties, ZipGrade, recount | — | — | — | — | — | — | — | — | ✓ | ✓ | — |
| 🔒⚖ Certify results | — | — | — | W witness | — | — | — | — | ✓ | ✓ | — |
| 🔒 Publish results | — | — | — | — | — | — | — | — | ✓ | ✓ | — |
| Records: cases, decisions | — | — | — | — | — | — | View | — | ✓ | — | — |
| Audit log (read) | — | — | — | — | — | — | ✓ college | — | ✓ | ✓ | ✓ (technical) |
| Breach checklist | — | — | — | — | — | — | — | — | ✓ | — | ✓ |
| ⚖ Delete data (retention) | — | — | — | — | — | — | — | — | ✓ | — | — (see open questions) |
| Users, invite, sign out devices | — | — | — | — | — | — | — | — | — | — | ✓ |
| 🔒 Manage roles (editor) | — | — | — | — | — | — | — | — | — | — | ✓ |
| ⚖ Approve a 🔒 grant | — | — | — | — | — | — | — | — | ✓ (ELECOM head) | — | — |
| System health, backups, restore drill | — | — | — | — | — | — | — | — | — | — | ✓ |
| 🔒⚖ Reopen after recovery | — | — | — | — | — | — | — | — | ✓ | — (see open questions) | — |

## Hard limits (always enforced, any role)

1. Nobody sees named vote counts before voting closes (DEC-49). The live tally (if on) shows shuffled labels only; **no staff screen can see the label mapping** (DEC-57).
2. Nobody can link a ballot to a voter. There is no endpoint or report that does this.
3. System administrators never hold electoral 🔒 permissions (control voting, certify, publish, approve activations, export voters).
4. Students with Candidate or Party rep capability never hold staff roles.
5. Scope is enforced in the **query**, not only in the UI (a College C head asking for College F data gets 403).
6. Party watchers are read-only. Their only "action" is being recorded as present at certification.

## The 7 custom-role safety rules (DEC-19)

| # | Rule | Server check | UI behaviour (ADM-02) |
|---|---|---|---|
| 1 | Nobody edits their own roles | `actor_id ∉ role.holder_ids` for edits to that role / holder | Save blocked + red line "You can't change your own access." |
| 2 | Granting 🔒 needs an ELECOM head's approval | create `grant_request`; grant inactive until approved by a different ELECOM head | "Save and request approval"; pending badge |
| 3 | System Admin can't hold electoral 🔒 | reject grants of control_voting / certify / publish / approve_activations / export_voters to admin holders | Checkbox disabled with a reason tooltip |
| 4 | Candidates / party reps can't hold staff roles | reject when the person has a capability | Person search hides them with a note |
| 5 | At least two people hold Certify | block removal if it leaves < 2 | Red line "At least two people must hold Certify." |
| 6 | Roles expire with the term | `expires_at` required; nightly job deactivates | "Access ends: End of term · May 31, 2027" |
| 7 | Every change is logged | audit entry per change | History tab |

## Two-person (⚖) actions

| Action | Starter | Second person | Notes |
|---|---|---|---|
| Certify results | holder of Certify | another holder of Certify | default 2 (`certify_approvals_required`) |
| Approve candidacy | scoped head / screener | another scoped approver | `approvals_required` per election (SSC 2, colleges 1 in seed) |
| Unlock ballot | holder of Control voting (whole election) | another holder | only before voting opens |
| Live tally on | holder of Publish | second approver | off by default |
| Correction after freeze | college rep / head | ELECOM head | |
| Reopen after recovery | holder of Control voting (whole election) | another holder | on VOT-03; only in the voting stage |
| Delete data | holder of Records · Approve | another holder | blocked while cases are open; results and audit log never deleted early |
| Grant a 🔒 permission | System admin (editor) | ELECOM head | never self-approval |

## Page access versus actions

VOT-01, VOT-02 and VOT-03 open with Voting · View so a second approver can see what they approve; each action is checked separately. Hidden actions are replaced by a line naming the permission needed. In the seed, only the SSC head holds Control voting and Records · Approve, so those two-person actions cannot finish (open questions).

## Navigation per role

See `../screens-and-routes.md` §7.

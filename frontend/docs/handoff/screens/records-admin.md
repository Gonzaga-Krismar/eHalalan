# Records, Admin and Demo screens (FR-38–43 + Admin)

Records and Admin each have **one tab row** (underlined `LinkTabs`) that lists only the pages this person may open: Records = Cases · Approvals (ELECOM head) · Audit log · Archive · Handover; Admin = Users · Roles · Watchers · System (System Administrator) · Settings. On phones the row scrolls and keeps the current tab in view.

Pattern for every 🔒 or two-person decision: one block that says where it stands, who has acted, who can act next, what happens, then the button. When nobody can approve, say so.

### STU-12 File a complaint or recount · `/me/cases/new` · P2
- **Elements:** type (complaint / recount), election, position (optional, "Not about one position"), What happened?, Review and send (confirm: cannot be edited after sending); "After you send" steps.
- **Validation:** description ≥20 characters.
- **Data / API:** `submitMyCase`, `listElections`, `getElection`.
- **Acceptance:** a sent case gets a reference, shows under My cases and sends an email.
- **Gap against the rules:** BR-80 (only within 24 h of publication, countdown, closed state) is not enforced or shown here; the real build must enforce it. See `../10-open-questions.md`.

### STU-13 My cases · `/me/cases` · P2
See `student.md`. The respondent explanation form is not built (open questions).

### REC-01 Cases · `/console/records/cases` · P2
- **Actors:** Records · View; Record a walk-in case: Manage.
- **Elements:** notice at the top while a data breach is open, with its 72-hour deadline; Open / Closed tabs and one Type select; one row per case (what, who, where it stands, due), overdue first with the due date in words. **Record a walk-in case** (complaint or incident) with a student search.
- **Data / API:** `listCases`, `fileCase`, `listBreaches`, `listElections`, `searchPeople`.

### REC-02 Case detail · `/console/records/cases/:id` · P2
- **Actors:** Records · Manage; decision: Records · Approve.
- **Elements:** "Where this case stands" first (step, due, next action); step history; change deadline (reason); send notice, record hearing, record decision; one-line offense count; link to the case's recount only for people who may open it. The decision form and its confirmation say it cannot be edited and is shown to both parties. Single column below desktop.
- **Validation:** decision text required; a complaint needs the hearing recorded before the decision; deadline change reason required.
- **Data / API:** `getCase`, `advanceCase`, `decideCase`.
- **Acceptance:** Given a 3rd minor offense recorded, then the threshold message shows and the candidate's status does not change by itself (BR-81).

### REC-03 Audit log · `/console/records/audit` · P2
- **Elements:** search and one Area select; dates behind "Date range"; day-grouped list (time and person, then the sentence); Verify keeps its result on the page with the time checked; Export 🔒 only for Records · Approve.
- **Data / API:** `listAudit`, `verifyAuditLog`, `exportAudit` (returns a CSV).
- **Acceptance:** every action done earlier in the session appears with actor and time; no entry mentions a ballot's content.

### REC-04 Breach checklist · `/console/records/incidents/:id` · P3
- **Actors:** Records · Manage.
- **Elements:** summary and 72-hour deadline (beside the steps on desktop); six steps with the current one open, its message template inside it (Copy) and one primary button; completed steps show who and when; undo asks first.
- **Data / API:** `getBreach`, `updateBreachStep`.

### REC-05 Archive and retention · `/console/records/archive` · P3
- **Actors:** Records · Approve; two different people to delete.
- **Elements:** retention table with dates ("Kept permanently" where applicable); a blocked row states its reason in the row (no disabled button); the requester sees "waiting for a second person" and who that is, or that nobody can; confirmation names the data, the count and that it cannot be undone.
- **Data / API:** `getRetention` (`second_approvers`, `blocked_by`), `requestDeletion`, `approveDeletion({ key, cancel? })`.
- **Acceptance:** with an open case, case records cannot be deleted and the row names the case; results and audit log are never deleted early; the requester cannot approve.

### REC-06 Handover wizard · `/console/records/handover` · P3
- **Elements:** five steps, each with its own details and a link to where the work is done when allowed: roles expire and new holders · access transferred · restore tested · retention set · export package 🔒. The export produces a file and the step is marked done only on success.
- **Data / API:** `getHandover`, `completeHandoverStep`, `exportHandover`.

### ADM-01 Users · `/console/admin/users` · P2
- **Elements:** search; rows (name, role, college) that open; only "invited" is marked. Invite (sensitive roles are left out, with how they are granted). Sign out all devices; Reset backup codes (confirm naming the person; codes shown once).
- **Data / API:** `listUsers`, `inviteUser`, `listRoles`, `resetBackupCodes`, `signOutAllDevices`. View: Admin · View; changes: Manage.

### ADM-02 Roles and role editor · `/console/admin/roles`, `/roles/:id` · P1
- **Purpose:** flexible roles that can't be abused (DEC-19).
- **Elements:** list with custom roles first, safety rules behind a disclosure. Editor: name, description, scope, access end, **one access-level select per area (None / View / Manage / Approve)**, sensitive actions as checkboxes with explanations 🔒, holders, history, a save area that stays in view and says why saving is blocked. Locked base roles are read-only with the reason. Saving a 🔒 change lists who gains what, then asks the re-confirm code.
- **Validation:** the 7 safety rules, checked live.
- **States:** pending approval (names the approver) · asking again replaces the waiting request · expired role.
- **Data / API:** `listRoles`, `getRole`, `validateRole`, `saveRole` (422 with rule number).
- **Acceptance:**
  - Given Rico edits a role he holds, then saving is blocked with "You can't change your own access."
  - Given removing Jose from Head, Canvassing would leave one certifier, then saving is blocked with "At least two people must hold Certify."
  - Given a 🔒 permission is added, then the save asks for approval and the grant is inactive until approved.

### ADM-03 Sensitive grant approvals · `/console/admin/approvals` · P2
- ELECOM heads only (reached from the Records tab row or Today). "Needs your decision" separate from "Your requests" (naming who can decide). Each request states what the permission allows, its scope and what approving does; decided requests show who and when. Approve / Reject 🔒; never your own.
- **Data / API:** `listGrantRequests`, `decideGrant`. **Acceptance:** the seeded request (Ana · Control voting) can be approved by Maria, and Ana then gets that permission (college-scoped roles still cannot run election-wide voting controls).

### ADM-04 Party watchers · `/console/admin/watchers` · P3
Admin · Manage. One sentence on what a watcher can do; list; assign; quiet Revoke (red only in the confirmation). `listWatchers`, `assignWatcher`, `revokeWatcher`, `listParties`.

### ADM-05 System and backups · `/console/admin/system` · P3
- One overall sentence, then a list; marks only for problems. Backups; restore drill (timed, logged); recovery mode notice. `getSystemHealth`, `startRestoreDrill`.
- Reopening after recovery mode needs two people; the control is on **VOT-03**, not on this screen.

### ADM-06 Settings · `/console/admin/settings` · P3
- One list with each state in words: CMU email shortcut (off; needs ELECOM approval; 🔒; names the approver), Any desk can approve (off), session timeouts (read-only: staff 30 minutes idle; student with open ballot 15, warning at 13; kiosk 3, warning at 2). Confirmations name the setting. `getSettings`, `updateSettings`.

### DEMO-01 Demo controls · floating · P1 (prototype only)
Act as · Moment · Scenarios · Inbox · Reset (see `../../mock-api.md` §5). Not built in production; the real demo build keeps only the audited phase controller. A "Demo · synthetic data" strip shows on every page type.

### DEMO-02 Demo inbox · tab · P1 (prototype only)
Last 20 emails and codes. Never visible on student or kiosk screens in the real demo build (presenter-only page behind staff auth).

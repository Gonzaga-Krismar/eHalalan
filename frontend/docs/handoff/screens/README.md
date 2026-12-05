# Screen specifications

One file per area. Each screen uses the same fields (plan §10 format):

**Purpose · Actors / permission · Entry · Elements and interactions · Validation · States · Data / API · Audit · Prototype vs real · Acceptance (Given / When / Then)**

Common to every screen (not repeated):
- States **loading** (skeleton), **error** (calm callout + Try again), **no permission** (NoAccess with a way back), and **offline / server down** (OfflineScreen with auto-retry) are always present.
- Layout and components follow `../../ux/UX-RULES.md` and `../../design-system.md`; exact copy is the screen's (message keys in `../07-messages-and-notifications.md`). Open decisions: `../10-open-questions.md`.
- Works at 390 / 768 / 1440 px unless noted; keyboard and screen-reader requirements from `08-security-privacy-a11y.md`.
- Every write creates an audit entry (`06-api-contract.md` conventions); only notable audit effects are listed.

| File | Screens |
|---|---|
| `public.md` | PUB-01 – PUB-24 (except PUB-11/12/13/21, PUB-22, PUB-23 which are in tally-results / student) |
| `student.md` | PUB-23, STU-01 – STU-13, PUB-22 |
| `candidacy.md` | CAN-01 – CAN-11, CNS-01 – CNS-06 |
| `staff-info.md` | STF-01 – STF-05, INF-01 – INF-08 |
| `registry.md` | REG-01 – REG-08 |
| `voting-polling.md` | VOT-01 – VOT-04, POL-01 – POL-05 |
| `tally-results.md` | TAL-01 – TAL-08, PUB-11, PUB-12, PUB-13, PUB-21 |
| `records-admin.md` | REC-01 – REC-06, ADM-01 – ADM-06, DEMO-01/02 |

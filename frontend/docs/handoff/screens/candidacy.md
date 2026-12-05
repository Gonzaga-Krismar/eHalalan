# Candidacy screens (FR-06–12)

Student side in StudentLayout (Me → Candidacy / Party tabs, shown only with the capability). Staff side in StaffLayout, scoped per election (SSC head and screeners → SSC; college heads → their college).

## Student side

### CAN-01 Before you start · `/me/candidacy/start` · P1
- **Elements:** filing deadline in human units ("4 days left", hours on the last day) and the main button (Start / Continue filing) at the top; document list with uploaded ones marked and "Download template" where one exists; "about 15 minutes"; filing guide and privacy as plain links.
- **States:** filing not open · closed · active application exists → tracker.
- **Data / API:** `getFilingGuide`, `getMyApplication`. **Acceptance:** with an active application, redirects to CAN-06 (BR-30).

### CAN-02 – CAN-05 Wizard (5 steps) · `/me/candidacy/file/*` · P1
- **Elements:** named steps (side list on desktop, "Next: …" on phone), "Save and exit", autosave status. 1 Position (select) and party · 2 Profile (photo with crop zoom only once a photo exists, bio ≤300 words, platform points in two-line boxes) · 3 Documents ("Still needed (n)" first, then "Uploaded (n)"; file rules in one line above; quiet upload buttons, one primary) · 4 Contact ("How should ELECOM contact you?"; privacy promise once) · 5 Review (everything voters and ELECOM will get, including photo and platform; while incomplete the primary reads "Go to step N" and each missing step is named) → Submit → receipt with three next steps.
- **Validation:** required fields per step, errors under the field; PDF/JPG/PNG ≤5 MB (BR-31); party choice → slate waiting.
- **Data / API:** `saveDraft` (debounced 1 s), `uploadDocument`, `submitApplication`.
- **Prototype vs real:** fake uploads; real private storage, type sniffing, image re-encoding. The prototype has a quiet demo control for the 7 MB error.
- **Acceptance:**
  - Given Carlo leaves at step 3, then the wizard resumes there with his uploads.
  - Given a 7 MB file, then "This file is 7 MB. The limit is 5 MB." and nothing uploads.
  - Given submit confirmed, then the receipt shows "Filed (not yet approved)" with a reference (BR-32).

### CAN-06 Tracker · `/me/candidacy` · P1
- **Elements:** one "now" block, same place and shape in every state (what is needed, by when, where, one action); messages from ELECOM beside progress (desktop: now and messages left, timeline right); campaign materials link; "Withdraw my candidacy" as a quiet link at the end.
- **States:** each tracker state + Needs fixing · Not fixed · Denied · Hardcopy not received · Withdrawn · Disqualified.
- **Acceptance:** Needs fixing with COR flagged lists only that item with its fix-by date; Approved shows where and when to bring the hardcopy, with the print pack.

### CAN-07 Fix deficiencies · `/me/candidacy/fix` · P1
Flagged documents first with notes; locked ones folded into one line. The submit button appears once a new file is chosen; until then a sentence says what to do. `fixDeficiency`. Acceptance: unflagged documents can't be replaced (BR-35).

### CAN-08 Campaign materials · `/me/candidacy/materials` · P2
Existing materials with status (and rejection reason) first on phones, form beside on desktop. Locked after ballot lock (BR-39). `listMyMaterials`, `submitMaterial`.

### CAN-09 Withdraw · `/me/candidacy/withdraw` · P2
Names the candidacy (position · party · reference); explains before / after lock (BR-40); Keep (first) and Withdraw side by side, both enabled; Withdraw without the typed word says what to type. `withdrawApplication`. Acceptance: after lock the text says the name stays on the ballot with a notice.

### CAN-10 Party registration · `/me/party/register` · P2
Two headed sections; officer rule above the officer fields (≥3); already registered: a sentence and one button. Name and acronym unique. `registerParty`.

### CAN-11 Party dashboard · `/me/party` · P2
- **Elements:** status (reason if rejected) → "Waiting for your decision" (Confirm / Decline with reason) → compact slate → one "People" tile (watchers up to 3, representatives up to 2).
- **States:** rejected party: reason and "Register again" only.
- **Data / API:** `getMyParty`, `decideSlateMember`, `nameWatcher`.
- **Acceptance:** Given Bea declines a candidate, then the candidate gets a notice and can switch to Independent until filing closes (BR-37, `switchToIndependent`).

## Staff side

Info, Candidacy and Registry pages are reached through the module's page list (screens-and-routes §7).

### CNS-01 Candidacy dashboard · `/console/candidacy` · P2
What needs this officer first, then counts per status, party slate completeness and deadlines (the hardcopy venue shown once). `getCandidacyDashboard`. Acceptance: counts equal the queue filtered by each status.

### CNS-02 Screening queue · `/console/candidacy/queue` · P1
- **Elements:** opens on "To screen", oldest first; a row opens the review; labelled rows on phones.
- **States:** empty · out of filing season (read-only) · scoped.
- **Data / API:** `listApplications`. **Acceptance:** Ana sees only College C; an SSC application URL gives NoAccess.

### CNS-03 Application review · `/console/candidacy/applications/:id` · P1
- **Elements:** one "Next step" panel (first on phone, beside the documents on desktop) holds the single primary action; each document shows only the actions possible now (accept / needs fixing); qualifications, candidate info, scoped contact, slate status, history; Recommend, Send deficiency notice, Extend deadline, Approve, Deny.
- **Validation:** deficiency needs ≥1 item with a note and a future fix-by; deny needs a reason; the same person cannot approve twice (409 `same_approver`).
- **Data / API:** `getApplication`, `setDocumentStatus`, `recommend`, `sendDeficiencyNotice`, `extendDeadline`, `approveApplication`, `denyApplication`. Route: Candidacy · Manage; approve and deny: Approve.
- **Acceptance:** with 2 approvals required, Maria's approval shows "1 of 2" and Lito's makes it Approved (candidate gets N-08); Maria cannot approve again.

### CNS-04 Hardcopy desk · `/console/candidacy/hardcopy` · P2
Type or pick the reference; list of who is still expected; check three things → Hardcopy received → Official candidate and registration approved (BR-36). Missed deadlines: extend / deny. `findByReference`, `markHardcopyReceived`, `listApplications`.

### CNS-05 Parties · `/console/candidacy/parties` · P2
Waiting registrations first; Approve or Reject with a reason the party sees; others for look-up. `listStaffParties`, `decideParty` (Candidacy · Manage).

### CNS-06 Materials queue · `/console/candidacy/materials` · P3
Waiting first (oldest first), decided on a second tab; Approve / Reject (reason). Candidacy · Approve. `listMaterials`, `decideMaterial`.

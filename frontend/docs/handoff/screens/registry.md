# Voter Registry screens (FR-13–19, staff side)

Layout: StaffLayout; pages: Voter list · Desk mode · Exceptions · Progress and reminders · Corrections, then "List updates" (Import, Refresh). Scope: college reps and heads see their college only. Every search is logged (BR-22).

### REG-01 Voter list · `/console/registry` · P2
- **Elements:** one summary sentence; search; one "Show" select with counts; compact rows (ID never wraps, status as text with a dot, "Not in latest list"); row opens details with activation history (no ballot information); Export (Registry · Approve, 🔒). Totals come from `registration_by_college`.
- **Data / API:** `listVoters`, `getVoterDetail`, `logVoterLookup`, `exportVoters`.
- **Acceptance:** Given Ana exports, then the re-confirm code is required and emails are not included.

### REG-02 Import wizard · `/console/registry/import` · P2
- **Elements:** steps Upload → Match columns → Preview grouped issues (fix / skip) → Import (all or nothing) → Summary; history.
- **Validation:** required columns; duplicates; missing college; Import blocked while issues remain (BR-10).
- **States:** frozen from the freeze date (BR-12) · upload error.
- **Data / API:** `getImportHistory`, `uploadMasterlist`, `previewImport`, `resolveImportIssue`, `commitImport`.

### REG-03 Refresh · `/console/registry/refresh` · P2
Summary (new / changed / missing) and Save with its reason at the top, samples below; missing students are flagged, never deleted (BR-11). `previewRefresh`, `commitRefresh`.

### REG-04 Desk mode · `/console/registry/desk` · P1
- **Purpose:** approve a student in about 10 seconds after seeing them and their CMU ID (DEC-24).
- **Elements:** one thing at a time: either the scanner (with manual code / ID entry) or the student's card at the top with warnings, a plain checklist and a sticky Approve bar; Can't approve (reasons); Undo toast 10 s; approved-today as plain text; queue facts and Remind waiting in a quiet side list. Prototype only: "Demo shortcuts" disclosure. The page list is hidden here (focused task with its own exit).
- **States:** ready · card · already approved · other college · registration closed · several pending emails · not found · camera blocked.
- **Data / API:** `scanActivationQr`, `getDeskToday`, `approveActivation`, `undoApproval`, `rejectActivation`, `sendReminders`.
- **Acceptance:**
  - Given Juan with 2 pending requests, when Rina scans, then "Another email also tried to activate this ID" shows before Approve.
  - After Approve, Undo is offered for 10 s; Undo restores Juan to Waiting with both requests.
  - No control approves more than one student at once (BR-18).

### REG-05 Exceptions · `/console/registry/exceptions` · P2
Group filter with counts; each row has one main action "Fix" and a quiet "Student help"; cases are fixed one by one after an ID check. `listExceptions`, `resolveException`.

### REG-06 Progress and reminders · `/console/registry/progress` · P2
One summary line; one row per college (own college first) with one **Remind** that asks who (waiting or not started) in the dialog; two clear buttons when there is only one college. View: Registry · View; reminders: Manage. `getProgress`, `sendReminders`.

### REG-07 Corrections · `/console/registry/corrections` · P2
Queue; COR-checked tick; Apply / Reject (reason); only the oldest waiting item has the primary button; after the freeze a second approval by an ELECOM head. The student gets notice N-13. `listCorrections`, `decideCorrection`. Acceptance: after the freeze, Apply by Ana leaves "Waiting for second approval" until Maria approves.

### REG-08 Student help · `/console/registry/help/:studentId` · P2
Masked email, delivery statuses; Change email (ID check, reason), Resend, Reset activation (🔒 approve activations, reason), each with a "use this when" line and the likely fix primary; back to the voter list. `getStudentHelp`, `changeStudentEmail`, `resendStudentCode`, `resetStudentActivation`. Acceptance: with email_bounced, Lea's last code shows Bounced.

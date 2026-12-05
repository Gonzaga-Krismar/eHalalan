# 06 · API contract

Inertia serves pages (`GET` routes return a page component + props). JSON endpoints below are used for async actions (autosave, desk mode, ballot status, polling). Names in `code` are the prototype's function names (`src/mock/api/*.ts`, one file per area, re-exported by `index.ts`). Use the same names for Vue composables to keep the mapping obvious.

## Conventions

- **Permissions** are written `module·level`, `+key` for a 🔒 sensitive permission. The prototype checks them inside each function; the real build must do the same on the server. "Control voting" below means `voting·approve +control_voting` held for the whole election (not college-scoped). "Publisher" means `voting·view +publish`, not college-scoped.
- Where a 🔒 action is listed, the prototype collects the code in the screen before calling; the server must require it.

- Base path `/api`. JSON. CSRF via Laravel/Inertia. Session cookie auth (students, staff, officer device).
- Times: ISO 8601 with offset. Money: none. IDs: opaque strings.
- **Errors** (`{ code, message, fields? }`):

| HTTP | code examples | Meaning |
|---|---|---|
| 401 | `signed_out` | sign in again |
| 403 | `no_permission`, `out_of_scope`, `live_tally_off` | permission or scope |
| 404 | `not_found`, `not_published` | missing or not public yet |
| 409 | `already_approved`, `already_voted`, `phase_closed`, `same_approver` | conflict with current state |
| 422 | `validation` + `fields` | form errors (messages from 07) |
| 423 | `ballot_locked`, `list_frozen`, `registration_closed` | locked |
| 428 | `reconfirm_required` | 🔒 action needs `X-Reconfirm` code |
| 429 | `too_many_attempts` + `retry_after` | rate limits |
| 503 | `unavailable` | calm unavailable screen + retry |

- **🔒 actions** require header `X-Reconfirm: <6-digit code>` obtained from `POST /api/auth/reconfirm/request`.
- **Pagination:** `?page=1&per_page=25&sort=filed_at&dir=asc&q=…&filter[status]=…` → `{ data: [], meta: { page, per_page, total } }`.
- Every write returns the updated resource and writes an audit entry.

## Public / Info

| Function | Method + path | Notes |
|---|---|---|
| `getSiteState` | GET /api/site | event, phases, pinned notices, settings flags (live tally on?), server time |
| `listNews` / `getNews` | GET /api/news · /api/news/{slug} | published only |
| `getSchedule` | GET /api/schedule | milestones |
| `listElections` / `getElection` | GET /api/elections · /{id} | |
| `listCandidates` / `getCandidate` / `getParty` | GET /api/candidates?election=&position= · /{id} · /api/parties/{id} | public fields only; 404 for non-approved parties |
| `getTurnout` | GET /api/turnout | aggregates; cache 30 s |
| `getLiveTally` | GET /api/elections/{id}/live-tally | 403 `live_tally_off` when off, 403 `live_tally_paused` (with reason) when paused; labels only |
| `getResults` | GET /api/elections/{id}/results?version= | 404 `not_published` before publish; returns result, versions, positions, candidates, colleges, `protest_closes` (24 h after first publication), `previous_turnout` |
| `getTimeline` / `getStatus` | GET /api/timeline · /api/status | cached; status includes pauses and `recovery_mode` |
| `submitPrivacyRequest` | POST /api/privacy-requests | {type, name, email, details?} → {reference} |
| `getHelpState` | GET /api/help/state | {email_delayed} |
| `submitHelpReport` | POST /api/help-reports | {topic, details, contact?} → {reference} |
| `compareCandidates` | GET /api/candidates/compare?ids= | sorted by surname; 404 `not_public` before the official list; 422 `too_few`, `different_positions` |
| `listColleges` / `listParties` | GET /api/colleges · /api/parties | public |

## Auth

| Function | Method + path | Body → Response |
|---|---|---|
| `requestStudentCode` | POST /api/auth/student/code | {student_id} → {challenge_id, email_masked, resend_after} · 404 not on list · 409 not registered |
| `verifyStudentCode` | POST /api/auth/student/verify | {challenge_id, code} → session · 422 wrong code (attempts_left) · 429 |
| `staffSignIn` | POST /api/auth/staff | {email, password} → {challenge_id} |
| `verifyStaffCode` | POST /api/auth/staff/verify | {challenge_id, code \| backup_code, trust_device?} → session |
| `officerUnlock` | POST /api/auth/officer/unlock | {pin} |
| `requestReconfirmCode` / `reconfirm` | POST /api/auth/reconfirm/request · /verify | → code by email; verify returns a short-lived token used as `X-Reconfirm` |
| `signOut` | POST /api/auth/signout · /signout-all | |
| `setOfficerPin` / `lockOfficerScreen` / `handToVoter` / `getOfficerState` | POST /api/officer/pin · /lock · /hand-over · GET /api/officer | polling officer; 6 digits, weak PINs refused; 5 wrong PINs end the session (429 `full_signin`) |
| `getLockState`, `getBackupCodesLeft` | part of the sign-in responses | `staffSignInAs` is demo-only |

## Registration (student)

| Function | Method + path | Body → Response |
|---|---|---|
| `startActivation` | POST /api/activation | {student_id, email} → {request_id, email_masked} · errors: `not_on_list`, `email_in_use`, `already_activated` |
| `verifyActivationCode` | POST /api/activation/{id}/verify | {code} → {status: waiting} |
| `changeActivationEmail` | PATCH /api/activation/{id} | {email} (only while pending) |
| `resendCode` | POST /api/activation/{id}/resend | 429 with retry_after |
| `getMyStatus` | GET /api/me/status | {voter, activation, ballots[], participations[], next_action, dates} |
| `getMyQr` | GET /api/me/qr | {qr_token, short_code, expires_at} |
| `getMyCorrection` / `submitCorrection` | GET · POST /api/me/corrections | {type, details ≥10}; one open at a time |
| `listMyNotices` / `markMyNoticeRead` | GET /api/me/notices · POST /read | own only; {id \| 'all'} |
| `listMyCases` / `submitMyCase` | GET · POST /api/me/cases | {type: complaint\|recount, election_id, position_id?, description ≥20}. Server must enforce the 24 h window (BR-80); the mock does not on this call |

## Registry (staff)

| Function | Method + path | Notes |
|---|---|---|
| `listVoters` | GET /api/registry/voters | registry·view; scoped; logged. Other registry defaults: view for progress; manage for exceptions, reminders, import, refresh; approve for freeze, export, desk |
| `scanActivationQr` | POST /api/registry/desk/scan | {qr_token \| short_code \| student_id} → {request, voter, warnings[], other_pending[]} |
| `approveActivation` | POST /api/registry/desk/{request}/approve | registry·approve (college); 🔒 permission (no per-action code: desk speed); 409 `already_approved` (by, at); 423 `registration_closed` |
| `undoApproval` | POST /api/registry/desk/{request}/undo | ≤10 s, same officer |
| `rejectActivation` | POST /api/registry/desk/{request}/reject | {reason} |
| `listExceptions` / `resolveException` | GET /api/registry/exceptions · POST /{id}/resolve | grouped by type |
| `getProgress` / `sendReminders` | GET /api/registry/progress · POST /api/registry/reminders | {group: waiting\|not_started, college_id} |
| `uploadMasterlist` → `previewImport` → `commitImport` | POST /api/registry/imports · GET /{id}/preview · POST /{id}/commit | 423 after freeze; commit 422 while issues |
| `previewRefresh` / `commitRefresh` | POST /api/registry/refresh … | diff {added, changed, missing} |
| `listCorrections` / `decideCorrection` | GET /api/registry/corrections · POST /{id}/decision | {decision: apply\|reject\|second_approve, reason?, coc_checked}; registry·manage; second approval: a different, university-scope person |
| `getStudentHelp` | GET /api/registry/help/{student_id} | registry·manage; delivery statuses |
| `changeStudentEmail` / `resendStudentCode` | POST /api/registry/help/{student_id}/email · /resend | registry·manage (college); email change needs ID check + reason |
| `resetStudentActivation` | POST /api/registry/help/{student_id}/reset | registry·approve +approve_activations; {reason} |
| `getVoterDetail` / `logVoterLookup` | GET /api/registry/voters/{student_id} · POST /lookup-log | registry·view; logged |
| `getDeskToday` | GET /api/registry/desk/today | registry·view |
| `resolveImportIssue` / `getImportHistory` | POST /api/registry/imports/{id}/issues · GET /api/registry/imports | registry·manage |
| `freezeVoterList` | POST /api/registry/freeze | |
| `exportVoters` | POST /api/registry/export | 🔒 `X-Reconfirm`; CSV without emails |

## Voting

| Function | Method + path | Permission · notes |
|---|---|---|
| `getMyBallots` | GET /api/me/ballots | student; ordered, with prerequisite, status, `voting`, `paused`, `paper`, grace |
| `getBallotContent` / `practiceBallot` | GET /api/ballots/{election}/content · /api/practice | positions + candidates in ballot order; practice stores nothing |
| `openBallot` | POST /api/ballots/{election}/open | records "opened" for grace (BR-59) |
| `submitBallot` | POST /api/ballots | {election_id, selections, idempotency_key} → **202** {submission_id}; repeat key → same submission; refused during an all-voting pause |
| `getSubmissionStatus` | GET /api/ballots/submissions/{id} | {state: checking\|recorded\|not_recorded, reference?, recorded_at?, reason?} |
| `getReadiness` | GET /api/voting/readiness | voting·view; items, `unlock`, `unlock_approvers`, `can` |
| `lockBallot` / `runTestElection` / `runEmailCheck` | POST /api/voting/lock · /test · /email-check | voting·manage; before voting |
| `requestUnlock` / `approveUnlock` / `cancelUnlockRequest` | POST /api/voting/unlock · /approve · DELETE | Control voting; ⚖ (409 `same_person`); reason ≥10; 423 `voting_opened` |
| `getBallotPreview` | GET /api/voting/preview/{election} | voting·view; college staff: own college |
| `getVotingControl` | GET /api/voting/control | voting·view; state per scope, live tally, reports, history, `reopen` |
| `pauseVoting` / `resumeVoting` / `extendVoting` / `closeVoting` | POST /api/voting/{event}/pause … | Control voting 🔒; {scope: all\|college, reason ≥10, minutes 5–120}; 423 `recovery` |
| `requestReopen` / `approveReopen` / `cancelReopenRequest` | POST /api/voting/reopen · /approve · DELETE | Control voting 🔒 ⚖; only in recovery mode (409 `not_in_recovery`) during the voting stage |
| `setLiveTally` / `cancelLiveTallyRequest` / `pauseLiveTally` | POST /api/elections/{id}/live-tally … | Publisher 🔒; on needs two (first call → pending), off needs one |
| `getPollingPlaces` / `assignOfficer` / `removeOfficer` | GET /api/voting/polling-places · POST · DELETE …/officers | voting·manage (college-scoped writes) |
| `getOfficerBoard` | GET /api/polling/board | polling officer (or voting·view in a college scope), screen unlocked (423 `screen_locked`) |
| `lookupVoter` | POST /api/polling/lookup | officer; masked card + result; logged |
| `getOnsiteCode` / `issueOnsiteCode` / `cancelOnsiteCode` | GET · POST · DELETE /api/polling/codes | officer; {student_id, assisted} → {code, expires_at}; one active per student; cancel needs a reason |
| `getKioskState` / `kioskStart` | GET /api/kiosk · POST /api/kiosk/start | registered kiosk; {student_id, code}; 429 `ask_officer` after 3 |
| `kioskOpenBallot` / `kioskSubmitBallot` / `getKioskSubmissionStatus` | POST /api/kiosk/ballots/{election}/open · POST /api/kiosk/ballots · GET …/{id} | kiosk session; same idempotency rules as online |
| `kioskClear` / `kioskFinish` | POST /api/kiosk/clear · /finish | idle clear cancels the code; finish forgets the voter |
| `listPlaceIncidents` / `reportIncident` | GET · POST /api/polling/incidents | officer; → {reference} |

## Candidacy

| Function | Method + path | Notes |
|---|---|---|
| `getFilingGuide` | GET /api/elections/{id}/guide | |
| `getMyApplication` / `saveDraft` | GET /api/me/application · PATCH /api/me/application | autosave debounced 1 s |
| `uploadDocument` | POST /api/me/application/documents/{requirement} | multipart; 422 type/size |
| `submitApplication` | POST /api/me/application/submit | → {reference, status: filed} |
| `fixDeficiency` | POST /api/me/application/fix | only flagged items |
| `withdrawApplication` | POST /api/me/application/withdraw | {reason}; typed confirmation in the screen |
| `listMyMaterials` / `submitMaterial` | GET · POST /api/me/materials | own |
| `getMyParty` / `switchToIndependent` | GET /api/me/party · POST /api/me/application/independent | student; party writes need the Party Rep capability |
| `registerParty` / `decideSlateMember` / `nameWatcher` | POST /api/parties · POST /api/parties/{id}/slate/{application} · POST /api/parties/{id}/watchers | |
| `listApplications` / `getApplication` | GET /api/candidacy/applications · /{id} | candidacy·view; scoped |
| `setDocumentStatus` | POST /api/candidacy/applications/{id}/documents/{requirement} | candidacy·manage; {status: accepted\|needs_fixing, note?} |
| `findByReference` | GET /api/candidacy/hardcopy?reference= | candidacy·manage |
| `listStaffParties` / `listMaterials` | GET /api/candidacy/parties · /materials | candidacy·view · candidacy·approve |
| `recommend` / `sendDeficiencyNotice` / `extendDeadline` | POST /api/candidacy/applications/{id}/… | {items[], note, fix_by} |
| `approveApplication` / `denyApplication` | POST …/approve · …/deny | candidacy·approve; 409 `same_approver`; deny {reason} |
| `markHardcopyReceived` | POST …/hardcopy | also approves registration |
| `decideParty` / `decideMaterial` | POST /api/candidacy/parties/{id}/decision · /materials/{id}/decision | |
| `getCandidacyDashboard` | GET /api/candidacy/dashboard | |

## Tally

| Function | Method + path | Permission · notes |
|---|---|---|
| `getTurnoutMonitor` | GET /api/tally/turnout | tally·view or watcher; no vote counts |
| `getTallyOverview` / `listResultVersions` | GET /api/tally/{election} · /versions | tally·view |
| `runChecks` / `recordFailedChecks` | POST /api/tally/{election}/checks · /failed | tally·manage; after close; a failure opens one incident |
| `getCanvass` / `getCertifyView` | GET /api/tally/{election}/canvass · /certify | tally·view |
| `certify` | POST /api/tally/{election}/certify | tally·approve +certify 🔒; 409 `already_certified`, `checks_failed` |
| `publish` / `cancelSchedule` | POST /api/tally/{election}/publish · DELETE /schedule | tally·approve +publish 🔒; {at?}; one person in the prototype (open question) |
| `listTies` / `recordTieResolution` | GET /api/tally/ties · POST | tally·manage; {election_id, position_id, winner_id, on, note} |
| `publishCorrection` | POST /api/tally/{election}/versions | tally·approve +publish 🔒; {reason} |
| `getZipGradeTemplate` / `importZipGrade` | GET · POST /api/tally/zipgrade | tally·manage; {csv, dry_run?} |
| `listRecounts` / `getRecount` / `runRecount` | GET /api/tally/recounts · /{case} · POST | tally·manage |

## Records / Admin

| Function | Method + path | Permission · notes |
|---|---|---|
| `listCases` / `getCase` | GET /api/cases · /{id} | records·view |
| `fileCase` | POST /api/cases | walk-in entry: records·manage; recount only within 24 h of publication |
| `advanceCase` / `decideCase` | POST /api/cases/{id}/step · /decision | records·manage (a respondent may send `explanation`) · records·approve; hearing before decision on complaints |
| `listAudit` / `verifyAuditLog` / `exportAudit` | GET /api/audit · POST /verify · /export | records·view · view · approve 🔒 (CSV) |
| `listBreaches` / `getBreach` / `updateBreachStep` | GET /api/incidents/breach · /{id} · PATCH /{id}/steps/{key} | records·view · view · manage. Opening a breach has no endpoint in the prototype |
| `getRetention` / `requestDeletion` / `approveDeletion` | GET /api/retention · POST /delete · /approve | records·view · approve ⚖ (403 `same_person`; `cancel` flag) |
| `getHandover` / `completeHandoverStep` / `exportHandover` | GET /api/handover · POST /steps/{key} · /export | records·approve; export 🔒 |
| `listUsers` / `inviteUser` / `resetBackupCodes` / `signOutAllDevices` | GET · POST /api/admin/users … | admin·view · manage |
| `listRoles` / `getRole` / `validateRole` / `saveRole` | GET /api/admin/roles · /{id} · POST /validate · PUT | admin·view; save: admin·approve +manage_roles 🔒 (422 with rule 1–7) |
| `listGrantRequests` / `decideGrant` | GET /api/admin/grants · POST /{id}/decision | records·approve, ELECOM head, never own request 🔒; also decides setting requests |
| `listWatchers` / `assignWatcher` / `revokeWatcher` | GET · POST · DELETE /api/admin/watchers | admin·view · manage |
| `getSystemHealth` / `startRestoreDrill` | GET /api/admin/system · POST /restore-drill | admin·view · approve |
| `getSettings` / `updateSettings` | GET · PATCH /api/admin/settings | admin·view · approve; shortcut needs head approval 🔒 |

## Staff shell and Info

| Function | Method + path | Permission · notes |
|---|---|---|
| `getTodayItems` | GET /api/console/today | any staff; filtered by permission and scope |
| `searchConsole` | GET /api/console/search?q= | any staff; student look-ups masked and logged |
| `listNotifications` / `markNotificationRead` | GET /api/console/notifications · POST /read | any staff, own |
| `getTourState` / `completeTour` | GET · POST /api/console/tour | any staff |
| `listConsoleElections` / `getConsoleEvent` / `getConsoleFilingGuide` / `listConsoleNews` / `getConsoleNews` | GET /api/console/… | info·view |
| `saveElection` / `saveEvent` / `saveFilingGuide` / `saveNews` / `createElectionFromPrevious` | PUT / POST /api/info/… | info·manage |
| `publishNews` | POST /api/info/news/{id}/publish | info·approve |
| `listPages` / `savePage` | GET · PUT /api/info/pages | info·manage |
| `getPerson` / `searchPeople` | GET /api/people… | staff pickers; scoped |

## Demo-only (`DEMO_MODE=true`)

`actAs`, `applySnapshot`, `setScenario`, `resetDemo`, `listDemoEmails`: **not part of production**. In the real demo build, keep only the phase controller (audited) and the Demo inbox (DEC-09, 12).

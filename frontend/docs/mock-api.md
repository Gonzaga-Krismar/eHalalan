# Mock backend, store and Demo controls

The prototype has **no real backend**. `src/mock/` imitates the Laravel API so that screens behave exactly as they will in production: loading time, rules, errors, audit entries and emails.

## 1. Files

| File | Job |
|---|---|
| `src/data/types.ts` | Entity types. **Field names match the real database** (snake_case). Don't rename. |
| `src/data/seed.ts` | Joins `seed-core.ts`, `seed-people.ts`, `seed-results.ts` (generated, don't edit) and adds ~250 bulk voter rows from `generate-voters.ts`. The presentation dataset (AUD-09): 15,000-voter totals plus ~60 detailed people. **Totals on screens come from `colleges`, `registration_by_college`, `turnout_*` and `results`, never from counting rows.** |
| `src/mock/store.ts` | One in-memory store created from a deep copy of the seed. Exposes `getState()`, `setState(fn)`, `subscribe(fn)`, `reset()`. React reads it with a `useStore(selector)` hook. **Not persisted** (no localStorage), except the Demo bar's chosen role and phase in `sessionStorage`. |
| `src/mock/api/` | Async functions, one per real endpoint, one file per area (`shared`, `public`, `student`, `candidacy`, `screening`, `registry`, `voting`, `tally`, `records`, `admin`, `console`), re-exported by `index.ts`. Every screen talks only to these. |
| `src/mock/core.ts` | Shared plumbing: latency, errors, permission checks, audit, demo email. |
| `src/mock/scenarios.ts` | Failure and edge toggles read by the API files. |
| `src/mock/rules.ts` | Pure rule helpers used by the API files (eligibility, phase gates, two-person checks). |
| `src/demo/DemoBar.tsx` | Presenter controls (§5). |

## 2. How every API function behaves

```ts
// pattern for every function in mock/api/*.ts
export async function approveActivation(input: { request_id: string }): Promise<Result<ActivationRequest>> {
  await latency();                         // 300–700 ms; 2–4 s when "Slow network" is on
  failIfScenario('server_down');           // throws ApiError(503)
  requireUser(['registry.approve']);       // ApiError(403) if the current role lacks it
  // …rule checks → ApiError(409 | 422) with a message key from 07-messages
  // …mutate store, add audit entry, queue demo email
  return ok(updated);
}
```

- `Result<T>` = `{ ok: true, data: T } | { ok: false, error: { status, code, message, fields? } }`. Screens never `try/catch` raw errors.
- Status codes mean the same as in Laravel: **401** signed out · **403** no permission · **404** not found · **409** conflict (already approved, phase closed) · **422** validation (`fields: { email: 'This email is already linked to another student.' }`) · **423** locked (ballot lock, freeze) · **429** too many tries · **503** unavailable.
- Every write appends an `AuditEntry` written as a sentence: *"Rina V. (College C desk) approved Juan Dela Cruz's registration · 9:14 AM"*.
- Anything that would send an email instead pushes a `DemoEmail` to the Demo inbox.
- Scope is enforced: a College C head asking for College F data gets 403.

## 3. API functions (name = real endpoint)

Group names map to Laravel controllers. Paths, payloads and **permissions** are in `handoff/06-api-contract.md`.

| Area (file) | Functions |
|---|---|
| shared | `getSiteState` · `listColleges` · `listElections` · `getElection` · `getSchedule` · `listNews` · `getNews` · `listCandidates` · `getCandidate` · `listParties` · `getParty` · `getTurnout` · `getTimeline` · `getResults` · `getMyStatus` · `getPerson` · `searchPeople` · `requestReconfirmCode` · `reconfirm` · `signOut` (plus UI hooks such as `useSession`) |
| public | `getLiveTally` · `getStatus` · `getHelpState` · `submitHelpReport` · `submitPrivacyRequest` · `compareCandidates` |
| student | `requestStudentCode` · `verifyStudentCode` · `startActivation` · `changeActivationEmail` · `resendCode` · `verifyActivationCode` · `getMyQr` · `getMyCorrection` · `submitCorrection` · `getBallotContent` · `practiceBallot` · `getMyBallots` · `openBallot` · `submitBallot` · `getSubmissionStatus` · `listMyNotices` · `markMyNoticeRead` · `listMyCases` · `submitMyCase` |
| candidacy | `getFilingGuide` · `getMyApplication` · `saveDraft` · `uploadDocument` · `submitApplication` · `fixDeficiency` · `withdrawApplication` · `listMyMaterials` · `submitMaterial` · `getMyParty` · `registerParty` · `decideSlateMember` · `nameWatcher` · `switchToIndependent` |
| screening | `getCandidacyDashboard` · `listApplications` · `getApplication` · `recommend` · `setDocumentStatus` · `sendDeficiencyNotice` · `extendDeadline` · `approveApplication` · `denyApplication` · `findByReference` · `markHardcopyReceived` · `listStaffParties` · `decideParty` · `listMaterials` · `decideMaterial` |
| registry | `listVoters` · `getVoterDetail` · `logVoterLookup` · `exportVoters` · `scanActivationQr` · `approveActivation` · `undoApproval` · `rejectActivation` · `getDeskToday` · `listExceptions` · `resolveException` · `getProgress` · `sendReminders` · `uploadMasterlist` · `previewImport` · `resolveImportIssue` · `commitImport` · `getImportHistory` · `previewRefresh` · `commitRefresh` · `freezeVoterList` · `listCorrections` · `decideCorrection` (sends N-13) · `getStudentHelp` · `changeStudentEmail` · `resendStudentCode` · `resetStudentActivation` |
| voting | `getReadiness` · `lockBallot` · `runTestElection` · `runEmailCheck` · `requestUnlock` · `approveUnlock` · `cancelUnlockRequest` · `getBallotPreview` · `getVotingControl` · `pauseVoting` · `resumeVoting` · `extendVoting` · `closeVoting` · `requestReopen` · `approveReopen` · `cancelReopenRequest` · `setLiveTally` · `cancelLiveTallyRequest` · `pauseLiveTally` · `getPollingPlaces` · `assignOfficer` · `removeOfficer` · `getOfficerState` · `officerUnlock` · `setOfficerPin` · `lockOfficerScreen` · `handToVoter` · `officerDesk` · `getOfficerBoard` · `lookupVoter` · `getOnsiteCode` · `issueOnsiteCode` · `cancelOnsiteCode` · `getKioskState` · `kioskStart` · `kioskOpenBallot` · `kioskSubmitBallot` · `getKioskSubmissionStatus` · `kioskClear` · `kioskFinish` · `listPlaceIncidents` · `reportIncident` |
| tally | `getTurnoutMonitor` · `getTallyOverview` · `recordFailedChecks` · `runChecks` · `getCanvass` · `getCertifyView` · `certify` · `publish` · `cancelSchedule` · `listTies` · `recordTieResolution` · `listResultVersions` · `publishCorrection` · `importZipGrade` · `getZipGradeTemplate` · `listRecounts` · `getRecount` · `runRecount` |
| records | `listCases` · `getCase` · `fileCase` · `advanceCase` · `decideCase` · `listAudit` · `verifyAuditLog` · `exportAudit` · `listBreaches` · `getBreach` · `updateBreachStep` · `getRetention` · `requestDeletion` · `approveDeletion` · `getHandover` · `completeHandoverStep` · `exportHandover` |
| admin | `listUsers` · `inviteUser` · `resetBackupCodes` · `signOutAllDevices` · `listRoles` · `getRole` · `validateRole` · `saveRole` · `listGrantRequests` · `decideGrant` · `listWatchers` · `assignWatcher` · `revokeWatcher` · `getSystemHealth` · `startRestoreDrill` · `getSettings` · `updateSettings` |
| console | `staffSignIn` · `verifyStaffCode` · `staffSignInAs` (demo) · `getLockState` · `getBackupCodesLeft` · `getTourState` · `completeTour` · `getTodayItems` · `searchConsole` · `listNotifications` · `getUnreadNotificationCount` · `markNotificationRead` · `listConsoleElections` · `saveElection` · `getConsoleEvent` · `saveEvent` · `getConsoleFilingGuide` · `saveFilingGuide` · `listConsoleNews` · `getConsoleNews` · `saveNews` · `publishNews` · `listPages` · `savePage` · `createElectionFromPrevious` |

## 4. Scenarios (`mock/scenarios.ts`)

Toggled from the Demo bar. Each changes what the API returns.

| Key | Effect | Screens it demonstrates |
|---|---|---|
| `slow_network` | Latency 2–4 s | Skeletons, button spinners |
| `server_down` | Every call returns 503 | Calm unavailable screen + auto-retry |
| `lost_response` | `submitBallot` succeeds but status stays `checking` for 8 s, then `recorded` | "Checking your vote…" |
| `confirm_timeout` | Status stays `checking` > 60 s | "We couldn't confirm yet. Don't submit again." |
| `not_recorded` | Status returns `not_recorded` | "Not recorded, please submit again" |
| `email_down` | No codes delivered; banner on sign-in | Email outage fallback |
| `email_bounced` | Lea's code bounces | Needs attention + REG-08 |
| `duplicate_attempt` | A second pending request exists for Lea's ID | Desk warning; Today spike alert |
| `count_mismatch` | College F election: 1,350 participation records vs 1,347 ballots | Certification blocked, incident opened |
| `tie` | College C councilor F/G 512–512 (on by default) | Tie flag and resolution |
| `empty_lists` | List endpoints return `[]` | Empty states |
| `campus_down` | On-site check-in fails; remote voting fine | Pause on-site flow |
| `recovery_mode` | System starts in Recovery mode; two-person reopening on VOT-03 ends it | VOT-03, ADM-05, PUB-21, voting closed |
| `fast_timers` | Idle and expiry timers run 10× faster | POL-02–04 |

## 5. Demo bar (DEMO-01, DEMO-02)

A small floating **Demo** pill bottom-left (above the phone nav), opening a sheet with four tabs. It is not part of the product: style it neutral grey so it is never confused with real UI, and hide it on the kiosk unless `?demo=1`.

1. **Act as** — one tap to become a seeded person: Visitor · Lea Santos (voter) · Juan Dela Cruz (at the desk) · Kim Navarro (walk-in voter) · Carlo Mendoza (candidate) · Bea Villanueva (party rep) · Rina V. (College C desk) · Ana P. (College C head) · Lito F. (SSC screener) · Maria Reyes (SSC head) · Jose C. (Canvassing) · Paolo Cruz (watcher) · Jun T. (officer) · Rico B. (System Admin) · **Other…** (search any seeded person, e.g. Mika Santiago). Switching navigates to that role's home.
2. **Moment** — the list of `phase_snapshots` from the seed (11 moments, e.g. *Screening · Apr 5 (Carlo needs fixing)*, *Voting · 1:30 PM (College C on-site paused)*, *Voting · 4:56 PM (closing banners)*, *Counting · 8:30 PM (certify)*, *Results · 9:05 PM*). Choosing one resets the store to the seed, then applies that snapshot's overrides and clock. It writes an audit entry "Demo: moved to Voting · 1:30 PM". Server rules still apply.
3. **Scenarios** — the switches from §4.
4. **Inbox** — last 20 emails and codes (to, subject, code in large digits, time). Includes the 🔒 re-confirm code.

Plus **Reset demo** (confirm dialog) which reloads the store from the seed.

## 6. Default demo state

On first load: moment **Campaign · Apr 24 (default)**, acting as **Visitor**. Lea and Juan are `waiting` (Juan has a second pending request → duplicate warning at the desk), Kim has never registered, Carlo is an **Official candidate**, Party Gamma was **rejected**, the readiness checklist has 2 of 7 items left (ballot lock, test ballot), and one 🔒 grant request waits for approval. Other moments tell the rest of the story: *Preparation* (Carlo's draft), *Screening · Apr 5* (Carlo needs fixing), *Screening · Apr 6* (Carlo approved, hardcopy due; the screening queue is full), *Voting · 1:30 PM* (turnout 6,412 = 42.7%, Lea has voted), *Counting* (results ready to certify), *Results* (published).

`issueOnsiteCode()` returns **482 913** the first time in a session, then random 6-digit codes. When a snapshot sets a student to `not_started`, hide that student's seeded activation requests; if Lea registers again, `startActivation` gives her the short code **K7Q-4PX**.

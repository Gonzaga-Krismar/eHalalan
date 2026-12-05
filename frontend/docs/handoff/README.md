# Developer handoff

This folder explains how to turn the clickable prototype into the real eHalalan system (Vue 3 + Inertia + Laravel + Tailwind v4 + PWA, DEC-01) for the **demo / mock election** (DEC-00).

## How to use the prototype

The prototype is a **clickable specification**. It is not production code and is not ported line by line (AUD-01). Use it for these things:

| Use it for | How |
|---|---|
| Layout, spacing, components, copy | Run it (`npm install`, `npm run dev`, http://localhost:5180) and open the screen at 390 / 768 / 1440 px. Copy in the screen is current. Every screen root has `data-screen="<ID>"`, so you can find its file `src/screens/<area>/<ID>-<Name>.tsx`. |
| Behaviour and states | Use the Demo bar: **Act as** (role), **Moment** (phase and clock), **Scenarios** (failures). Every state in the specs can be reached this way. |
| Data shapes | `src/data/types.ts` uses the planned table and field names (snake_case). `02-data-model.md` maps them to tables. |
| API surface | `src/mock/api/*.ts` has one function per real endpoint, named the same. `06-api-contract.md` gives the HTTP routes, payloads and errors. |
| Rules | `src/mock/rules.ts` + `05-business-rules.md`. **Every rule marked "BE" must be enforced again on the server.** The prototype only simulates it. |

## Prototype simulates vs you must implement

| Area | Prototype (simulated in the browser) | Real system (must implement) |
|---|---|---|
| Data | In-memory store from a synthetic seed; reset on reload | MySQL/PostgreSQL via Laravel migrations; dev seeder ~300 voters (DEC-09) |
| Auth | Act-as switcher; codes appear in the Demo inbox | Laravel auth, hashed passwords, emailed 6-digit codes via Resend from a verified domain, backup codes, trusted devices, rate limits (DEC-12, 59, 60, 62) |
| Permissions | `rules.ts` hides UI and blocks mock calls | Policies/gates on every request; scope enforced in queries; Inertia shares permissions for UI hiding only (§15 of the plan) |
| 🔒 re-confirm | Code shown in the Demo inbox | Real emailed code, short expiry, single use; logged |
| Two-person actions | Any second seeded person can approve | Server-side check that approver ≠ requester and holds the permission; pending-action table |
| Ballot submission | `crypto.randomUUID()` key + fake 202 + polling | Idempotency key unique per (election, voter); transaction that writes participation and anonymous ballot separately; status endpoint; no timestamps on ballots (DEC-22, 29, 30) |
| Timers (idle, grace, kiosk) | Demo clock; Fast timers switch | Server clock is the authority for open/close/grace; client timers for idle only |
| Live tally | Fixed snapshot from the seed | Scheduled job every 30 min; label shuffling sealed on the server; never exposed to staff (DEC-57) |
| Counting and checks | Results come from the seed | Count job after close; reconciliation checks; mismatch opens an incident and blocks certify (DEC-50) |
| Emails | Demo inbox | Resend + queue + delivery webhooks (Sent / Delivered / Bounced) |
| Files | Fake upload progress, no storage | Private storage (not public disk), virus/type/size checks, signed URLs for scoped staff only |
| QR codes | Static image + K7Q-4PX | Signed, expiring (10 min) token from the student's session (DEC-23) |
| Audit log | Array of sentences | Append-only table with hash chain for "Log verified ✓" (DEC-55) |
| PWA, offline | Not simulated | Vite PWA: cache app shell and public pages only; never cache authenticated pages or ballots (DEC-65, 70) |
| Demo controls | Demo bar | `DEMO_MODE` flag: banner, phase controller, Demo inbox; removed when the flag is off (DEC-09, 12) |

## Reading order

**Which source wins:** election rules → `../domain-rules.md` (never changed to match code; conflicts are in `10-open-questions.md`). Look and behaviour → the running prototype and `../ux/UX-RULES.md`. Then these documents. `../reference-screens/` are historical pictures of the old design.

| # | Read | What it gives you |
|---|---|---|
| 1 | This file, then `../STATUS.md` | Scope, how to run, test results, what is missing |
| 2 | `10-open-questions.md` | Owner decisions still pending and known gaps. Check before building the affected parts |
| 3 | `../domain-rules.md` | Roles, phases, statuses, election rules |
| 4 | `../ux/UX-RULES.md`, then `../Guidelines.md`, `../design-system.md` | Page order, components, tokens, accessibility |
| 5 | `../screens-and-routes.md` | Every screen, route, access level, navigation |
| 6 | `01-architecture.md`, `02-data-model.md`, `03-roles-permissions.md`, `04-state-machines.md` | System design |
| 7 | `05-business-rules.md` | BR-xx list: rule, source, enforced in FE / BE |
| 8 | `06-api-contract.md`, `../mock-api.md` | Endpoints, permissions, errors; how the mock behaves, Demo scenarios |
| 9 | `07-messages-and-notifications.md`, `08-security-privacy-a11y.md` | Messages, security, privacy, accessibility, test plan |
| 10 | `screens/*.md` (index in `screens/README.md`) | One spec per screen; build from these module by module |
| 11 | `../ux/HEURISTIC-EVALUATION.md` and `../ux/eval-*.md` | Why each screen changed: problem, fix, reason. `eval-guide.md` has a user-test script |
| 12 | `09-traceability.md` | Module FR range → decisions → screens → rules → tests |

## Test tools (`../../tools/`)

Python with Playwright, using the installed Microsoft Edge; the dev server must be running. Run one at a time.

| Tool | What it does |
|---|---|
| `tools/audit.py <out dir>` | Every screen at 390 / 768 / 1440 px (and dark): contrast, target size, sideways scroll, heading count, unnamed controls, console errors |
| `tools/moments.py <out dir>` | Key screens at every Demo moment |
| `tools/journeys/` | Scripted user journeys (voting, student, staff, tally, gaps). Some scripts write screenshots to a folder path set inside the script |
| `tools/shot.py` | Screenshots of chosen routes as a chosen person and moment |

The scripts are useful as a starting point for the real end-to-end tests. All usability findings are expert review; nothing has been tested with real users or a screen reader.

## Suggested build order (real system)

1. Foundations: auth, roles/permissions, layouts, design tokens (port `theme.css`), audit log, demo mode.
2. Info + Registry (import, registration, desk mode). Needed before anything else can be tested.
3. Candidacy (wizard, screening, hardcopy).
4. Voting (readiness, ballot, submission, kiosk). **Highest integrity risk: test it most.**
5. Tally (checks, certify, publish, results).
6. Records + Admin.

Each step is "done" when its screens pass the acceptance criteria in `screens/*.md` and its business rules have server-side tests.

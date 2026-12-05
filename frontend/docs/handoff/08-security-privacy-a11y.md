# 08 · Security, privacy and accessibility

## Security controls (what to build)

| Area | Requirement | Source |
|---|---|---|
| Transport and headers | HTTPS only, HSTS, CSP without inline scripts, `frame-ancestors 'none'`, Referrer-Policy strict-origin, no third-party scripts on student/kiosk pages | plan §15 |
| CSRF / sessions | Laravel CSRF via Inertia; HttpOnly, Secure, SameSite=Lax cookies; regenerate session on sign-in | — |
| Student auth | Student ID + emailed 6-digit code (AUD-13 limits); only to the **approved** email; signed out automatically after voting; idle ballot 15 min | DEC-06, 65 |
| Staff auth | Password ≥12 (hashed, breach-list check optional) + emailed code or one of 10 printed backup codes; lock 15 min after 5 failures; idle 30 min; new-device alert; Sign out all devices; trusted device for voting day | DEC-59, 60 |
| 🔒 re-confirm | Fresh emailed code (5 min, single use) before certify, publish, control voting (including reopening after recovery), live tally, role changes, grant decisions, exports, settings shortcut | DEC-60 |
| Authorization | Policies on every endpoint; scope in queries; deny by default; Inertia permissions for UI only | DEC-04 |
| Two-person | Generic pending-action table; approver ≠ requester; both logged; the screen names who can approve, or says nobody can | DEC-14, 19, 50 |
| Rate limits | Per student ID, device, IP/network, email: code requests 5/hour, activation 5/hour per source, login attempts; bot check (e.g. Turnstile) only when suspicious; spike alert | DEC-62 |
| QR tokens | Signed, 10-min expiry, bound to the pending request; desk short code as fallback | DEC-23 |
| Ballot integrity | Idempotency key; unique (student, election) participation; ballot row without identity or time; same transaction; count only after close; reconciliation checks; no override | DEC-29, 30, 50 |
| Live tally sealing | Label mapping stored separately, readable only by the publish job; no API returns it | DEC-57 |
| Files | Private disk; MIME sniffing + extension + size (5 MB); image re-encoding; signed URLs; never on public pages | DEC-34, 39 |
| Audit | Append-only table, hash chain, verify job; exports need permission | DEC-55 |
| Backups | 15 min on voting day, daily otherwise; encrypted; restore drill; Recovery mode after restore | DEC-61 |
| Demo mode | `DEMO_MODE` flag gates banner, phase controller, Demo inbox; the build without the flag contains none of them | DEC-09, 12 |
| Secrets | `.env` only; never commit; rotate Resend keys after the demo | — |

## Privacy (RA 10173)

| Duty | Implementation |
|---|---|
| Notice where data is collected | 3-line notice + link on STU-01, CAN-01/04, STU-12, PUB-20, CAN-10 (what, why, when deleted) |
| Minimal collection | Email only (any address); COR viewed in person, not uploaded; no ID photos; candidate contact optional |
| Access limits | No public voter list; scoped staff searches, logged; masked emails and IDs in lists; officer screen masked |
| Data subject requests | PUB-20 form → reference → handled by DPO |
| Retention | Plan Q6.8 table; deletion with two approvals after protest period and closed cases; archive with masked audit |
| Breach | REC-04 checklist with 72-hour NPC countdown and templates |
| Secrecy of the vote | No voter–ballot link; no year/program on ballots; college breakdowns hidden under 10 ballots; receipt shows no choices |

## Accessibility (WCAG 2.2 AA, DEC-67)

| Requirement | Detail | Where it matters most |
|---|---|---|
| Semantics | Real buttons/links/inputs, one h1 per page, ordered headings, landmarks | everywhere |
| Keyboard | Full use without a mouse; logical order; skip link; Enter approves in desk mode; Esc closes dialogs | REG-04, STU-06 |
| Focus | 3 px green ring, offset 2; focus moves to the new page h1; dialogs trap and restore focus; focus not hidden by the floating nav (2.4.11) | all |
| Names and labels | Visible labels; icon buttons have aria-label; status pills include text | all |
| Live regions | aria-live polite for: counter "2 of 3 chosen", "Checking your vote…", "Recorded", "Saved just now", desk approvals, toasts | STU-06/08, CAN, REG-04 |
| Errors | Inline under the field (long forms may add a summary with links); aria-describedby; aria-invalid | forms |
| Contrast | Text ≥ 4.5:1 (ink-3 on white = 5.0:1; on grey use #5E5E63); non-text UI ≥ 3:1 | all |
| Targets | ≥ 44×44 px below 768 px; 8 px spacing (2.5.8). The shared switch is drawn 50×30 with a larger hit area; desktop table sort headers are 32 px | phone, kiosk |
| Colour | Never the only signal: status = dot + word; winner = text + icon; party = colour + name | results, pills |
| Motion | prefers-reduced-motion removes animation (reveal values appear instantly); reduced transparency removes blur | PUB-13, nav |
| Text size | Larger text setting (×1.2; the prototype zooms the page, **the build must use rem sizes**), available without sign-in on the guide and help panels; layout works at 200% zoom and 320 px width (1.4.10) | all |
| Charts | Table alternative + one-sentence summary | PUB-11/12/13, TAL-01 |
| Timeouts | Warnings before ballot clear (13 of 15 min; kiosk 2 of 3 min) with an option to continue (2.2.1). The 10 s sign-out after voting cannot be paused (open question). No auto-playing content (2.2.2) | STU-06, POL-04 |
| Authentication | Codes can be pasted; no cognitive puzzle (3.3.8) | PUB-23, STU-01 |
| Kiosk | Always high-contrast light, text size A / A+ / A++ and Read aloud at the top, headphone screen reader, assisted voting | POL-03/04 |

## Test plan (minimum for the demo)

| Type | Tooling | Scope |
|---|---|---|
| Unit / component | Vitest | rules (eligibility, phases, two-person, safety rules), ballot selection logic |
| Server feature tests | Pest/PHPUnit | every BE rule in `05-business-rules.md` (at least one test each), especially BR-14–20, 50–59, 70–78, 90 |
| End-to-end | Playwright | Journeys J1–J6 (`05-validation/journey-scripts.md`), lost-response submission, kiosk reset |
| Accessibility | axe in CI + manual keyboard and screen-reader pass (NVDA / VoiceOver) | PUB-01, STU-01, STU-06–08, REG-04, TAL-03, POL-04 |
| Performance | Lighthouse budgets: ~200 KB JS (public/student), LCP < 3 s on slow 4G; ballot confirm < 5 s | DEC-69 |
| Usability | 25 participants (15 voters, 5 candidates/reps, 5 officers), SUS ≥ 68, ballot ≤ 5 min, task success, think-aloud | DEC-73 |
| Restore drill | Documented timing, Recovery mode reconciliation | DEC-61 |

# 09 · Traceability

The manuscript PDF isn't in the repository yet (AUD-32), so requirements trace at **module FR-range** level. When the manuscript is added, split each row into individual FR numbers.

| Module (FR range) | Decisions | Screens | Business rules | Journeys / tests |
|---|---|---|---|---|
| **Info** (FR-01–05) | DEC-08, 10, 11, 13, 16, 17, 18, 21, 66 | PUB-01–10, 14–20, 24 · INF-01–08 · STF-02 | BR-01–08 | J1 (Home), J7, J8 · E2E: phase matrix on PUB-01 |
| **Candidacy** (FR-06–12) | DEC-05, 33–40 | CAN-01–11 · CNS-01–06 · PUB-07–10 | BR-30–41 | J3, J4 · E2E: file → fix → approve ×2 → hardcopy → official |
| **Voter Registry** (FR-13–19) | DEC-06, 07, 20, 23, 24, 41–48 | STU-01–04 · PUB-23 · REG-01–08 | BR-10–25 | J1 (steps 2–3), J5 · E2E: register → desk approve → undo; duplicate attempt |
| **Voting** (FR-20–30) | DEC-14, 17, 25–32, 58, 65, 68 | STU-05–09 · PUB-22 · VOT-01–04 · POL-01–05 | BR-50–67 | J1 (steps 5–6), J2, J6 (steps 1–3) · E2E: two-ballot event; lost response; kiosk reset; grace period |
| **Tally** (FR-31–37) | DEC-21, 22, 49–52, 57 | TAL-01–08 · PUB-11–13 · PUB-21 | BR-70–79 | J6 (steps 3–5), J8 · E2E: mismatch blocks certify; 2-person certify; scheduled publish; tie |
| **Records** (FR-38–43) | DEC-53–56, 63, 64, 72 | REC-01–06 · STU-12–13 | BR-80–85 | J7 · E2E: complaint within window; due-process threshold; deletion two-person |
| **Admin / cross-cutting** | DEC-04, 09, 12, 19, 59–62, 67, 69–71 | STF-01, 03–05 · ADM-01–06 · DEMO-01–02 | BR-86–91 | J7 · tests: 7 safety rules; staff lockout; re-confirm |

## Decisions → where they show

| DEC | Short name | Screens | BR |
|---|---|---|---|
| 06/07/20/23/24 | Two-step registration, QR desk, duplicates, never bulk | STU-01/02, REG-04/05, ADM-06 | 13–20, 25 |
| 10/11/14 | Phases, auto-advance, readiness + lock | PUB-01, STF-02, VOT-01, INF-02 | 01–04 |
| 13 | Paper-supported mode | PUB-05, STU-05, TAL-07 | 06 |
| 17 | Voting events | STU-05, INF-03 | 05, 51 |
| 22 | Secrecy limits on breakdowns | PUB-12, TAL-01 | 58, 78 |
| 25–28 | Blank, up to N, one per screen, surname order | STU-06/07, VOT-02 | 52–54 |
| 29–31 | Receipt, checking, grace | STU-08/09 | 55–60 |
| 32/68 | Kiosk, assisted voting | POL-02–04 | 63–66 |
| 33–40 | Candidacy design | CAN-*, CNS-* | 30–41 |
| 41–48 | Registry | REG-*, STU-03/04 | 10–24 |
| 49/57 | No named counts; live tally | TAL-01, PUB-11, VOT-03 | 70, 71 |
| 50–52 | Certify/publish, ties, versions | TAL-02–06, PUB-12 | 72–77 |
| 53–56 | Complaints, due process, audit, retention | STU-12/13, REC-* | 80–83 |
| 58–62 | Failures and security | OfflineScreen, PUB-21, STF-01, ADM-05 | 86–89 |
| 63/64 | Privacy, breach | PUB-20, REC-04 | 84, 85 |
| 65 | Student session rules | STU-06–09 | 61 |
| 67 | Accessibility | all (P11 sweep) | — (08 doc) |
| 71 | Practice ballot, help | PUB-22, STF-05 | — |
| 19 | Custom-role safety rules | ADM-02/03 | 90 |
| 09/12 | Demo mode, Demo inbox | DEMO-01/02 | 91 |

## Audit items → where resolved

| AUD | Resolved in |
|---|---|
| 03, 34 | prototype rebuilt in this repository |
| 04 | screens-and-routes §7, design-system §6 |
| 05 | domain-rules §8, PUB-11 |
| 06, 10, 21 | domain-rules §1, 03-roles-permissions |
| 07, 11 | domain-rules §7, POL-03/04 |
| 08, 09, 35–37 | seed generator, reference-screens README |
| 13–19, 22, 28, 29 | domain-rules §5–6, 05-business-rules |
| 12 | CNS-06 (Candidacy·Approve) |
| 20 | TAL-07 |
| 23, 25 | 07-messages-and-notifications |
| 24 | design-system §8 (DataTable) |
| 26 | screens-and-routes §8 |
| 27 | theme.css dark tokens |
| 30, 31 | seed (placeholders) |
| 32, 33 | open: needs the manuscript |

Unresolved rule and behaviour conflicts: `10-open-questions.md`.

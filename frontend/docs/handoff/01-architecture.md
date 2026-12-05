# 01 · Architecture

## System context

```mermaid
flowchart LR
  subgraph Users
    V[Public visitor]
    S[Student / voter<br/>+ Candidate / Party rep]
    ST[ELECOM staff<br/>College reps, heads]
    PO[Polling officer]
    K[Kiosk voter]
    W[Party watcher]
    A[System admin]
  end
  subgraph eHalalan[eHalalan PWA · one Laravel app]
    PUB[Public site]
    STU[Student portal]
    CON[Staff console]
    POL[Officer + Kiosk]
  end
  V --> PUB
  S --> PUB & STU
  ST --> CON
  W --> CON
  A --> CON
  PO --> POL
  K --> POL
  eHalalan -->|codes, notices| RS[Resend email<br/>verified domain]
  RS -->|delivery webhooks| eHalalan
  eHalalan --> DB[(Database)]
  eHalalan --> FS[(Private file storage)]
  eHalalan --> BK[(Backups · 15 min on voting day)]
  REG[Registrar CSV] -.upload by staff.-> CON
```

## Layers

```mermaid
flowchart TB
  subgraph Browser
    VUE[Vue 3 pages + layouts<br/>PublicLayout · StudentLayout · StaffLayout · OfficerLayout · KioskLayout]
    CMP[Components: shadcn-vue themed with theme.css tokens]
    CPS[Composables: useForm, usePermission, useBallot, useCountdown]
    SW[Service worker: app shell + public pages only]
  end
  subgraph Laravel
    RT[Routes: web.php Inertia pages · api.php JSON]
    MW[Middleware: auth, scope, rate limit, demo mode, reconfirm]
    POLC[Policies / Gates: permission + scope]
    CTL[Controllers per module: Info, Candidacy, Registry, Voting, Tally, Records, Admin]
    SVC[Services: Eligibility, Activation, BallotSubmission, Tally, Certification, LiveTally, Audit]
    JOB[Queued jobs: emails, count, live tally snapshot, reminders, retention]
    EV[Events → Audit log listener]
  end
  VUE --> CPS --> RT
  RT --> MW --> POLC --> CTL --> SVC --> DBL[(Eloquent models)]
  SVC --> JOB
  SVC --> EV
```

**Prototype mapping.** `src/mock/api/*.ts` ≈ controllers + services. `src/mock/rules.ts` ≈ policies + services' rule checks. `src/mock/store.ts` ≈ database. `src/demo/DemoBar.tsx` ≈ demo-mode middleware and admin tools.

## Module boundaries

| Module | Owns (tables) | Talks to |
|---|---|---|
| Info | elections, voting_events, positions, milestones, news_posts, pages, guides | everyone reads |
| Candidacy | parties, applications, application_documents, candidates, materials | Info (positions), Registry (activation at hardcopy), Records (cases) |
| Voter Registry | voters, imports, activation_requests, corrections | Info (eligibility), Voting (who may vote) |
| Voting | participations, ballots, ballot_selections, onsite_codes, window_events, readiness | Registry, Info, Tally |
| Tally | result_versions, position_results, certifications, turnout_snapshots, live_tally_snapshots, tie_resolutions | Voting (after close only) |
| Records | audit_entries, cases, case_steps, incidents, offenses, retention | all modules write audit |
| Admin | users, roles, role_grants, grant_requests, settings, backup_runs | all |

## Key flows

### Registration (2 steps, DEC-06/07/23/24)

```mermaid
sequenceDiagram
  actor Stu as Student
  participant App
  participant Mail as Resend
  actor Off as Desk officer
  Stu->>App: student ID (on voter list?)
  Stu->>App: email
  App->>Mail: 6-digit code
  Stu->>App: code
  App-->>Stu: QR (signed, 10-min token) + K7Q-4PX
  Note over App: activation_request = pending (7-day expiry)
  Off->>App: scan QR
  App-->>Off: card + warnings (other pending requests)
  Off->>App: Approve (after CMU ID check)
  App->>App: approve this request, cancel other pending ones, audit
  App->>Mail: "You're ready to vote online"
  Off->>App: Undo (≤10 s) optional
```

### Ballot submission (DEC-29/30)

```mermaid
sequenceDiagram
  actor V as Voter
  participant FE as Browser
  participant API
  participant DB
  V->>FE: Submit my ballot (confirm)
  FE->>FE: idempotency_key = uuid (memory only)
  FE->>API: POST /ballots {election_id, selections, key}
  API->>DB: BEGIN; check eligible, window/grace, not voted; key unique
  API->>DB: INSERT participation (voter, election, reference, channel)
  API->>DB: INSERT ballot (election, selections) — no voter, no timestamp
  API->>DB: COMMIT
  API-->>FE: 202 {submission_id}
  loop every 3 s up to 60 s
    FE->>API: GET /ballots/submissions/{id}
    API-->>FE: checking | recorded {reference, recorded_at} | not_recorded
  end
  Note over FE: lost response → retry POST with SAME key → server returns the same submission
```

### Close → results (DEC-50)

```mermaid
flowchart LR
  C[Voting closes<br/>+ grace] --> N[Count job]
  N --> K{Checks<br/>participation = ballots<br/>per college · valid · ties}
  K -- fail --> I[Incident opened<br/>certify blocked<br/>no override]
  K -- pass --> D[Draft canvass]
  D --> C1[Certify 1 of 2 🔒]
  C1 --> C2[Certify 2 of 2 🔒<br/>different person]
  C2 --> P[Publish now / schedule 🔒]
  P --> R[Public results + News post<br/>+ 24 h protest window]
  R --> V2[Correction → Version 2<br/>v1 Superseded]
```

## Deployment (demo)

One Laravel app (web + queue worker + scheduler) behind HTTPS, a managed database, private object storage, Resend with a verified domain. `DEMO_MODE=true` only on the demo environment. Backups every 15 minutes on voting day; one restore drill documented (DEC-61).

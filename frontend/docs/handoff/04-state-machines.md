# 04 · State machines

Each diagram lists the states, who or what moves between them, and the rule that guards the move. The words in the states are the exact UI status words (domain-rules §4).

## Election phase (DEC-10, 11)

```mermaid
stateDiagram-v2
  [*] --> Setup
  Setup --> Preparation: "Start preparation" (Info·Approve 🔒)
  Preparation --> Screening: auto at filing deadline
  Screening --> Campaign: auto at official-list date, once list published
  Campaign --> Voting: auto at opens_at IF readiness 7/7 (else blocked + alert)
  Voting --> Voting: pause / resume / extend (🔒, reason)
  Voting --> Counting: auto at closes_at + grace, or Close early (🔒, reason)
  Counting --> Results: Publish (🔒, after certification 2/2)
  Results --> Archived: auto when protest window closed AND no open cases
  Archived --> [*]
```

Recovery mode (after a restore) closes voting until two different people reopen it (VOT-03). Elections in one voting event share the Voting phase. Paper-supported mode skips the electronic ballot in Voting and adds the ZipGrade import in Counting.

## Registration / activation (DEC-23, 24)

```mermaid
stateDiagram-v2
  [*] --> NotStarted: on voter list
  NotStarted --> Waiting: step 1 done (email verified) → pending request + QR
  Waiting --> Waiting: another pending request (never blocks)
  Waiting --> Approved: desk Approve (in person, CMU ID) → other pending cancelled
  Approved --> Waiting: Undo within 10 s
  Waiting --> NeedsAttention: email bounced / duplicate flagged / reset requested
  NeedsAttention --> Waiting: fixed by student or desk
  Approved --> NeedsAttention: reset requested (impostor reported)
  Waiting --> NotStarted: all pending requests expired (7 days)
  NotStarted --> Approved: CMU email shortcut (setting, off by default)
  NotStarted --> Approved: hardcopy received (candidates)
```

UI words: Not started · Waiting (student: "Almost done…") · Approved (student: "Ready to vote") · Needs attention. Registration closes at 5:00 PM the day before voting; after that, Waiting students vote on-site.

## Application (DEC-33–40)

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Filed: Submit (filing window open, required docs present)
  Filed --> UnderReview: screener opens
  UnderReview --> NeedsFixing: deficiency notice (items, note, fix_by)
  NeedsFixing --> UnderReview: candidate re-uploads before fix_by
  NeedsFixing --> NotFixed: fix_by passed
  NotFixed --> UnderReview: deadline extended (logged)
  NotFixed --> Denied: decision
  UnderReview --> Approved: approvals == approvals_required
  UnderReview --> Denied: deny (reason)
  Approved --> Official: hardcopy received (also approves registration)
  Approved --> HardcopyNotReceived: hardcopy deadline passed
  HardcopyNotReceived --> Official: extended + received
  HardcopyNotReceived --> Denied: head denies
  Draft --> Withdrawn: withdraw
  Filed --> Withdrawn
  UnderReview --> Withdrawn
  Approved --> Withdrawn
  Official --> Withdrawn: before lock → removed from ballot; after lock → notice
  Official --> Disqualified: Records decision (due process)
```

## Party and slate (DEC-38)

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Pending: rep submits
  Pending --> Approved: ELECOM approves
  Pending --> Rejected: ELECOM rejects (reason)
  state Slate {
    [*] --> WaitingForParty: candidate picks party
    WaitingForParty --> Confirmed: rep confirms
    WaitingForParty --> Declined: rep declines (reason)
    Declined --> [*]: candidate may switch to Independent before filing closes
  }
```

## Ballot submission (DEC-29, 30, AUD-15)

```mermaid
stateDiagram-v2
  [*] --> Selecting: openBallot (marks opened for grace rule)
  Selecting --> Reviewing
  Reviewing --> Selecting: Change
  Reviewing --> Checking: Submit (confirm) → POST with idempotency key
  Checking --> Checking: poll every 3 s; network error → resend SAME key
  Checking --> Recorded: server says recorded (reference)
  Checking --> NotRecorded: server says not recorded
  NotRecorded --> Reviewing: selections kept, submit again
  Checking --> Unconfirmed: 60 s without an answer
  Unconfirmed --> Checking: "Check again"
  Selecting --> Cleared: idle 15 min (online) / 3 min (kiosk)
  Recorded --> [*]
```

Server-side states for a submission key: `received → recorded | rejected(reason)`. A repeated key returns the existing result, never a second ballot. Rejection reasons: not eligible, already voted (different key), window closed and not opened before close, election locked/paused for this channel.

## On-site code (AUD-14, DEC-32)

```mermaid
stateDiagram-v2
  [*] --> Active: officer issues (eligible, not voted)
  Active --> Used: kiosk start with matching student ID
  Active --> Cancelled: officer cancels (reason) / kiosk abandoned (3 min idle)
  Active --> Expired: 15 min
  Used --> [*]
```

## Case (DEC-53, 54)

```mermaid
stateDiagram-v2
  [*] --> Received
  Received --> NoticeSent: written notice (deadline)
  NoticeSent --> ExplanationReceived: respondent replies (or deadline passes)
  ExplanationReceived --> Hearing
  Hearing --> Decision: ELECOM records decision
  Decision --> Closed
  Received --> Closed: dismissed (reason)
```

## Result version (DEC-50, 52)

```mermaid
stateDiagram-v2
  [*] --> Draft: count job after close
  Draft --> ChecksFailed: any check fails → incident, no override
  ChecksFailed --> Draft: ELECOM decision recorded in Records, recount
  Draft --> Ready: all checks pass
  Ready --> Certified1: approver 1 (🔒)
  Certified1 --> Certified: approver 2, different person (🔒)
  Certified --> Scheduled: publish at time (🔒)
  Certified --> Published: publish now (🔒)
  Scheduled --> Published: time reached
  Scheduled --> Certified: schedule cancelled
  Published --> Superseded: Version 2 published (reason)
```

## Correction (DEC-43)

```mermaid
stateDiagram-v2
  [*] --> Submitted: student reports
  Submitted --> Reviewed: desk checks COR in person
  Reviewed --> Applied: before freeze
  Reviewed --> SecondApproval: after freeze
  SecondApproval --> Applied: ELECOM head approves
  Submitted --> Rejected: reason
  Reviewed --> Rejected: reason
  SecondApproval --> Rejected: reason
```

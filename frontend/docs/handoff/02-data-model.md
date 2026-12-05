# 02 · Data model

Field names match `src/data/types.ts`. Types are logical; pick concrete column types in migrations. All times are stored in UTC and shown in Asia/Manila (AUD-28).

## ERD

```mermaid
erDiagram
  COLLEGE ||--o{ VOTER : has
  VOTING_EVENT ||--o{ ELECTION : groups
  ELECTION ||--o{ POSITION : has
  ELECTION ||--o{ MILESTONE : has
  ELECTION ||--o{ APPLICATION : receives
  POSITION ||--o{ APPLICATION : "for"
  PERSON ||--o{ APPLICATION : files
  APPLICATION ||--o{ APPLICATION_DOCUMENT : has
  APPLICATION ||--o| CANDIDATE : becomes
  PARTY ||--o{ APPLICATION : "slate of"
  PARTY ||--o{ PARTY_REP : has
  PERSON ||--o| VOTER : "is (students)"
  VOTER ||--o{ ACTIVATION_REQUEST : makes
  VOTER ||--o{ CORRECTION : reports
  VOTER ||--o{ PARTICIPATION : "voted in"
  ELECTION ||--o{ PARTICIPATION : records
  ELECTION ||--o{ BALLOT : "anonymous"
  BALLOT ||--o{ BALLOT_SELECTION : has
  VOTER ||--o{ ONSITE_CODE : gets
  ELECTION ||--o{ WINDOW_EVENT : logs
  ELECTION ||--o{ RESULT_VERSION : has
  RESULT_VERSION ||--o{ POSITION_RESULT : has
  RESULT_VERSION ||--o{ CERTIFICATION : has
  ELECTION ||--o{ CASE : has
  CASE ||--o{ CASE_STEP : has
  PERSON ||--o{ AUDIT_ENTRY : acts
  PERSON }o--o{ ROLE : holds
  ROLE ||--o{ ROLE_GRANT : has
  ROLE ||--o{ GRANT_REQUEST : needs
```

Note: there is **no relation between BALLOT and VOTER or PARTICIPATION**. This is deliberate (secrecy, DEC-22, F07).

## Tables

| Table | Key fields | Notes |
|---|---|---|
| colleges | id, code, name, polling_place, desk_hours | 10 in demo (A–J placeholders, AUD-31) |
| voting_events | id, name, voting_date, opens_at, closes_at, grace_minutes, election_ids (order), prerequisite_first, skippable | DEC-17 |
| elections | id, event_id, name, short_name, kind, mode, phase, scope_college_id, eligibility (json), approvals_required, certify_approvals_required, tie_method, live_tally_enabled, live_tally_paused, ballot_locked, voter_list_frozen, hardcopy (json), yes_no_threshold (json) | phase is derived from milestones + manual actions; store current phase for speed |
| milestones | election_id, key, label, at | see types `Milestone.key` |
| positions | id, election_id, name, order, seats, college_id, kind (race/question), question_text | seats = "vote for up to N" |
| people / users | id, display_name, kind, email (encrypted), password_hash (staff), student_id, college_id, program, year_level | students' real email stored encrypted; lists show masked only |
| voters | student_id (PK), person_id, name, college_id, program, year_level, enrollment_status, in_latest_file, activation_status, attention_reason | one row per masterlist entry; never deleted by refresh (DEC-42) |
| imports | id, file_name, type (initial/refresh), uploaded_by, column_map, summary (json), committed_at | all-or-nothing (DEC-41) |
| activation_requests | id, student_id, email (encrypted), status, short_code, qr_secret, created_at, expires_at, delivery, approved_by, approved_at | many pending per ID allowed; one approved (DEC-23) |
| corrections | id, student_id, type, details, status, reviewed_by, second_approved_by, reason | COR viewed, not stored (DEC-43) |
| parties | id, name, acronym, color_key, status, platform, logo_path, decision_reason | |
| party_reps | party_id, person_id | max 2 (AUD-21) |
| applications | id, reference, person_id, election_id, position_id, party_id, slate_status, status, fix_by, denial_reason, filed_at, profile (json), contact (json, encrypted) | one active per person per event (AUD-18) |
| application_documents | application_id, requirement_id, status, file_path (private), note | private; never public |
| application_approvals | application_id, approver_id, at | unique (application, approver) |
| candidates | id, application_id, election_id, position_id, party_id, name, surname, bio, platform_points, status_notice | public projection; frozen at ballot lock |
| materials | id, candidate_id, type, url/path, caption, status, reason | |
| participations | id, student_id, election_id, channel, reference, recorded_at, assisted, idempotency_key | unique (student_id, election_id); unique idempotency_key |
| ballots | id (random), election_id | **No voter, no timestamp, no channel, no year/program** (DEC-22). Channel and time breakdowns come from `participations`, never from ballots. Use random ids so insert order can't be matched to participations. |
| ballot_selections | ballot_id, position_id, candidate_id or 'blank' / 'yes' / 'no' | |
| onsite_codes | code_hash, student_id, polling_place, issued_by, expires_at, status, assisted | single use, 15 min (AUD-14) |
| window_events | id, election/event, type, at, by, reason, scope | public timeline source |
| readiness_checks | event_id, key, done, detail, checked_at | DEC-14 |
| turnout_snapshots | at, voted, by_college, by_channel, by_hour, by_year | aggregates only |
| live_tally_snapshots | election_id, updated_at, positions (json with shuffled labels) | label→candidate mapping in a separate sealed table readable only by the publish job |
| result_versions | id, election_id, version, status, checks (json), publish_at, published_at, superseded_reason | DEC-52 |
| position_results | result_version_id, position_id, rows (json), blank_votes, margin, tie (json), by_college (json) | by_college hidden when < 10 ballots |
| certifications | result_version_id, by, at, watchers_present | unique (version, by) |
| tie_resolutions | position_result_id, method, on, winner_id, note, evidence_path | |
| cases, case_steps | reference, type, election_id, position_id, filed_by, respondent_id, step, step_due, outcome | DEC-53/54 |
| offenses | person_id / party_id, case_id, severity | threshold message at 3 minor |
| incidents (breach) | id, opened_at, summary, steps (json) | DEC-64 |
| audit_entries | id, at, actor_id, module, action, subject_type, subject_id, sentence, prev_hash, hash | append-only, hash chain (DEC-55) |
| roles, role_grants, role_holders | role: name, base, locked, scope, sensitive[], expires_at | 7 safety rules in a RoleService (DEC-19) |
| grant_requests | role_id, person_id, permission, requested_by, status, decided_by | |
| pending_actions | type (certify/publish/unlock/live_tally/reopen/delete/correction), subject, requested_by, approved_by | generic two-person table |
| settings | cmu_email_shortcut, any_desk_can_approve, … | |
| news_posts, pages, documents, guides | | versioned guide (DEC-33 C) |

## Secrecy and privacy constraints (must hold in the real database)

1. `ballots` has no foreign key or column that links to a person, participation, device, IP or time. Logs must not record ballot ids next to user ids.
2. Participation and ballot are written in **one transaction**, but nothing stored can join them later.
3. Counts by college are allowed (polling place level); by year or program **never** (not stored on ballots).
4. Personal data is encrypted at rest where practical (emails, contact details); lists show masked values.
5. Private documents live in private storage and are served with short-lived signed URLs to scoped staff only.
6. Retention (DEC-56): voter list, emails, contact details, private documents and login codes are deleted after the protest period and once cases are closed; anonymous ballots are deleted once cases and recounts are closed; results, reports, public profiles and news are kept.

## Seed vs dev seeder

The prototype seed is a **presentation dataset** (15,000-voter totals, ~60 detailed people, AUD-09). The Laravel dev seeder should create ~300 voters with the same people, parties, positions and candidate names so the demo script still works.

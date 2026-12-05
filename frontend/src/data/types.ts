// eHalalan prototype — entity types.
// Field names are snake_case and match the planned Laravel tables (04-handoff/02-data-model.md).
// Do not rename fields. Add new optional fields only when a screen spec needs them.

export type ID = string;
export type ISODateTime = string; // always Asia/Manila offset, e.g. "2027-04-29T08:00:00+08:00"

// ───────────── Organisation ─────────────
export interface College {
  id: ID;            // "col-c"
  code: string;      // "C"
  name: string;      // "College C" (placeholder, AUD-31)
  voters_total: number;
  polling_place: string;
  desk_hours: string;
}

// ───────────── Elections ─────────────
export type Phase =
  | 'setup' | 'preparation' | 'screening' | 'campaign'
  | 'voting' | 'counting' | 'results' | 'archived';

export const PHASES: Phase[] = ['setup', 'preparation', 'screening', 'campaign', 'voting', 'counting', 'results', 'archived'];
export const PHASE_LABEL: Record<Phase, string> = {
  setup: 'Setup', preparation: 'Preparation', screening: 'Screening', campaign: 'Campaign',
  voting: 'Voting', counting: 'Counting and certification', results: 'Results and protest period', archived: 'Archived',
};

export type ElectionMode = 'electronic' | 'paper';
export type ElectionKind = 'candidate' | 'question'; // question = Yes/No referendum or plebiscite
export type TieMethod = 'elecom_decides' | 'draw_lots' | 'run_off';

export interface VotingEvent {
  id: ID;
  name: string;               // "General Elections 2027"
  voting_date: string;        // "2027-04-29"
  opens_at: ISODateTime;
  closes_at: ISODateTime;
  grace_minutes: number;      // 10 (DEC-31)
  election_ids: ID[];         // ballot order
  prerequisite_first: boolean;// SSC first
  skippable: boolean;
}

export interface Milestone {
  key: 'filing_opens' | 'filing_closes' | 'official_list' | 'voter_list_freeze' | 'ballot_lock'
     | 'miting_de_avance' | 'registration_closes' | 'voting' | 'results_publish' | 'protest_closes' | 'proclamation';
  label: string;
  at: ISODateTime;
}

export interface EligibilityRule {
  level: 'undergraduate' | 'graduate' | 'both';
  enrollment_statuses: string[];   // ["enrolled"]
  college_id: ID | 'all';
  year_levels?: number[];
}

export interface Election {
  id: ID;                 // "el-ssc-2027"
  event_id: ID | null;
  name: string;           // "SSC General Election 2027"
  short_name: string;     // "SSC"
  kind: ElectionKind;
  mode: ElectionMode;
  phase: Phase;
  scope_college_id: ID | null;   // null = university-wide
  eligibility: EligibilityRule;
  approvals_required: number;    // candidacy (DEC-36)
  certify_approvals_required: number; // default 2
  tie_method: TieMethod;
  live_tally_enabled: boolean;   // DEC-57, default false
  live_tally_paused: boolean;
  ballot_locked: boolean;
  voter_list_frozen: boolean;
  milestones: Milestone[];
  hardcopy: { deadline: ISODateTime; venue: string; hours: string };
  yes_no_threshold?: { min_turnout_pct: number; min_yes_pct: number }; // AUD-19
  archived_year?: number;
}

export interface Position {
  id: ID;
  election_id: ID;
  name: string;                // "President"
  order: number;
  seats: number;               // "vote for up to N"
  college_id: ID | null;       // College Councilor rows are per college
  kind: 'race' | 'question';   // question = Yes/No (DEC-18)
  question_text?: string;      // for kind = question
}

// ───────────── People ─────────────
export type StaffRoleKey =
  | 'polling_officer' | 'college_rep' | 'elecom_officer' | 'system_admin' | 'party_watcher' | 'custom';

export interface Person {
  id: ID;
  display_name: string;        // "Lea Santos"
  short_name: string;          // "Lea S."
  initials: string;
  kind: 'student' | 'staff';
  student_id?: string;         // "21-1-04834"
  email_masked?: string | null; // "l•••@gmail.com" (real email never shown in lists); null = never registered
  college_id?: ID;
  program?: string;
  year_level?: number;
  capabilities?: Array<'candidate' | 'party_rep'>;
  party_id?: ID;               // for party reps
  role_ids?: ID[];             // staff roles
  title?: string;              // "SSC ELECOM head"
}

export type ActivationStatus = 'not_started' | 'waiting' | 'approved' | 'needs_attention';
export type AttentionReason = 'email_bounced' | 'duplicate_attempt' | 'not_on_list' | 'reset_requested' | 'approved_elsewhere';

export interface Voter {               // a row of the voter list (masterlist)
  student_id: string;
  person_id: ID | null;                // detailed people only
  name: string;
  college_id: ID;
  program: string;
  year_level: number;
  enrollment_status: 'enrolled' | 'on_leave';
  in_latest_file: boolean;             // DEC-42
  activation_status: ActivationStatus;
  attention_reason?: AttentionReason;
}

export interface ActivationRequest {
  id: ID;
  student_id: string;
  email_masked: string;
  status: 'pending' | 'approved' | 'cancelled' | 'expired' | 'rejected';
  short_code: string;                  // "K7Q-4PX"
  created_at: ISODateTime;
  expires_at: ISODateTime;             // +7 days
  delivery: 'sent' | 'delivered' | 'bounced';
  approved_by?: ID;
  approved_at?: ISODateTime;
  other_pending_count: number;         // "Another email also tried to activate this ID"
}

export interface Correction {
  id: ID;
  student_id: string;
  type: 'wrong_college' | 'wrong_program_year' | 'not_on_list';
  details: string;
  status: 'submitted' | 'reviewed' | 'second_approval' | 'applied' | 'rejected';
  reason?: string;
  created_at: ISODateTime;
}

// ───────────── Candidacy ─────────────
export interface Party {
  id: ID;
  name: string;              // "Party Alpha"
  acronym: string;
  color_key: 'alpha' | 'beta' | 'gamma' | 'ind';
  status: 'draft' | 'pending' | 'approved' | 'rejected';
  rep_ids: ID[];             // up to 2 (AUD-21)
  watcher_ids: ID[];
  platform: string;
  decision_reason?: string;  // shown when rejected
}

export type ApplicationStatus =
  | 'draft' | 'filed' | 'under_review' | 'needs_fixing' | 'not_fixed'
  | 'approved' | 'hardcopy_not_received' | 'official' | 'denied' | 'withdrawn' | 'disqualified';

export type DocumentStatus = 'missing' | 'uploaded' | 'needs_fixing' | 'accepted';

export interface DocumentRequirement {
  id: ID;          // "doc-coc"
  name: string;    // "Certificate of Candidacy (COC) with 2x2 photo"
  explain: string; // one plain line
  required: boolean;
  file_types: string[]; // ["pdf","jpg","png"]
  max_mb: number;  // 5
  has_template: boolean;
}

export interface ApplicationDocument {
  requirement_id: ID;
  status: DocumentStatus;
  file_name?: string;
  note?: string;   // deficiency note
}

export interface Application {
  id: ID;
  reference: string;           // "COC-2027-0142"
  person_id: ID;
  election_id: ID;
  position_id: ID;
  party_id: ID | null;         // null = Independent
  slate_status: 'not_applicable' | 'waiting' | 'confirmed' | 'declined';
  status: ApplicationStatus;
  documents: ApplicationDocument[];
  approvals: Array<{ by: ID; at: ISODateTime }>;
  fix_by?: ISODateTime | null;
  denial_reason?: string | null;
  filed_at?: ISODateTime | null;
  draft_step?: number;         // wizard step to resume (1–5) while status = draft
  profile: { bio: string; platform: string; photo_ready: boolean };
  contact: { mobile?: string; preferred: 'email' | 'mobile' };
}

export interface Candidate {           // public, approved projection of an Application
  id: ID;
  application_id: ID | null;           // null for archived elections
  person_id: ID;
  election_id: ID;
  position_id: ID;
  party_id: ID | null;
  name: string;                        // "Andrea Bautista"
  surname: string;                     // for ballot order (DEC-28)
  initials: string;
  college_id: ID;
  year_level: number;
  bio: string;
  platform_points: string[];
  status_notice?: 'withdrawn' | 'disqualified';
  canvas_label?: string;               // label used on the reference images, e.g. "Candidate A"
}

// ───────────── Voting ─────────────
export interface Participation {        // who voted (never linked to a ballot)
  student_id: string;
  election_id: ID;
  channel: 'online' | 'onsite';
  reference: string;                    // "7KQ-4P2-XM"
  recorded_at: ISODateTime;
  assisted: boolean;
}

export type SubmissionState = 'checking' | 'recorded' | 'not_recorded';

export interface OnsiteCode {
  code: string;                         // "482 913"
  student_id: string;
  polling_place: string;
  issued_by: ID;
  expires_at: ISODateTime;              // +15 min (AUD-14)
  status: 'active' | 'used' | 'cancelled' | 'expired';
  assisted: boolean;
}

export interface ReadinessItem {
  key: 'ballot_locked' | 'positions_have_candidates' | 'voter_list_frozen' | 'officers_assigned'
     | 'two_certifiers' | 'test_ballot' | 'email_check';
  label: string;
  done: boolean;
  detail?: string;
}

export interface VotingWindowEvent {
  id: ID;
  type: 'opened' | 'paused' | 'resumed' | 'extended' | 'closed' | 'zero_report' | 'closing_report';
  at: ISODateTime;
  by?: ID;
  reason?: string;
  scope: 'all' | 'onsite' | ID;         // ID = college
}

// ───────────── Turnout and results ─────────────
export interface TurnoutSnapshot {
  at: ISODateTime;
  voted: number;
  eligible: number;
  ballots_in_box: number;
  by_college: Array<{ college_id: ID; voted: number; eligible: number }>;
  by_channel: { online: number; onsite: number };
  by_hour: Array<{ hour: string; voted: number }>;     // "08", "09"…
  by_year: Array<{ year_level: number; voted: number; eligible: number }>; // turnout only (DEC-22)
}

export interface LiveTallyRow { label: string; votes: number; pct: number } // "Candidate 1"
export type LiveTallyPosition =
  | { position_id: ID; name: string; total: number; rows: LiveTallyRow[]; blank: { votes: number; pct: number } }
  | { position_id: ID; name: string; uncontested: true };
export interface LiveTally {
  election_id: ID;
  updated_at: ISODateTime;
  positions: LiveTallyPosition[];
}

export interface ResultRow { candidate_id: ID | 'blank' | 'yes' | 'no'; votes: number; pct: number; winner: boolean }
export interface PositionResult {
  position_id: ID;
  rows: ResultRow[];
  blank_votes: number;
  margin?: number;                       // "ahead by 223 votes"; for up-to-N races: last winner − first non-winner
  uncontested?: boolean;
  tie?: { candidate_ids: ID[]; resolved?: { method: TieMethod; on: string; winner_id: ID; note: string } };
  threshold?: { turnout_pct: number; met: boolean; label: string };  // Yes/No questions (AUD-19)
  by_college?: Array<{                   // hidden if the college has < 10 ballots (DEC-22)
    college_id: ID; hidden: boolean; leader_id?: ID;
    votes: Array<{ candidate_id: ID; votes: number }>; blank_votes: number;
  }>;
}

export interface ResultVersion {
  id: ID;
  election_id: ID;
  version: number;
  status: 'draft' | 'checks_failed' | 'ready' | 'certified' | 'scheduled' | 'published' | 'superseded';
  checks: Array<{ key: string; label: string; passed: boolean; detail?: string }>;
  certifications: Array<{ by: ID; at: ISODateTime; watchers_present: ID[] }>;
  publish_at?: ISODateTime;
  published_at?: ISODateTime;
  superseded_reason?: string;
  positions: PositionResult[];
  turnout: { voted: number; eligible: number };
}

// ───────────── Info ─────────────
export interface NewsPost {
  id: ID;
  slug: string;
  title: string;
  category: 'announcement' | 'resolution' | 'meeting' | 'results' | 'notice';
  election_id: ID | null;
  excerpt: string;
  body: string;
  pinned: boolean;
  status: 'draft' | 'published';
  published_at?: ISODateTime;
  author_id: ID;
}

export interface TimelineEntry { at: ISODateTime; text: string; kind: 'milestone' | 'pause' | 'report' | 'result' }

// ───────────── Records ─────────────
export type CaseStep = 'received' | 'notice_sent' | 'explanation_received' | 'hearing' | 'decision' | 'closed';
export interface Case {
  id: ID;
  reference: string;           // "CASE-2027-007"
  type: 'complaint' | 'recount' | 'incident';
  election_id: ID;
  position_id?: ID;
  filed_by: ID;
  respondent_id?: ID;
  step: CaseStep;
  step_due?: ISODateTime;
  description: string;
  created_at: ISODateTime;
  outcome?: string;
}

export interface AuditEntry {
  id: ID;
  at: ISODateTime;
  actor_id: ID | 'system' | 'demo';
  module: 'info' | 'candidacy' | 'registry' | 'voting' | 'tally' | 'records' | 'admin' | 'auth' | 'demo';
  sentence: string;            // "Rina V. (College C desk) approved Juan Dela Cruz's registration"
  election_id?: ID;
}

export interface BreachIncident {
  id: ID;
  opened_at: ISODateTime;
  summary: string;
  steps: Array<{ key: 'contain' | 'assess' | 'notify_dpo' | 'npc_notice' | 'notify_students' | 'close'; done: boolean; at?: ISODateTime }>;
}

// ───────────── Admin ─────────────
export type Module = 'info' | 'candidacy' | 'registry' | 'voting' | 'tally' | 'records' | 'admin';
export type Level = 'view' | 'manage' | 'approve';

export interface Role {
  id: ID;
  name: string;
  description: string;
  base: StaffRoleKey;
  locked: boolean;                         // base roles cannot be deleted
  scope: { type: 'university' } | { type: 'college'; college_id: ID } | { type: 'election'; election_id: ID };
  grants: Partial<Record<Module, Level[]>>;
  sensitive: Array<'control_voting' | 'certify' | 'publish' | 'approve_activations' | 'manage_roles' | 'export_voters'>;
  expires_at: ISODateTime;                 // end of ELECOM term
  holder_ids: ID[];
}

export interface GrantRequest {
  id: ID;
  role_id: ID;
  person_id: ID;
  permission: Role['sensitive'][number];
  requested_by: ID;
  status: 'pending' | 'approved' | 'rejected';
  created_at: ISODateTime;
}

export interface Settings {
  cmu_email_shortcut: boolean;       // DEC-20, default false
  any_desk_can_approve: boolean;     // default false
  demo_mode: true;
}

// ───────────── Demo ─────────────
export interface DemoEmail { id: ID; at: ISODateTime; to: string; subject: string; code?: string; body: string }

// A "moment" the Demo bar can jump to. The store applies these overrides on top of the seed.
export interface PhaseSnapshot {
  id: ID;                      // "snap-vote"
  label: string;               // "Voting · 1:30 PM (College C on-site paused)"
  phase: Phase;                // applied to every election in the event
  clock: ISODateTime;          // the demo clock
  activation_overrides?: Record<string, ActivationStatus>;        // student_id → status
  application_overrides?: Record<ID, Partial<Application> | null>; // null = application doesn't exist yet
  party_overrides?: Record<ID, Partial<Party>>;
  readiness_done?: ReadinessItem['key'][];
  // 'turnout_voting' | 'turnout_final' | 'turnout_voting_scaled_0.25' | 'turnout_final_scaled_0.97'
  // (scaled = multiply every count by the factor and round)
  turnout?: string;
  results_status?: ResultVersion['status'];  // status of the 2027 result versions at this moment
  lea_voted?: boolean;         // whether Lea's two participations exist yet
}

export interface CollegeRegistration {
  college_id: ID; approved: number; waiting: number; not_started: number; needs_attention: number;
}

export interface SeedData {
  generated_note: string;
  colleges: College[];
  registration_by_college: CollegeRegistration[]; // university-wide totals during Campaign
  event: VotingEvent;
  elections: Election[];
  positions: Position[];
  parties: Party[];
  people: Person[];
  voters: Voter[];                 // detailed rows only; totals come from colleges
  activation_requests: ActivationRequest[];
  corrections: Correction[];
  document_requirements: DocumentRequirement[];
  applications: Application[];
  candidates: Candidate[];
  participations: Participation[];
  onsite_codes: OnsiteCode[];
  readiness: ReadinessItem[];
  window_events: VotingWindowEvent[];
  turnout_voting: TurnoutSnapshot; // during voting, 10:42 AM
  turnout_final: TurnoutSnapshot;  // after close
  live_tally: LiveTally[];
  results: ResultVersion[];
  news: NewsPost[];
  timeline: TimelineEntry[];
  cases: Case[];
  audit: AuditEntry[];
  breaches: BreachIncident[];
  roles: Role[];
  grant_requests: GrantRequest[];
  settings: Settings;
  demo_emails: DemoEmail[];
  phase_snapshots: PhaseSnapshot[];
  desk_today: { approved_today: number; approved: number; waiting: number; not_started: number; needs_attention: number; college_id: ID };
  officer_today: { checkins_today: number; kiosks: string[]; polling_place: string };
}

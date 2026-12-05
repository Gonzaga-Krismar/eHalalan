// The route table from docs/screens-and-routes.md. Screen files are found automatically:
// src/screens/<area>/<ID>-<Name>.tsx (default export). Missing files show a placeholder.
// Order matters: the first matching path wins.
import type { Level, Module } from '@/data/types';

export type LayoutKey = 'public' | 'student' | 'staff' | 'officer' | 'kiosk' | 'bare';
export type Tier = 'P1' | 'P2' | 'P3';
export type Access =
  | 'any'                       // anyone, signed in or not
  | 'student'                   // signed-in student
  | 'party_rep'                 // student with Party Rep capability
  | 'staff'                     // any signed-in staff (incl. party watchers)
  | 'officer'                   // polling place officer (or anyone with Voting·View in a college scope)
  | { module: Module; level: Level; orWatcher?: boolean; headOnly?: boolean; adminOnly?: boolean };

export type MeTab = 'status' | 'candidacy' | 'party' | 'notices' | 'account';

export interface RouteDef {
  id: string;            // screen ID, e.g. "PUB-01"
  name: string;
  path: string;
  layout: LayoutKey;
  tier: Tier;
  access: Access;
  /** voting flow: hide nav and Demo pill */
  focus?: boolean;
  meTab?: MeTab;
}

const P = (id: string, name: string, path: string, tier: Tier, access: Access = 'any', extra: Partial<RouteDef> = {}): RouteDef => ({ id, name, path, layout: 'public', tier, access, ...extra });
const S = (id: string, name: string, path: string, tier: Tier, extra: Partial<RouteDef> = {}): RouteDef => ({ id, name, path, layout: 'student', tier, access: 'student', ...extra });
const C = (id: string, name: string, path: string, tier: Tier, access: Access, extra: Partial<RouteDef> = {}): RouteDef => ({ id, name, path, layout: 'staff', tier, access, ...extra });
const A = (module: Module, level: Level, more: { orWatcher?: boolean; headOnly?: boolean; adminOnly?: boolean } = {}): Access => ({ module, level, ...more });

export const ROUTES: RouteDef[] = [
  // ───── 1. Public site ─────
  P('PUB-01', 'Home', '/', 'P1'),
  P('PUB-02', 'News list', '/news', 'P2'),
  P('PUB-03', 'News post', '/news/:slug', 'P2'),
  P('PUB-04', 'Schedule', '/schedule', 'P2'),
  P('PUB-05', 'Elections list', '/elections', 'P2'),
  P('PUB-06', 'Election detail', '/elections/:id', 'P2'),
  P('PUB-07', 'Candidates and parties', '/candidates', 'P1'),
  P('PUB-08', 'Candidate profile', '/candidates/:id', 'P2'),
  P('PUB-09', 'Party page', '/parties/:id', 'P2'),
  P('PUB-10', 'Compare candidates', '/compare', 'P2'),
  P('PUB-11', 'Live turnout and tally', '/live', 'P1'),
  P('PUB-13', 'Results reveal', '/results/reveal', 'P1'),
  P('PUB-12', 'Results (certified)', '/results', 'P1'),
  P('PUB-12', 'Results (certified)', '/results/:electionId', 'P1'),
  P('PUB-14', 'Elected officials roster', '/officials', 'P3'),
  P('PUB-15', 'About ELECOM', '/about', 'P3'),
  P('PUB-16', 'Voter guide and FAQ', '/guide', 'P2'),
  P('PUB-17', 'Rules and documents', '/documents', 'P3'),
  P('PUB-18', 'Polling places and help desks', '/polling-places', 'P3'),
  P('PUB-19', 'Help and report a problem', '/help', 'P3'),
  P('PUB-20', 'Privacy and DPO request', '/privacy', 'P3'),
  P('PUB-21', 'Status and election timeline', '/status', 'P2'),
  P('PUB-22', 'Practice ballot', '/practice', 'P1', 'any', { focus: true }),
  { id: 'PUB-23', name: 'Sign in', path: '/signin', layout: 'bare', tier: 'P1', access: 'any' },

  // ───── 2. Student portal ─────
  S('STU-01', 'Register step 1', '/register', 'P1', { access: 'any' }),
  S('STU-02', 'Register QR / Waiting for desk check', '/register/qr', 'P1'),
  S('STU-03', 'My status', '/me', 'P1', { meTab: 'status' }),
  S('STU-04', 'Report a problem with my info', '/me/correction', 'P2', { meTab: 'status' }),
  S('STU-05', 'Voting event start', '/vote', 'P1', { access: 'any' }),
  S('STU-09', 'All done', '/vote/done', 'P1', { focus: true }),
  S('STU-07', 'Review ballot', '/vote/:electionId/review', 'P1', { focus: true }),
  S('STU-08', 'Checking / Recorded', '/vote/:electionId/submitted', 'P1', { focus: true }),
  S('STU-06', 'Position screen', '/vote/:electionId/:positionIndex', 'P1', { focus: true }),
  S('STU-10', 'Notices', '/me/notices', 'P2', { meTab: 'notices' }),
  S('STU-11', 'Account and display options', '/me/account', 'P2', { meTab: 'account' }),
  S('STU-13', 'My cases', '/me/cases', 'P2', { meTab: 'status' }),
  S('STU-12', 'File a complaint or recount request', '/me/cases/new', 'P2', { meTab: 'status' }),

  // ───── 3. Candidacy and party ─────
  S('CAN-01', 'Before you start', '/me/candidacy/start', 'P1', { meTab: 'candidacy' }),
  S('CAN-02', 'Wizard 1 of 5 · Position and party', '/me/candidacy/file/position', 'P1'),
  S('CAN-03', 'Wizard 2 of 5 · Profile and photo', '/me/candidacy/file/profile', 'P1'),
  S('CAN-04', 'Wizard 3 of 5 · Documents', '/me/candidacy/file/documents', 'P1'),
  S('CAN-05', 'Wizard 4 of 5 · Contact details', '/me/candidacy/file/contact', 'P1'),
  S('CAN-05', 'Wizard 5 of 5 · Review and submit', '/me/candidacy/file/review', 'P1'),
  S('CAN-06', 'Candidacy tracker', '/me/candidacy', 'P1', { meTab: 'candidacy' }),
  S('CAN-07', 'Fix deficiencies', '/me/candidacy/fix', 'P1', { meTab: 'candidacy' }),
  S('CAN-08', 'Campaign materials', '/me/candidacy/materials', 'P2', { meTab: 'candidacy' }),
  S('CAN-09', 'Withdraw', '/me/candidacy/withdraw', 'P2', { meTab: 'candidacy' }),
  S('CAN-10', 'Party registration', '/me/party/register', 'P2', { access: 'party_rep', meTab: 'party' }),
  S('CAN-11', 'Party dashboard', '/me/party', 'P2', { access: 'party_rep', meTab: 'party' }),

  // ───── 4. Staff console ─────
  { id: 'STF-01', name: 'Staff sign-in', path: '/console/signin', layout: 'bare', tier: 'P1', access: 'any' },
  C('STF-02', 'Today', '/console', 'P1', 'staff'),
  C('STF-04', 'Notifications', '/console/notifications', 'P3', 'staff'),
  C('INF-01', 'Elections', '/console/info/elections', 'P2', A('info', 'view')),
  C('INF-08', 'New election from previous', '/console/info/elections/new', 'P3', A('info', 'manage')),
  C('INF-04', 'Filing guide builder', '/console/info/elections/:id/guide', 'P3', A('info', 'manage')),
  C('INF-02', 'Election setup editor', '/console/info/elections/:id', 'P2', A('info', 'manage')),
  C('INF-03', 'Voting event', '/console/info/events/:id', 'P2', A('info', 'manage')),
  C('INF-05', 'News list', '/console/info/news', 'P2', A('info', 'view')),
  C('INF-06', 'News editor', '/console/info/news/:id', 'P2', A('info', 'manage')),
  C('INF-07', 'Pages and documents', '/console/info/pages', 'P3', A('info', 'manage')),
  C('CNS-01', 'Candidacy dashboard', '/console/candidacy', 'P2', A('candidacy', 'view')),
  C('CNS-02', 'Screening queue', '/console/candidacy/queue', 'P1', A('candidacy', 'view')),
  C('CNS-03', 'Application review', '/console/candidacy/applications/:id', 'P1', A('candidacy', 'manage')),
  C('CNS-04', 'Hardcopy desk', '/console/candidacy/hardcopy', 'P2', A('candidacy', 'manage')),
  C('CNS-05', 'Parties', '/console/candidacy/parties', 'P2', A('candidacy', 'manage')),
  C('CNS-06', 'Campaign materials queue', '/console/candidacy/materials', 'P3', A('candidacy', 'approve')),
  C('REG-01', 'Voter list', '/console/registry', 'P2', A('registry', 'view')),
  C('REG-02', 'Import wizard', '/console/registry/import', 'P2', A('registry', 'manage')),
  C('REG-03', 'Refresh "what changed"', '/console/registry/refresh', 'P2', A('registry', 'manage')),
  C('REG-04', 'Desk mode', '/console/registry/desk', 'P1', A('registry', 'approve')),
  C('REG-05', 'Exceptions queue', '/console/registry/exceptions', 'P2', A('registry', 'manage')),
  C('REG-06', 'Progress and reminders', '/console/registry/progress', 'P2', A('registry', 'view')),
  C('REG-07', 'Corrections', '/console/registry/corrections', 'P2', A('registry', 'manage')),
  C('REG-08', 'Student help', '/console/registry/help/:studentId', 'P2', A('registry', 'manage')),
  C('VOT-01', 'Readiness checklist and ballot lock', '/console/voting/readiness', 'P1', A('voting', 'view')),
  C('VOT-02', 'Ballot preview', '/console/voting/preview/:electionId', 'P2', A('voting', 'view')),
  C('VOT-03', 'Voting control', '/console/voting/control', 'P1', A('voting', 'view')),
  C('VOT-04', 'Polling places and officers', '/console/voting/polling-places', 'P3', A('voting', 'manage')),
  C('TAL-01', 'Turnout monitor', '/console/tally/turnout', 'P1', A('tally', 'view', { orWatcher: true })),
  C('TAL-02', 'Count and checks', '/console/tally/checks', 'P1', A('tally', 'manage')),
  C('TAL-03', 'Certify', '/console/tally/certify/:electionId', 'P1', A('tally', 'approve', { orWatcher: true })),
  C('TAL-04', 'Publish', '/console/tally/publish/:electionId', 'P1', A('tally', 'approve')),
  C('TAL-05', 'Ties', '/console/tally/ties', 'P2', A('tally', 'manage')),
  C('TAL-06', 'Result versions', '/console/tally/versions/:electionId', 'P3', A('tally', 'view')),
  C('TAL-07', 'ZipGrade import', '/console/tally/zipgrade', 'P3', A('tally', 'manage')),
  C('TAL-08', 'Recount', '/console/tally/recount/:caseId', 'P3', A('tally', 'manage')),
  C('REC-01', 'Cases', '/console/records/cases', 'P2', A('records', 'view')),
  C('REC-02', 'Case detail', '/console/records/cases/:id', 'P2', A('records', 'manage')),
  C('REC-03', 'Audit log', '/console/records/audit', 'P2', A('records', 'view')),
  C('REC-04', 'Breach checklist', '/console/records/incidents/:id', 'P3', A('records', 'manage')),
  C('REC-05', 'Archive and retention', '/console/records/archive', 'P3', A('records', 'approve')),
  C('REC-06', 'Handover wizard', '/console/records/handover', 'P3', A('records', 'approve')),
  C('ADM-01', 'Users', '/console/admin/users', 'P2', A('admin', 'view')),
  C('ADM-02', 'Roles and role editor', '/console/admin/roles', 'P1', A('admin', 'approve')),
  C('ADM-02', 'Roles and role editor', '/console/admin/roles/:id', 'P1', A('admin', 'approve')),
  C('ADM-03', 'Sensitive grant approvals', '/console/admin/approvals', 'P2', A('records', 'approve', { headOnly: true })),
  C('ADM-04', 'Party watchers', '/console/admin/watchers', 'P3', A('admin', 'manage')),
  C('ADM-05', 'System health and backups', '/console/admin/system', 'P3', A('admin', 'approve', { adminOnly: true })),
  C('ADM-06', 'Settings', '/console/admin/settings', 'P3', A('admin', 'approve')),

  // ───── 5. Polling place ─────
  { id: 'POL-01', name: 'Officer sign-in and PIN unlock', path: '/polling/signin', layout: 'bare', tier: 'P1', access: 'any' },
  { id: 'POL-02', name: 'Check-in', path: '/polling', layout: 'officer', tier: 'P1', access: 'officer' },
  { id: 'POL-05', name: 'Incident report', path: '/polling/incident', layout: 'officer', tier: 'P2', access: 'officer' },
  { id: 'POL-03', name: 'Kiosk start', path: '/kiosk', layout: 'kiosk', tier: 'P1', access: 'any' },
  { id: 'POL-04', name: 'Kiosk ballot', path: '/kiosk/ballot', layout: 'kiosk', tier: 'P1', access: 'any' },

  // ───── Not found (last) ─────
  P('PUB-24', 'Not found', '*', 'P3'),
];

/** Overlay screens (not routes): rendered by the Staff layout. */
export const OVERLAYS = { search: 'STF-03', help: 'STF-05' } as const;

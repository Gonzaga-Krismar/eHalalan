// mock/api/console.ts: staff console core (sign-in, Today, search, notifications, tour) and the Info module.
import { handle, ApiError, db, mutateDb, requirePerm, requireStaff, currentUser, currentPermissions, audit, sendEmail, actorLabel, now, nowIso, getExt, setExt, scenario, nextId } from '../core';
import { setActor } from './shared';
import { getState } from '../store';
import { hasPerm, maskStudentId, phaseIndex } from '../rules';
import type { Election, VotingEvent, Position, NewsPost, ID, Person, DocumentRequirement } from '@/data/types';

// ───────────── Sign-in (STF-01) ─────────────
const BACKUP_CODES = ['7KQ4-P2XM', '9TR2-L5NW', 'B3HD-8VCJ'];
const LOCK_MS = 15 * 60_000;
interface SignInState { fails: number; locked_until: number; pending: { person_id: ID; code: string; expires: number } | null }
const siState = () => getExt<SignInState>('console.signin', { fails: 0, locked_until: 0, pending: null });

function personByEmail(email: string): Person | null {
  const e = email.trim().toLowerCase();
  if (!e.includes('@')) return null;
  const local = e.split('@')[0];
  return db().people.find((p) => p.kind === 'staff' || p.role_ids?.length ? (p.display_name.toLowerCase().split(' ')[0] === local || p.short_name.toLowerCase().replace(/[^a-z]/g, '') === local.replace(/[^a-z]/g, '') || local === p.display_name.toLowerCase().replace(' ', '.')) : false) ?? null;
}

/** Step 1: email + password (12+ chars). Sends a 6-digit code to the Demo inbox. */
export async function staffSignIn(input: { email: string; password: string }) {
  return handle(() => {
    const s = siState();
    if (s.locked_until > Date.now()) throw new ApiError(429, 'locked', 'Too many tries. Try again in 15 minutes.', undefined);
    const fields: Record<string, string> = {};
    if (!input.email.includes('@')) fields.email = 'Enter your work email.';
    if (input.password.length < 12) fields.password = 'Passwords have at least 12 characters.';
    const person = personByEmail(input.email);
    if (Object.keys(fields).length === 0 && !person) fields.email = "We don't know this email. Check it, or use a Demo chip.";
    if (Object.keys(fields).length) {
      const fails = s.fails + 1;
      const locked_until = fails >= 5 ? Date.now() + LOCK_MS : 0;
      setExt('console.signin', { ...s, fails, locked_until });
      audit('auth', `Failed staff sign-in for ${input.email || 'an unknown email'} (${fails} of 5)`);
      if (locked_until) throw new ApiError(429, 'locked', 'Too many tries. This sign-in is locked for 15 minutes.');
      throw new ApiError(422, 'invalid', "Email or password isn't right.", fields);
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setExt('console.signin', { fails: 0, locked_until: 0, pending: { person_id: person!.id, code, expires: Date.now() + 10 * 60_000 } });
    if (!scenario('email_down')) sendEmail(person!.display_name, 'Your eHalalan staff sign-in code', 'Use this code to finish signing in. It works for 10 minutes.', `${code.slice(0, 3)} ${code.slice(3)}`);
    return { step: 'code' as const, email_down: scenario('email_down'), person_name: person!.short_name };
  });
}

/** Step 2: the 6-digit code from the Demo inbox, or a single-use backup code. */
export async function verifyStaffCode(input: { code: string; backup?: boolean }) {
  return handle(() => {
    const s = siState();
    if (s.locked_until > Date.now()) throw new ApiError(429, 'locked', 'Too many tries. Try again in 15 minutes.');
    const p = s.pending;
    if (!p) throw new ApiError(409, 'no_pending', 'Start again with your email and password.');
    const raw = input.code.replace(/[\s-]/g, '').toUpperCase();
    let ok = false;
    if (input.backup) {
      const used = getExt<string[]>('console.backup_used', []);
      const hit = BACKUP_CODES.find((b) => b.replace('-', '') === raw && !used.includes(b));
      if (hit) { ok = true; setExt('console.backup_used', [...used, hit]); }
    } else ok = Date.now() <= p.expires && raw === p.code;
    if (!ok) {
      const fails = s.fails + 1;
      setExt('console.signin', { ...s, fails, locked_until: fails >= 5 ? Date.now() + LOCK_MS : 0 });
      throw new ApiError(422, 'code_wrong', input.backup ? "That backup code didn't work, or it was already used." : "That code doesn't match. Check the Demo inbox and try again.", { code: "That code doesn't match." });
    }
    setExt('console.signin', { fails: 0, locked_until: 0, pending: null });
    return finishSignIn(p.person_id, input.backup ? 'backup code' : 'code');
  });
}

/** Demo chip: sign in as a seeded person (skips password and code). */
export async function staffSignInAs(personId: ID) {
  return handle(() => finishSignIn(personId, 'Demo chip'), { fast: true });
}

function finishSignIn(personId: ID, how: string) {
  const person = db().people.find((x) => x.id === personId);
  if (!person) throw new ApiError(404, 'not_found', 'We could not find this person.');
  setActor(personId);
  audit('auth', `${actorLabel(person)} signed in (${how})`);
  if (!getExt<string[]>('console.tour_done', []).includes(roleKey(person))) setExt('console.tour_pending', true);
  return { person_id: personId };
}

export function getLockState(): { locked_until: number } { return { locked_until: siState().locked_until }; }
export function getBackupCodesLeft(): number { return BACKUP_CODES.length - getExt<string[]>('console.backup_used', []).length; }

// ───────────── Tour (STF-05) ─────────────
const roleKey = (p: Person | null) => p?.role_ids?.[0] ?? 'none';
export async function getTourState() {
  return handle(() => {
    const me = requireStaff();
    return { pending: getExt('console.tour_pending', false) && !getExt<string[]>('console.tour_done', []).includes(roleKey(me)), role: me.title ?? 'Staff' };
  }, { fast: true });
}
export async function completeTour() {
  return handle(() => {
    const me = requireStaff();
    setExt('console.tour_done', [...getExt<string[]>('console.tour_done', []), roleKey(me)]);
    setExt('console.tour_pending', false);
    return true;
  }, { fast: true });
}

// ───────────── Today (STF-02) ─────────────
// Today is a ranked work list. Items are what the person can act on (first one = "do this next");
// facts are read-only numbers, filtered by the same permissions and college scope.
export interface TodayItem { id: string; title: string; sub: string; action: string; to: string; tone: 'wait' | 'info' | 'problem' | 'ok' }
export interface TodayFact { id: string; label: string; value: string; note?: string; to?: string }
export interface TodayTurnout { voted: number; eligible: number; rows: Array<{ id: ID; name: string; voted: number; eligible: number; paused: boolean }> }
export interface TodayData {
  phase: string; election_id: ID; election_name: string;
  /** one sentence about where the election stands; may contain {LEFT} */
  summary: string; closes_at?: string;
  pauses: Array<{ scope: string; label: string; since: string }>;
  items: TodayItem[]; facts: TodayFact[];
  turnout: TodayTurnout | null;
  upcoming: Array<{ key: string; label: string; at: string }>;
  activity: Array<{ id: string; at: string; title: string }>;
  can: { voting_control: boolean; desk: boolean; read_only: boolean; audit: boolean };
  scope_college: string | null; recovery: boolean;
}

const hmAmPm = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });
const dayFmt = (iso: string) => new Date(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });
const dayTimeFmt = (iso: string) => `${new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' })}, ${hmAmPm(new Date(iso))}`;

export async function getTodayItems() {
  return handle((): TodayData => {
    const me = requireStaff();
    const perms = currentPermissions();
    const d = db();
    const ssc = d.elections.find((e) => e.id === 'el-ssc-2027')!;
    const phase = ssc.phase;
    const pi = phaseIndex(phase);
    const tm = now().getTime();
    const can = (m: Parameters<typeof hasPerm>[1], l: Parameters<typeof hasPerm>[2] = 'view') => hasPerm(perms, m, l);
    const watcherOnly = perms.is_watcher && !perms.grants.registry && !perms.grants.info;
    const college = perms.college_id;
    const reg = college ? d.registration_by_college.find((r) => r.college_id === college) : null;
    const sum = (k: 'approved' | 'waiting' | 'not_started' | 'needs_attention') => d.registration_by_college.reduce((s, r) => s + r[k], 0);
    const waiting = reg ? reg.waiting : sum('waiting');
    const attention = reg ? reg.needs_attention : sum('needs_attention');
    const collegeName = college ? d.colleges.find((c) => c.id === college)?.name ?? 'your college' : null;
    const readyDone = d.readiness.filter((r) => r.done).length;
    const inScope = (a: { position_id: ID; election_id: ID }) => !college || d.positions.find((p) => p.id === a.position_id)?.college_id === college || d.elections.find((e) => e.id === a.election_id)?.scope_college_id === college;
    const toScreen = d.applications.filter((a) => (a.status === 'filed' || a.status === 'under_review') && inScope(a)).length;

    // window state
    const evs = d.window_events.filter((e) => Date.parse(e.at) <= tm);
    const pauses = evs.filter((e) => e.type === 'paused' && !evs.some((r) => r.type === 'resumed' && r.scope === e.scope && Date.parse(r.at) > Date.parse(e.at)))
      .map((e) => ({ scope: e.scope, since: e.at, label: `${e.scope === 'all' ? 'Voting' : e.scope === 'onsite' ? 'On-site voting' : `${d.colleges.find((c) => c.id === e.scope)?.name ?? 'College'} on-site voting`} paused` }));
    const closed = evs.some((e) => e.type === 'closed' && e.scope === 'all');
    const closes = d.event.closes_at;
    const openCases = d.cases.filter((c) => c.step !== 'closed' && c.type !== 'incident' && Date.parse(c.created_at) <= tm);
    const spike = scenario('duplicate_attempt') && can('registry', 'view');

    // ── work items, each with a rank (lower = more urgent) ──
    const ranked: Array<TodayItem & { rank: number }> = [];
    const add = (rank: number, i: TodayItem) => ranked.push({ ...i, rank });
    const exceptionsTo = can('registry', 'manage') ? '/console/registry/exceptions' : '/console/registry/desk';
    if (!watcherOnly) {
      if (phase === 'voting' && can('voting', 'approve') && pauses.length) add(0, { id: 'resume', title: `${pauses[0].label} for {MIN}`, sub: 'Internet outage. Online voting continues. Resume, then extend by the downtime.', action: 'Resume voting', to: '/console/voting/control', tone: 'problem' });
      if (spike) add(1, { id: 'spike', title: 'College C: 14 duplicate attempts today', sub: 'Higher than usual. Check each ID in the exceptions queue.', action: 'Review', to: exceptionsTo, tone: 'problem' });
      else if (phase === 'voting' && can('registry', 'manage')) add(2, { id: 'dups', title: '14 duplicate registration attempts', sub: `${collegeName ?? 'College C'}. Higher than usual.`, action: 'Review', to: '/console/registry/exceptions', tone: 'problem' });
      if (phase === 'counting' && can('tally', 'manage')) add(3, { id: 'checks', title: 'Run the count checks', sub: 'Turnout, ballots and ties must match before certifying.', action: 'Open checks', to: '/console/tally/checks', tone: 'wait' });
      if (phase === 'results' && can('tally', 'approve')) add(4, { id: 'publish', title: 'Publish certified results', sub: 'The 24-hour protest window starts when results are public.', action: 'Open publish', to: '/console/tally/publish/el-ssc-2027', tone: 'wait' });
      if (pi < phaseIndex('voting') && pi >= phaseIndex('screening') && can('registry', 'view')) {
        const desk = can('registry', 'approve');
        add(college ? 6 : 12, { id: 'waiting', title: `${waiting.toLocaleString()} waiting at ${college ? 'your desk' : 'college desks'}`, sub: college ? `${collegeName}. Each student shows a QR code and a CMU ID.` : 'Across all colleges.', action: desk ? 'Open desk mode' : 'See progress', to: desk ? '/console/registry/desk' : '/console/registry/progress', tone: 'wait' });
        if (attention) add(college ? 7 : 13, { id: 'attn', title: `${attention} ${attention === 1 ? 'registration needs' : 'registrations need'} attention`, sub: 'Bounced emails and ID problems.', action: 'Review', to: exceptionsTo, tone: 'problem' });
      }
      if (phase === 'campaign' && can('voting', 'manage') && readyDone < d.readiness.length) {
        const next = d.readiness.find((r) => !r.done);
        add(8, { id: 'ready', title: `Voting readiness: ${readyDone} of ${d.readiness.length} done`, sub: next ? `Voting cannot open until all checks pass. Next: ${next.label}.` : '', action: 'Open checklist', to: '/console/voting/readiness', tone: 'wait' });
      }
      if (pi >= phaseIndex('campaign') && phase !== 'archived' && can('records') && openCases.length) add(9, { id: 'cases', title: `${openCases.length} ${openCases.length === 1 ? 'complaint' : 'complaints'} received`, sub: 'Filed on time. Each needs a case officer.', action: can('records', 'manage') ? 'Assign' : 'View', to: '/console/records/cases', tone: 'info' });
      if (pi >= phaseIndex('screening') && pi < phaseIndex('voting') && can('candidacy', 'view')) {
        if (toScreen) add(10, { id: 'screen', title: `${toScreen} ${toScreen === 1 ? 'application' : 'applications'} to screen`, sub: 'Oldest first. Filed and under review.', action: 'Open queue', to: '/console/candidacy/queue', tone: 'info' });
        const hc = d.applications.filter((a) => a.status === 'approved').length;
        if (hc && can('candidacy', 'manage') && !college) add(11, { id: 'hardcopy', title: `${hc} waiting for hardcopy`, sub: `Signed copies are due ${dayTimeFmt(ssc.hardcopy.deadline)}.`, action: 'Open hardcopy desk', to: '/console/candidacy/hardcopy', tone: 'wait' });
      }
      if (pi < phaseIndex('campaign') && can('info', 'manage')) add(14, { id: 'setup', title: 'Finish election setup', sub: 'Check dates, positions and who can vote.', action: 'Open setup', to: '/console/info/elections/el-ssc-2027', tone: 'info' });
      if (can('records', 'approve') && perms.sensitive.length) {
        const g = d.grant_requests.filter((x) => x.status === 'pending' && x.requested_by !== me.id);
        if (g.length) add(15, { id: 'grants', title: `${g.length} permission ${g.length === 1 ? 'request' : 'requests'} waiting`, sub: 'A second ELECOM head must approve.', action: 'Review', to: '/console/admin/approvals', tone: 'wait' });
      }
      if (phase === 'archived' && can('records', 'approve')) add(16, { id: 'handover', title: 'Hand over to the next ELECOM', sub: 'Roles expire, retention starts, records are exported.', action: 'Start handover', to: '/console/records/handover', tone: 'wait' });
      if (phase === 'archived' && can('info', 'manage')) add(17, { id: 'newel', title: 'Start the next election', sub: 'Copy the positions from this one.', action: 'New election', to: '/console/info/elections/new', tone: 'info' });
      if (perms.grants.admin && !perms.grants.registry) {
        const mine = d.grant_requests.filter((x) => x.status === 'pending' && x.requested_by === me.id);
        if (mine.length) add(18, { id: 'myreq', title: `${mine.length} role change waiting for approval`, sub: 'An ELECOM head must approve it.', action: 'View roles', to: '/console/admin/roles', tone: 'wait' });
        add(31, { id: 'sys', title: 'System checks look healthy', sub: 'Last backup 2:00 AM. A restore drill is due.', action: 'Open system', to: '/console/admin/system', tone: 'ok' });
      }
    }
    if ((phase === 'voting' || phase === 'counting' || phase === 'results') && (can('tally', 'approve') || perms.is_watcher)) {
      const mine = phase === 'counting' && can('tally', 'approve');
      add(mine ? 5 : 30, { id: 'certify', title: mine ? 'Certify the result' : 'Certification is set up', sub: `${ssc.certify_approvals_required} approvers. Watchers are invited for 7:00 PM.`, action: mine ? 'Open certify' : 'View', to: '/console/tally/certify/el-ssc-2027', tone: mine ? 'wait' : 'ok' });
    }
    const items: TodayItem[] = ranked.sort((a, b) => a.rank - b.rank).map(({ rank: _rank, ...i }) => i);

    // ── one sentence about the phase ──
    const next = ssc.milestones.filter((m) => Date.parse(m.at) > tm).sort((a, b) => a.at.localeCompare(b.at));
    const votingDay = ssc.milestones.find((m) => m.key === 'voting')?.at;
    let summary: string;
    if (phase === 'voting') summary = closed ? 'Voting has closed.' : `Voting is open. {LEFT} left, closes ${hmAmPm(new Date(closes))}.`;
    else if (phase === 'counting') summary = 'Voting is closed. Checks come first, then two approvers certify.';
    else if (phase === 'results') summary = `Results period. The protest window closes ${dayTimeFmt(ssc.milestones.find((m) => m.key === 'protest_closes')!.at)}.`;
    else if (phase === 'archived') summary = 'This election is archived and read-only.';
    else if (phase === 'campaign') summary = `Campaign period.${votingDay ? ` Voting day is ${dayFmt(votingDay)}.` : ''}`;
    else summary = `${phase === 'screening' ? 'Screening is under way.' : phase === 'preparation' ? 'Preparation period.' : 'Setup period.'}${next[0] ? ` Next date: ${next[0].label}, ${dayFmt(next[0].at)}.` : ''}`;

    // ── turnout (never vote counts) ──
    let turnout: TodayTurnout | null = null;
    const tw = currentTurnout();
    if (pi >= phaseIndex('voting') && tw && (can('tally', 'view') || perms.is_watcher)) {
      const paused = new Set<string>(pauses.map((p) => p.scope));
      const rows = tw.by_college.filter((c) => !college || c.college_id === college).map((c) => ({ id: c.college_id, name: d.colleges.find((x) => x.id === c.college_id)?.name ?? 'College', voted: c.voted, eligible: c.eligible, paused: paused.has(c.college_id) }));
      turnout = { voted: college ? rows.reduce((s, r) => s + r.voted, 0) : tw.voted, eligible: college ? rows.reduce((s, r) => s + r.eligible, 0) : tw.eligible, rows };
    }

    // ── facts: read-only numbers the person is allowed to see, not already in the work list ──
    const facts: TodayFact[] = [];
    const listed = new Set(items.map((i) => i.id));
    if (!watcherOnly) {
      if (pi < phaseIndex('voting')) {
        if (can('voting', 'view') && pi >= phaseIndex('campaign') && !listed.has('ready')) facts.push({ id: 'ready', label: 'Voting readiness', value: `${readyDone} of ${d.readiness.length}`, note: 'checks done', to: '/console/voting/readiness' });
        if (can('registry', 'view') && pi >= phaseIndex('preparation')) {
          facts.push({ id: 'approved', label: college ? `${collegeName} approved to vote online` : 'Approved to vote online', value: (reg ? reg.approved : sum('approved')).toLocaleString(), to: '/console/registry/progress' });
          if (college) facts.push({ id: 'today', label: 'Approved at your desk today', value: d.desk_today.approved_today.toLocaleString() });
        }
        if (can('candidacy', 'view') && pi >= phaseIndex('screening')) {
          if (!listed.has('screen')) facts.push({ id: 'screen', label: 'Applications to screen', value: String(toScreen), to: '/console/candidacy/queue' });
          facts.push({ id: 'official', label: 'Official candidates', value: String(d.applications.filter((a) => a.status === 'official' && inScope(a)).length), to: '/console/candidacy/queue?filter=official' });
        }
      } else if (phase === 'voting') {
        if (turnout) {
          facts.push({ id: 'ballots', label: 'Ballots in the box', value: (tw?.ballots_in_box ?? 0).toLocaleString(), note: 'Matches voters, checked every minute' });
          const live = ssc.live_tally_enabled && !ssc.live_tally_paused;
          facts.push({ id: 'live', label: 'Public live count', value: live ? 'On' : 'Off', note: live ? 'Public page updates every 15 minutes' : 'Public page shows turnout only' });
        }
        facts.push({ id: 'closes', label: 'Closes', value: hmAmPm(new Date(closes)), note: `${d.event.grace_minutes}-minute grace for people in line` });
      } else {
        if (can('tally', 'view')) {
          const res = d.results.filter((r) => r.election_id === 'el-ssc-2027').sort((a, b) => b.version - a.version)[0];
          facts.push({ id: 'result', label: 'SSC result', value: res ? ({ draft: 'Draft', checks_failed: 'Checks failed', ready: 'Ready', certified: 'Certified', scheduled: 'Scheduled', published: 'Published', superseded: 'Superseded' } as Record<string, string>)[res.status] : 'None', note: `${res?.certifications.length ?? 0} of ${ssc.certify_approvals_required} approvals` });
        }
        if (can('records', 'view')) facts.push({ id: 'cases', label: 'Open cases', value: String(openCases.length), note: 'Complaints and recounts', to: '/console/records/cases' });
      }
    }

    // ── recent activity: voting-day events are public; the audit log needs Records ──
    let activity: TodayData['activity'] = [];
    if (!watcherOnly) {
      if (phase === 'voting') {
        activity = evs.filter((e) => e.type !== 'closed' && e.type !== 'closing_report' && e.type !== 'opened').map((e) => {
          const where = d.colleges.find((c) => c.id === e.scope)?.name;
          const who = d.people.find((p) => p.id === e.by)?.short_name;
          const what = e.type === 'zero_report' || e.type === 'opened' ? 'Voting opened' : e.type === 'paused' ? `${where ?? 'Voting'} on-site voting paused` : e.type === 'resumed' ? `${where ?? 'Voting'} on-site voting resumed` : `${where ?? 'Voting'} voting time extended`;
          return { id: e.id, at: e.at, title: who ? `${what} by ${who}` : what };
        }).filter((e, i, all) => all.findIndex((x) => x.title === e.title) === i).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 4);
      } else if (can('records', 'view')) {
        activity = d.audit.filter((a) => Date.parse(a.at) <= tm).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 4).map((a) => ({ id: a.id, at: a.at, title: a.sentence }));
      }
    }

    return {
      phase, election_id: ssc.id, election_name: ssc.name, summary, closes_at: phase === 'voting' ? closes : undefined, pauses,
      items, facts, turnout,
      upcoming: watcherOnly || phase === 'archived' ? [] : next.slice(0, 3).map((m) => ({ key: m.key, label: m.label, at: m.at })),
      activity,
      can: { voting_control: can('voting', 'approve'), desk: can('registry', 'approve'), read_only: watcherOnly, audit: can('records', 'view') },
      scope_college: collegeName, recovery: scenario('recovery_mode'),
    };
  });
}
function currentTurnout() { return getState().turnout; }

// ───────────── Search (STF-03) ─────────────
export interface SearchGroups {
  pages: Array<{ id: string; title: string; to: string; sub?: string }>;
  students: Array<{ id: string; title: string; to: string; sub: string }>;
  candidates: Array<{ id: string; title: string; to: string; sub: string }>;
  applications: Array<{ id: string; title: string; to: string; sub: string }>;
  cases: Array<{ id: string; title: string; to: string; sub: string }>;
}
const PAGES = [
  { id: 'pg-today', title: 'Today', to: '/console', module: null }, { id: 'pg-queue', title: 'Screening queue', to: '/console/candidacy/queue', module: 'candidacy' },
  { id: 'pg-reg', title: 'Voter list', to: '/console/registry', module: 'registry' }, { id: 'pg-desk', title: 'Desk mode', to: '/console/registry/desk', module: 'registry' },
  { id: 'pg-ready', title: 'Readiness checklist', to: '/console/voting/readiness', module: 'voting' }, { id: 'pg-control', title: 'Voting control', to: '/console/voting/control', module: 'voting' },
  { id: 'pg-turnout', title: 'Turnout monitor', to: '/console/tally/turnout', module: 'tally' }, { id: 'pg-cases', title: 'Cases', to: '/console/records/cases', module: 'records' },
  { id: 'pg-audit', title: 'Audit log', to: '/console/records/audit', module: 'records' }, { id: 'pg-el', title: 'Elections', to: '/console/info/elections', module: 'info' },
  { id: 'pg-news', title: 'News', to: '/console/info/news', module: 'info' }, { id: 'pg-roles', title: 'Roles', to: '/console/admin/roles', module: 'admin' },
] as const;

export async function searchConsole(q: string) {
  return handle((): SearchGroups => {
    requireStaff();
    const perms = currentPermissions();
    const s = q.trim().toLowerCase();
    const out: SearchGroups = { pages: [], students: [], candidates: [], applications: [], cases: [] };
    if (!s) return out;
    const d = db();
    out.pages = PAGES.filter((p) => p.title.toLowerCase().includes(s) && (!p.module || hasPerm(perms, p.module, 'view'))).slice(0, 5).map((p) => ({ id: p.id, title: p.title, to: p.to }));
    if (hasPerm(perms, 'registry', 'view')) {
      const people = d.people.filter((p) => p.kind === 'student' && (!perms.college_id || p.college_id === perms.college_id) && (p.display_name.toLowerCase().includes(s) || (p.student_id ?? '').includes(s)));
      out.students = people.slice(0, 5).map((p) => ({ id: p.id, title: p.display_name, sub: `${maskStudentId(p.student_id ?? '')} · ${d.colleges.find((c) => c.id === p.college_id)?.name ?? ''}`, to: `/console/registry?q=${encodeURIComponent(p.display_name)}` }));
      if (out.students.length) audit('registry', `${actorLabel()} searched for a student ("${q.trim()}")`);
    }
    if (hasPerm(perms, 'candidacy', 'view')) {
      out.candidates = d.candidates.filter((c) => c.name.toLowerCase().includes(s) && (!perms.college_id || c.college_id === perms.college_id)).slice(0, 5)
        .map((c) => ({ id: c.id, title: c.name, sub: `${d.positions.find((p) => p.id === c.position_id)?.name ?? ''} · ${d.elections.find((e) => e.id === c.election_id)?.short_name ?? ''}`, to: c.application_id ? `/console/candidacy/applications/${c.application_id}` : '/console/candidacy' }));
      out.applications = d.applications.filter((a) => {
        const person = d.people.find((p) => p.id === a.person_id);
        if (perms.college_id && person?.college_id !== perms.college_id) return false;
        return a.reference.toLowerCase().includes(s) || (person?.display_name.toLowerCase().includes(s) ?? false);
      }).slice(0, 5).map((a) => ({ id: a.id, title: a.reference, sub: `${d.people.find((p) => p.id === a.person_id)?.display_name ?? ''} · ${d.positions.find((p) => p.id === a.position_id)?.name ?? ''}`, to: `/console/candidacy/applications/${a.id}` }));
    }
    if (hasPerm(perms, 'records', 'view') && !perms.college_id) {
      out.cases = d.cases.filter((c) => c.reference.toLowerCase().includes(s) || c.description.toLowerCase().includes(s)).slice(0, 5)
        .map((c) => ({ id: c.id, title: c.reference, sub: c.description.slice(0, 60), to: `/console/records/cases/${c.id}` }));
    }
    return out;
  }, { fast: true });
}

// ───────────── Notifications (STF-04) ─────────────
export interface ConsoleNotification { id: string; title: string; body: string; at: string; needs_action: boolean; read: boolean; to: string }
function buildNotifications(me: Person): ConsoleNotification[] {
  const d = db();
  const read = getExt<string[]>(`console.read.${me.id}`, []);
  const tm = now().getTime();
  const perms = currentPermissions();
  const list: ConsoleNotification[] = [];
  if (hasPerm(perms, 'records', 'approve') && perms.sensitive.length) for (const g of d.grant_requests.filter((x) => x.status === 'pending' && x.requested_by !== me.id)) list.push({ id: `n-${g.id}`, title: 'A permission request needs approval', body: `${d.people.find((p) => p.id === g.person_id)?.short_name} · ${g.permission.replace('_', ' ')}`, at: g.created_at, needs_action: true, to: '/console/admin/approvals', read: false });
  for (const c of d.cases.filter((x) => x.step !== 'closed' && Date.parse(x.created_at) <= tm && hasPerm(perms, 'records', 'view'))) list.push({ id: `n-${c.id}`, title: `${c.reference} ${c.step === 'received' ? 'was received' : 'is waiting'}`, body: c.description, at: c.created_at, needs_action: c.type !== 'incident', to: '/console/records/cases', read: false });
  if (hasPerm(perms, 'records', 'view')) for (const a of d.audit.filter((x) => Date.parse(x.at) <= tm && x.actor_id !== me.id).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5)) list.push({ id: `n-${a.id}`, title: a.sentence, body: '', at: a.at, needs_action: false, to: '/console/records/audit', read: false });
  return list.map((n) => ({ ...n, read: read.includes(n.id) })).sort((a, b) => b.at.localeCompare(a.at));
}
export async function listNotifications() {
  return handle((): ConsoleNotification[] => {
    const me = requireStaff();
    if (scenario('empty_lists')) return [];
    return buildNotifications(me);
  });
}
/** For the bell: how many unread notifications still need this person. */
export function getUnreadNotificationCount(): number {
  const me = currentUser();
  if (!me || scenario('empty_lists')) return 0;
  return buildNotifications(me).filter((n) => n.needs_action && !n.read).length;
}
export async function markNotificationRead(input: { id: string | 'all'; ids?: string[] }) {
  return handle(() => {
    const me = requireStaff();
    const key = `console.read.${me.id}`;
    const cur = getExt<string[]>(key, []);
    setExt(key, Array.from(new Set([...cur, ...(input.id === 'all' ? input.ids ?? [] : [input.id])])));
    return true;
  }, { fast: true });
}

// ───────────── Info: elections ─────────────
export interface ConsoleElectionRow extends Election { voters: number; positions_count: number }
export async function listConsoleElections() {
  return handle((): ConsoleElectionRow[] => {
    requirePerm('info', 'view');
    if (scenario('empty_lists')) return [];
    const d = db();
    return d.elections.map((e) => ({
      ...e,
      voters: e.scope_college_id ? d.colleges.find((c) => c.id === e.scope_college_id)?.voters_total ?? 0 : e.phase === 'setup' && !d.event.election_ids.includes(e.id) ? 0 : d.colleges.reduce((s, c) => s + c.voters_total, 0),
      positions_count: d.positions.filter((p) => p.election_id === e.id).length,
    }));
  });
}

export async function saveElection(input: { id: ID; patch?: Partial<Election>; positions?: Array<Pick<Position, 'id' | 'seats' | 'name'>>; reason?: string }) {
  return handle(() => {
    const me = requirePerm('info', 'manage');
    const d = db();
    const el = d.elections.find((e) => e.id === input.id);
    if (!el) throw new ApiError(404, 'not_found', 'We could not find this election.');
    const patch = input.patch ?? {};
    const tm = now().getTime();
    if (patch.milestones) {
      const changed = patch.milestones.filter((m) => { const old = el.milestones.find((o) => o.key === m.key); return old && old.at !== m.at && Date.parse(old.at) < tm; });
      if (changed.length && !input.reason?.trim()) throw new ApiError(422, 'reason_required', 'A date that has already passed needs a reason.', { reason: 'Tell us why this date is changing.' });
    }
    if (input.positions) {
      if (el.ballot_locked) throw new ApiError(409, 'locked', 'Locked for voting. Unlock needs two people.');
      if (input.positions.some((p) => !(p.seats >= 1))) throw new ApiError(422, 'invalid', 'Seats must be 1 or more.', { seats: 'Seats must be 1 or more.' });
    }
    if (patch.approvals_required !== undefined && patch.approvals_required < 1) throw new ApiError(422, 'invalid', 'At least 1 approval is needed.', { approvals_required: 'At least 1.' });
    mutateDb((x) => {
      x.elections = x.elections.map((e) => (e.id === el.id ? { ...e, ...patch } : e));
      if (input.positions) x.positions = x.positions.map((p) => { const n = input.positions!.find((q) => q.id === p.id); return n ? { ...p, seats: n.seats, name: n.name } : p; });
    });
    audit('info', `${actorLabel(me)} changed the setup of ${el.name}${input.reason ? ` · reason: ${input.reason}` : ''}`, el.id);
    return db().elections.find((e) => e.id === el.id)!;
  });
}

export async function getConsoleEvent(id: ID) {
  return handle(() => {
    requirePerm('info', 'view');
    const d = db();
    const ev = d.event.id === id ? d.event : null;
    if (!ev) throw new ApiError(404, 'not_found', 'We could not find this voting event.');
    return { event: ev, elections: ev.election_ids.map((i) => d.elections.find((e) => e.id === i)!).filter(Boolean) };
  });
}
export async function saveEvent(input: { id: ID; patch: Partial<VotingEvent> }) {
  return handle(() => {
    const me = requirePerm('info', 'manage');
    const d = db();
    if (d.event.id !== input.id) throw new ApiError(404, 'not_found', 'We could not find this voting event.');
    if (input.patch.election_ids && input.patch.prerequisite_first !== false && input.patch.election_ids[0] !== 'el-ssc-2027' && (input.patch.prerequisite_first ?? d.event.prerequisite_first)) throw new ApiError(422, 'invalid', 'With "SSC first" on, the SSC ballot has to stay first.');
    if (input.patch.grace_minutes !== undefined && input.patch.grace_minutes < 0) throw new ApiError(422, 'invalid', 'Grace minutes cannot be negative.');
    mutateDb((x) => { x.event = { ...x.event, ...input.patch }; });
    audit('info', `${actorLabel(me)} changed the voting event "${d.event.name}"`);
    return db().event;
  });
}

// ───────────── Info: filing guide ─────────────
const DEFAULT_GUIDE = 'File online in about 15 minutes once your documents are ready. You will need a 2x2 photo, your COR and a good moral certificate. Everything is checked by the ELECOM screening team.';
export async function getConsoleFilingGuide(electionId: ID) {
  return handle(() => {
    requirePerm('info', 'view');
    return {
      guide_text: getExt<string>(`console.guide.${electionId}`, DEFAULT_GUIDE),
      documents: db().document_requirements,
      versions: getExt<Array<{ at: string; by: string }>>(`console.guide_versions.${electionId}`, [{ at: '2027-03-30T10:00:00+08:00', by: 'Maria R.' }]),
    };
  });
}
export async function saveFilingGuide(input: { election_id: ID; guide_text: string; documents: DocumentRequirement[] }) {
  return handle(() => {
    const me = requirePerm('info', 'manage');
    if (!input.guide_text.trim()) throw new ApiError(422, 'invalid', 'Add some guide text first.', { guide_text: 'Add some guide text first.' });
    if (input.documents.some((x) => x.max_mb < 1 || x.max_mb > 5)) throw new ApiError(422, 'invalid', 'Max size is 1 to 5 MB.');
    setExt(`console.guide.${input.election_id}`, input.guide_text);
    setExt(`console.guide_versions.${input.election_id}`, [{ at: nowIso(), by: me.short_name }, ...getExt<Array<{ at: string; by: string }>>(`console.guide_versions.${input.election_id}`, [{ at: '2027-03-30T10:00:00+08:00', by: 'Maria R.' }])]);
    mutateDb((x) => { x.document_requirements = input.documents; });
    audit('info', `${actorLabel(me)} saved the filing guide`, input.election_id);
    return true;
  });
}

// ───────────── Info: news ─────────────
export async function listConsoleNews() {
  return handle((): NewsPost[] => {
    requirePerm('info', 'view');
    if (scenario('empty_lists')) return [];
    const tm = now().getTime();
    return db().news.filter((n) => !n.published_at || Date.parse(n.published_at) <= tm).sort((a, b) => (b.published_at ?? '9').localeCompare(a.published_at ?? '9'));
  });
}
export async function getConsoleNews(id: ID) {
  return handle((): NewsPost => {
    requirePerm('info', 'view');
    const n = db().news.find((x) => x.id === id);
    if (!n) throw new ApiError(404, 'not_found', 'We could not find this post.');
    return n;
  });
}
const slugify = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'post';
export async function saveNews(input: Partial<NewsPost> & { title: string }) {
  return handle(() => {
    const me = requirePerm('info', 'manage');
    const fields: Record<string, string> = {};
    if (!input.title.trim()) fields.title = 'Add a title.';
    if (!(input.body ?? '').trim()) fields.body = 'Write the post.';
    if (Object.keys(fields).length) throw new ApiError(422, 'invalid', 'Please fix the highlighted fields.', fields);
    const existing = input.id ? db().news.find((n) => n.id === input.id) : undefined;
    if (input.id && !existing) throw new ApiError(404, 'not_found', 'We could not find this post.');
    const post: NewsPost = {
      id: existing?.id ?? nextId('news'), slug: existing?.slug ?? slugify(input.title), title: input.title.trim(), category: input.category ?? existing?.category ?? 'announcement',
      election_id: input.election_id === undefined ? existing?.election_id ?? null : input.election_id, excerpt: (input.body ?? '').slice(0, 120), body: input.body ?? '',
      pinned: input.pinned ?? existing?.pinned ?? false, status: existing?.status ?? 'draft', published_at: existing?.published_at, author_id: existing?.author_id ?? me.id,
    };
    mutateDb((x) => { x.news = existing ? x.news.map((n) => (n.id === post.id ? post : n)) : [post, ...x.news]; });
    audit('info', `${actorLabel(me)} saved the news draft "${post.title}"`);
    return post;
  });
}
export async function publishNews(input: { id: ID }) {
  return handle(() => {
    const me = requirePerm('info', 'approve');
    const n = db().news.find((x) => x.id === input.id);
    if (!n) throw new ApiError(404, 'not_found', 'We could not find this post.');
    if (n.status === 'published') throw new ApiError(409, 'already', 'This post is already published.');
    const out: NewsPost = { ...n, status: 'published', published_at: nowIso() };
    mutateDb((x) => { x.news = x.news.map((p) => (p.id === n.id ? out : p)); });
    audit('info', `${actorLabel(me)} published "${n.title}"`);
    return out;
  });
}

// ───────────── Info: pages and documents ─────────────
export interface InfoPage { id: string; title: string; kind: 'page' | 'document'; file?: string; updated_at: string; updated_by: string }
const DEFAULT_PAGES: InfoPage[] = [
  { id: 'pg-about', title: 'About ELECOM', kind: 'page', updated_at: '2027-03-12T10:00:00+08:00', updated_by: 'Maria R.' },
  { id: 'pg-guide', title: 'Voter guide and FAQ', kind: 'page', updated_at: '2027-03-30T10:00:00+08:00', updated_by: 'Maria R.' },
  { id: 'pg-privacy', title: 'Privacy notice', kind: 'page', updated_at: '2027-03-12T10:00:00+08:00', updated_by: 'Maria R.' },
  { id: 'doc-rules', title: 'Election rules 2027', kind: 'document', file: 'election-rules-2027.pdf', updated_at: '2027-03-18T09:00:00+08:00', updated_by: 'Maria R.' },
  { id: 'doc-calendar', title: 'Resolution 2027-03: Election calendar', kind: 'document', file: 'resolution-2027-03.pdf', updated_at: '2027-03-22T09:00:00+08:00', updated_by: 'Jose C.' },
  { id: 'doc-coc', title: 'COC template', kind: 'document', file: 'coc-template.pdf', updated_at: '2027-03-25T09:00:00+08:00', updated_by: 'Lito F.' },
];
export async function listPages() {
  return handle((): InfoPage[] => { requirePerm('info', 'manage'); return scenario('empty_lists') ? [] : getExt<InfoPage[]>('console.pages', DEFAULT_PAGES); });
}
export async function savePage(input: { id: string; file?: string; title?: string }) {
  return handle(() => {
    const me = requirePerm('info', 'manage');
    const list = getExt<InfoPage[]>('console.pages', DEFAULT_PAGES);
    if (!list.some((p) => p.id === input.id)) throw new ApiError(404, 'not_found', 'We could not find this page.');
    if (input.file && !/\.(pdf|docx?|png|jpg)$/i.test(input.file)) throw new ApiError(422, 'invalid', 'Upload a PDF, Word file or image.');
    const next = list.map((p) => (p.id === input.id ? { ...p, file: input.file ?? p.file, title: input.title ?? p.title, updated_at: nowIso(), updated_by: me.short_name } : p));
    setExt('console.pages', next);
    audit('info', `${actorLabel(me)} updated the page "${next.find((p) => p.id === input.id)!.title}"`);
    return next.find((p) => p.id === input.id)!;
  });
}

// ───────────── Info: new election from previous ─────────────
export async function createElectionFromPrevious(input: { source_id: ID; name: string; voting_date: string }) {
  return handle(() => {
    const me = requirePerm('info', 'manage');
    const d = db();
    const src = d.elections.find((e) => e.id === input.source_id);
    if (!src) throw new ApiError(404, 'not_found', 'We could not find the election to copy.');
    const fields: Record<string, string> = {};
    if (!input.name.trim()) fields.name = 'Name the new election.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.voting_date)) fields.voting_date = 'Pick the voting day.';
    if (Object.keys(fields).length) throw new ApiError(422, 'invalid', 'Please fix the highlighted fields.', fields);
    const oldVoting = Date.parse(src.milestones.find((m) => m.key === 'voting')?.at ?? d.event.opens_at);
    const delta = Date.parse(`${input.voting_date}T08:00:00+08:00`) - oldVoting;
    const id = nextId('el');
    const shift = (iso: string) => nowIsoFrom(Date.parse(iso) + delta);
    const el: Election = {
      ...src, id, event_id: null, name: input.name.trim(), short_name: src.short_name, phase: 'setup', ballot_locked: false, voter_list_frozen: false, live_tally_enabled: false, live_tally_paused: false, archived_year: undefined,
      milestones: src.milestones.map((m) => ({ ...m, at: shift(m.at) })), hardcopy: { ...src.hardcopy, deadline: shift(src.hardcopy.deadline) },
    };
    const positions = d.positions.filter((p) => p.election_id === src.id).map((p) => ({ ...p, id: nextId('pos'), election_id: id }));
    mutateDb((x) => { x.elections = [...x.elections, el]; x.positions = [...x.positions, ...positions]; });
    audit('info', `${actorLabel(me)} created ${el.name} from ${src.name} · ${positions.length} positions copied`, id);
    return { election: el, positions_copied: positions.length };
  });
}
function nowIsoFrom(ms: number): string { return new Date(ms + 8 * 3600_000).toISOString().replace(/\.\d{3}Z$/, '+08:00'); }

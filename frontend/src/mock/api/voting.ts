// mock/api/voting.ts: endpoints owned by the "voting" area (VOT-01…04, POL-01…05). See docs/mock-api.md §3.
// Voting writes go to the same fields the rest of the app reads: readiness, elections.ballot_locked,
// window_events, timeline, event.closes_at, live tally switches, participations, turnout and cases.
// Ballot choices are validated and dropped. They are never stored (BR-61).
import { getState, setState } from '../store';
import {
  handle, ApiError, db, mutateDb, requirePerm, currentUser, currentPermissions, audit, sendEmail, actorLabel, now, nowIso, toManilaIso,
  getExt, setExt, scenario, nextId,
} from '../core';
import { ballotsFor, hasPerm, maskStudentId, permissionsOf, phaseIndex, STUDENT_ID_RE, type Permissions } from '../rules';
import { getBallotContent, type BallotContent } from './student';
import { fmtDateTime, fmtTime } from '@/lib/format';
import type { Case, College, Election, OnsiteCode, Participation, Person, Phase, ReadinessItem, SeedData, TurnoutSnapshot, VotingWindowEvent, ID } from '@/data/types';

const MIN = 60_000;
const SSC = 'el-ssc-2027';
const ssc = (): Election => db().elections.find((e) => e.id === SSC)!;
const nameOf = (id?: ID | null) => (id ? db().people.find((p) => p.id === id)?.short_name ?? id : '');

function needReason(reason: string | undefined, min = 10): string {
  const r = (reason ?? '').trim();
  if (r.length < min) throw new ApiError(422, 'reason_required', `Give a reason of at least ${min} characters.`, { reason: `Give a reason of at least ${min} characters.` });
  return r;
}
function refuseInRecovery() {
  if (scenario('recovery_mode')) throw new ApiError(423, 'recovery', 'The system is in recovery mode. Voting stays closed until two people reopen it.');
}
const endSentence = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);

// ───────────── Second approver ─────────────
// Both two-person actions here are election-wide, so a college-scoped role can't start or finish them.
// Ballot unlock: Voting · Approve with the Control voting permission. Live tally: the Publish permission.
const mayControl = (p: Permissions) => !p.college_id && hasPerm(p, 'voting', 'approve') && p.sensitive.includes('control_voting');
const maySwitchTally = (p: Permissions) => !p.college_id && hasPerm(p, 'voting', 'view') && p.sensitive.includes('publish');

/** People other than the requester who could approve. Can be empty: the UI then says so. */
function approverNames(requesterId: ID, may: (p: Permissions) => boolean): string[] {
  const d = db();
  return d.people.filter((x) => x.id !== requesterId && may(permissionsOf(x, d.roles))).map((x) => x.short_name);
}
function requireAllowed(may: (p: Permissions) => boolean, needs: string): Person {
  const me = requirePerm('voting', 'view');
  if (!may(currentPermissions())) throw new ApiError(403, 'forbidden', `This needs ${needs}.`);
  return me;
}
const unlockGuard = () => requireAllowed(mayControl, 'the Control voting permission for the whole election');
function askForApproval(names: string[], requester: Person, what: string, where: string) {
  for (const n of names) {
    const p = db().people.find((x) => x.short_name === n);
    if (p) sendEmail(p.display_name, `Approval needed: ${what}`, `${requester.short_name} asked for a second approval. Open ${where} in the staff console.`);
  }
}

// ───────────── Voting window helpers ─────────────
export type VotingScope = 'all' | ID;
export type ScopeState = 'not_open' | 'open' | 'paused' | 'closed';

function eventsNow(): VotingWindowEvent[] {
  const t = now().getTime();
  return db().window_events.filter((e) => Date.parse(e.at) <= t).sort((a, b) => a.at.localeCompare(b.at));
}
function activePause(scope: string): VotingWindowEvent | null {
  const mine = eventsNow().filter((e) => e.scope === scope && (e.type === 'paused' || e.type === 'resumed'));
  const last = mine[mine.length - 1];
  return last?.type === 'paused' ? last : null;
}
/** The pause that affects on-site voting at one college (all voting, all on-site, or that college). */
function placePause(collegeId: ID): VotingWindowEvent | null {
  return activePause('all') ?? activePause('onsite') ?? activePause(collegeId);
}
function extensionMinutes(scope: string): number {
  const stored = getExt<Record<ID, number>>('voting.ext_minutes', {});
  return eventsNow().filter((e) => e.type === 'extended' && e.scope === scope)
    .reduce((s, e) => s + (stored[e.id] ?? Number(/(\d+) minutes/.exec(e.reason ?? '')?.[1] ?? 0)), 0);
}
const closedScopes = () => getExt<Record<string, { at: string; reason: string; by: ID }>>('voting.closed_scopes', {});
function closesFor(scope: string): number {
  const base = Date.parse(db().event.closes_at);
  return scope === 'all' ? base : base + (extensionMinutes('onsite') + extensionMinutes(scope)) * MIN;
}
function scopeState(scope: string): ScopeState {
  const ph = ssc().phase;
  if (phaseIndex(ph) < phaseIndex('voting')) return 'not_open';
  if (phaseIndex(ph) > phaseIndex('voting')) return 'closed';
  const t = now().getTime();
  if (eventsNow().some((e) => e.type === 'closed' && e.scope === 'all') || closedScopes()[scope] || t >= closesFor(scope)) return 'closed';
  if (t < Date.parse(db().event.opens_at)) return 'not_open';
  if (scope === 'all' ? activePause('all') : placePause(scope)) return 'paused';
  return 'open';
}
const collegeName = (id: ID) => db().colleges.find((c) => c.id === id)?.name ?? 'College';
const scopeLabel = (scope: string) => (scope === 'all' ? 'All voting' : `${collegeName(scope)} on-site`);
const scopeWords = (scope: string) => (scope === 'all' ? 'all voting' : `${collegeName(scope)} on-site voting`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Once someone controls voting by hand, the demo's scripted rest of the day no longer applies. */
function dropScriptedFuture(x: SeedData) {
  const t = now().getTime();
  x.window_events = x.window_events.filter((e) => !(Date.parse(e.at) > t && ['paused', 'resumed', 'extended', 'closed', 'closing_report'].includes(e.type)));
  x.timeline = x.timeline.filter((e) => !(Date.parse(e.at) > t && (e.kind === 'pause' || /^(Voting closed|Closing report)/.test(e.text))));
  x.audit = x.audit.filter((a) => !(a.module === 'voting' && Date.parse(a.at) > t));
}

// ═════════════ VOT-01 Readiness and ballot lock ═════════════
export interface ReadinessRow extends ReadinessItem { link?: { to: string; label: string } }
export interface UnlockRequest { by: ID; at: string; reason: string }
export interface Readiness {
  items: ReadinessRow[]; done: number; total: number; ballot_locked: boolean; phase: Phase; voting_opened: boolean;
  voting_date: string; opens_at: string;
  unlock: (UnlockRequest & { by_name: string; mine: boolean }) | null;
  /** who besides the requester (or besides you) could approve an unlock; empty = nobody can right now */
  unlock_approvers: string[];
  can: { manage: boolean; request_unlock: boolean; approve_unlock: boolean; cancel_unlock: boolean };
}
const READINESS_LINKS: Partial<Record<ReadinessItem['key'], { to: string; fix: string; view: string }>> = {
  positions_have_candidates: { to: '/console/candidacy', fix: 'Fix in Candidacy', view: 'View candidates' },
  voter_list_frozen: { to: '/console/registry', fix: 'Fix in Voter Registry', view: 'View voter list' },
  officers_assigned: { to: '/console/voting/polling-places', fix: 'Assign officers', view: 'View polling places' },
  two_certifiers: { to: '/console/tally/certify/el-ssc-2027', fix: 'Open certification', view: 'View certification' },
  ballot_locked: { to: '/console/voting/preview/el-ssc-2027', fix: 'Preview ballot', view: 'Preview ballot' },
};

export async function getReadiness() {
  return handle((): Readiness => {
    const me = requirePerm('voting', 'view');
    const perms = currentPermissions();
    const d = db();
    const phase = ssc().phase;
    const opened = phaseIndex(phase) >= phaseIndex('voting');
    // Only offer links the viewer can actually open.
    const mayOpen: Partial<Record<ReadinessItem['key'], boolean>> = {
      positions_have_candidates: hasPerm(perms, 'candidacy', 'view'), voter_list_frozen: hasPerm(perms, 'registry', 'view'),
      officers_assigned: hasPerm(perms, 'voting', 'manage'), two_certifiers: hasPerm(perms, 'tally', 'approve') || perms.is_watcher, ballot_locked: true,
    };
    const items: ReadinessRow[] = d.readiness.map((r) => {
      const l = READINESS_LINKS[r.key];
      const canFix = hasPerm(perms, 'voting', 'manage');
      return { ...r, link: l && mayOpen[r.key] && (!opened || r.key === 'ballot_locked') ? { to: l.to, label: r.done || !canFix ? l.view : l.fix } : undefined };
    });
    const u = getExt<UnlockRequest | null>('voting.unlock', null);
    const locked = !!d.readiness.find((r) => r.key === 'ballot_locked')?.done;
    return {
      items, done: items.filter((i) => i.done).length, total: items.length, ballot_locked: locked, phase, voting_opened: opened,
      voting_date: d.event.voting_date, opens_at: d.event.opens_at,
      unlock: u && !opened ? { ...u, by_name: nameOf(u.by), mine: u.by === me.id } : null,
      unlock_approvers: approverNames(u?.by ?? me.id, mayControl),
      can: {
        manage: hasPerm(perms, 'voting', 'manage') && !opened,
        request_unlock: !opened && locked && !u && mayControl(perms),
        approve_unlock: !opened && !!u && u.by !== me.id && mayControl(perms),
        cancel_unlock: !opened && !!u && mayControl(perms),
      },
    };
  });
}

function setReadiness(key: ReadinessItem['key'], done: boolean, detail: string) {
  mutateDb((d) => { d.readiness = d.readiness.map((r) => (r.key === key ? { ...r, done, detail } : r)); });
}
function beforeVoting() {
  if (phaseIndex(ssc().phase) >= phaseIndex('voting')) throw new ApiError(423, 'voting_opened', 'Voting has opened, so the ballot stays locked.');
}
function setBallotLock(locked: boolean) {
  mutateDb((d) => { d.elections = d.elections.map((e) => (d.event.election_ids.includes(e.id) ? { ...e, ballot_locked: locked } : e)); });
}

export async function lockBallot() {
  return handle(() => {
    const me = requirePerm('voting', 'manage');
    beforeVoting();
    if (db().readiness.find((r) => r.key === 'ballot_locked')?.done) throw new ApiError(409, 'already_locked', 'The ballot is already locked.');
    setBallotLock(true);
    setReadiness('ballot_locked', true, `Locked ${fmtDateTime(nowIso())} by ${me.short_name} · positions, candidates, order and voter list are read-only`);
    mutateDb((d) => {
      const t = now().getTime();
      d.timeline = [...d.timeline.filter((e) => !(e.text === 'Ballot locked' && Date.parse(e.at) > t)), { at: nowIso(), text: 'Ballot locked', kind: 'milestone' as const }];
    });
    audit('voting', `${actorLabel(me)} locked the ballot`, SSC);
    return true;
  });
}

export async function runTestElection() {
  return handle(() => {
    const me = requirePerm('voting', 'manage');
    beforeVoting();
    setReadiness('test_ballot', true, `Last test ${fmtDateTime(nowIso())} · count matched · test ballots discarded`);
    audit('voting', `${actorLabel(me)} ran a test election · the count matched and test data was discarded`, SSC);
    return { ran_at: nowIso(), steps: ['Opened a separate test ballot box', 'Cast test ballots', 'Counted them and compared', 'Discarded all test data'] };
  });
}

export async function runEmailCheck() {
  return handle(() => {
    const me = requirePerm('voting', 'manage');
    if (scenario('email_down')) {
      setReadiness('email_check', false, `Failed ${fmtDateTime(nowIso())} · the email service did not answer`);
      audit('voting', `${actorLabel(me)} ran the email service check · it failed`, SSC);
      throw new ApiError(503, 'email_down', 'The email service did not answer. Try again later.');
    }
    setReadiness('email_check', true, `Last check ${fmtDateTime(nowIso())}`);
    sendEmail(me.display_name, 'eHalalan email service check', 'This test message shows that codes and notices can be delivered.');
    audit('voting', `${actorLabel(me)} ran the email service check · passed`, SSC);
    return true;
  });
}

export async function requestUnlock(input: { reason: string }) {
  return handle(() => {
    const me = unlockGuard();
    beforeVoting();
    if (!db().readiness.find((r) => r.key === 'ballot_locked')?.done) throw new ApiError(409, 'not_locked', 'The ballot is not locked.');
    if (getExt<UnlockRequest | null>('voting.unlock', null)) throw new ApiError(409, 'pending', 'An unlock request is already waiting.');
    const reason = needReason(input.reason);
    setExt('voting.unlock', { by: me.id, at: nowIso(), reason });
    audit('voting', `${actorLabel(me)} asked to unlock the ballot · reason: ${reason} · waiting for a second approver`, SSC);
    const approvers = approverNames(me.id, mayControl);
    askForApproval(approvers, me, 'unlock the ballot', 'Voting readiness');
    return { approvers };
  });
}

export async function approveUnlock() {
  return handle(() => {
    const me = unlockGuard();
    beforeVoting();
    const u = getExt<UnlockRequest | null>('voting.unlock', null);
    if (!u) throw new ApiError(409, 'no_request', 'There is no unlock request waiting.');
    if (u.by === me.id) throw new ApiError(409, 'same_person', 'A different person has to approve this unlock.');
    setBallotLock(false);
    setReadiness('ballot_locked', false, `Unlocked ${fmtDateTime(nowIso())} (two approvals) · lock it again before voting`);
    setReadiness('test_ballot', false, 'Run a new test election after locking');
    mutateDb((d) => { d.timeline = [...d.timeline, { at: nowIso(), text: 'Ballot unlocked with two approvals', kind: 'milestone' as const }]; });
    setExt('voting.unlock', null);
    audit('voting', `${actorLabel(me)} approved unlocking the ballot requested by ${nameOf(u.by)} · reason: ${u.reason}`, SSC);
    return true;
  });
}

export async function cancelUnlockRequest() {
  return handle(() => {
    const me = unlockGuard();
    const u = getExt<UnlockRequest | null>('voting.unlock', null);
    if (!u) throw new ApiError(409, 'no_request', 'There is no unlock request waiting.');
    setExt('voting.unlock', null);
    audit('voting', `${actorLabel(me)} cancelled the unlock request`, SSC);
    return true;
  }, { fast: true });
}

// ═════════════ VOT-02 Ballot preview ═════════════
export interface BallotPreview {
  content: BallotContent; locked: boolean; college_id: ID;
  elections: Array<Pick<Election, 'id' | 'short_name' | 'name' | 'scope_college_id'>>;
  colleges: College[];
}
export async function getBallotPreview(input: { election_id: ID; college_id?: ID }) {
  return handle(async (): Promise<BallotPreview> => {
    requirePerm('voting', 'view');
    const perms = currentPermissions();
    const d = db();
    const e = d.elections.find((x) => x.id === input.election_id);
    if (!e || !d.event.election_ids.includes(e.id)) throw new ApiError(404, 'not_found', 'We could not find this ballot.');
    if (e.scope_college_id && perms.college_id && e.scope_college_id !== perms.college_id) throw new ApiError(403, 'out_of_scope', 'This belongs to another college. You can only see your own college.');
    const college = e.scope_college_id ?? perms.college_id ?? input.college_id ?? 'col-c';
    const r = await getBallotContent(e.id, college);
    if (!r.ok) throw new ApiError(r.error.status, r.error.code, r.error.message);
    return {
      content: r.data, locked: e.ballot_locked, college_id: college,
      elections: d.event.election_ids.map((i) => d.elections.find((x) => x.id === i)!).filter((x) => !x.scope_college_id || !perms.college_id || x.scope_college_id === perms.college_id)
        .map((x) => ({ id: x.id, short_name: x.short_name, name: x.name, scope_college_id: x.scope_college_id })),
      colleges: perms.college_id ? d.colleges.filter((c) => c.id === perms.college_id) : d.colleges,
    };
  }, { fast: true });
}

// ═════════════ VOT-03 Voting control ═════════════
export interface ScopeRow {
  scope: VotingScope; label: string; state: ScopeState; closes_at: string; extended_minutes: number;
  paused: { since: string; reason: string; by_name: string; inherited: boolean } | null;
  closed_note: string | null;
}
export interface LiveTallyControl {
  state: 'off' | 'pending' | 'on' | 'paused';
  request: { by: ID; by_name: string; at: string; reason: string; mine: boolean } | null;
  approvers: string[]; updated_at: string | null; can_manage: boolean;
}
export interface RecoveryReopen {
  request: { by: ID; by_name: string; at: string; reason: string; mine: boolean } | null;
  /** who besides the requester (or besides you) could finish it; empty = nobody can right now */
  approvers: string[];
  can_start: boolean; can_approve: boolean; can_cancel: boolean;
}
export interface VotingControl {
  /** set while the system is in recovery mode */
  reopen: RecoveryReopen | null;
  phase: Phase; state: ScopeState; recovery: boolean; opens_at: string; closes_at: string; grace_minutes: number;
  turnout: { voted: number; eligible: number } | null;
  scopes: ScopeRow[]; live: LiveTallyControl;
  zero_report: { at: string; by_name: string; text: string } | null;
  closing_report: { at: string; by_name: string; text: string; ready: boolean } | null;
  history: Array<{ id: ID; at: string; text: string; reason: string }>;
  can_control: boolean; can_audit: boolean;
}
interface LiveRequest { by: ID; at: string; reason: string }

function scopeRow(scope: VotingScope): ScopeRow {
  const state = scopeState(scope);
  const own = activePause(scope);
  const p = scope === 'all' ? own : placePause(scope);
  const cl = closedScopes()[scope];
  return {
    scope, label: scopeLabel(scope), state, closes_at: toManilaIso(new Date(closesFor(scope))),
    extended_minutes: extensionMinutes(scope),
    paused: state === 'paused' && p ? { since: p.at, reason: p.reason ?? '', by_name: nameOf(p.by), inherited: p.scope !== scope } : null,
    closed_note: cl ? `Closed early ${fmtTime(cl.at)} · ${cl.reason}` : null,
  };
}

export async function getVotingControl() {
  return handle((): VotingControl => {
    const me = requirePerm('voting', 'view');
    const perms = currentPermissions();
    const d = db();
    const el = ssc();
    const t = now().getTime();
    const req = getExt<LiveRequest | null>('voting.live_request', null);
    const live: LiveTallyControl = {
      state: el.live_tally_enabled ? (el.live_tally_paused ? 'paused' : 'on') : req ? 'pending' : 'off',
      request: req ? { ...req, by_name: nameOf(req.by), mine: req.by === me.id } : null,
      approvers: approverNames(req?.by ?? me.id, maySwitchTally),
      updated_at: el.live_tally_enabled ? d.live_tally.find((x) => x.election_id === SSC)?.updated_at ?? null : null,
      can_manage: maySwitchTally(perms),
    };
    const opened = phaseIndex(el.phase) >= phaseIndex('voting');
    const evs = opened ? eventsNow() : [];
    const zero = evs.find((e) => e.type === 'zero_report');
    const closing = opened ? d.window_events.find((e) => e.type === 'closing_report') : undefined;
    const closingReady = !!closing && Date.parse(closing.at) <= t;
    const tw = getState().turnout;
    const recovery = scenario('recovery_mode');
    const again = getExt<LiveRequest | null>('voting.reopen', null);
    const inVoting = el.phase === 'voting';
    const reopen: RecoveryReopen | null = recovery ? {
      request: again ? { ...again, by_name: nameOf(again.by), mine: again.by === me.id } : null,
      approvers: approverNames(again?.by ?? me.id, mayControl),
      can_start: inVoting && !again && mayControl(perms),
      can_approve: inVoting && !!again && again.by !== me.id && mayControl(perms),
      can_cancel: !!again && mayControl(perms),
    } : null;
    return {
      reopen, phase: el.phase, state: scopeState('all'), recovery, opens_at: d.event.opens_at, closes_at: d.event.closes_at, grace_minutes: d.event.grace_minutes,
      turnout: opened && tw ? { voted: tw.voted, eligible: tw.eligible } : null,
      scopes: [scopeRow('all'), ...d.colleges.map((c) => scopeRow(c.id))], live,
      zero_report: zero ? { at: zero.at, by_name: nameOf(zero.by), text: zero.reason ?? '' } : null,
      closing_report: closing && closingReady ? { at: closing.at, by_name: nameOf(closing.by), text: closing.reason ?? '', ready: true } : null,
      history: evs.filter((e) => ['paused', 'resumed', 'extended', 'closed'].includes(e.type)).reverse().map((e) => ({
        id: e.id, at: e.at, reason: e.reason ?? '',
        text: `${scopeLabel(e.scope === 'onsite' ? 'all' : e.scope)} ${e.type}${e.by ? ` by ${nameOf(e.by)}` : ''}`,
      })),
      can_control: mayControl(perms), can_audit: hasPerm(perms, 'records', 'view'),
    };
  });
}

function controlGuard(scope: string, reason: string) {
  const me = requireAllowed(mayControl, 'Voting · Approve with the Control voting permission');
  refuseInRecovery();
  if (ssc().phase !== 'voting') throw new ApiError(409, 'not_voting', 'Voting can only be controlled while it is open.');
  if (scope !== 'all' && !db().colleges.some((c) => c.id === scope)) throw new ApiError(404, 'not_found', 'We could not find this polling place.');
  return { me, reason: needReason(reason), state: scopeState(scope) };
}
function recordControl(ev: Omit<VotingWindowEvent, 'id'> | null, timelineText: string, kind: 'pause' | 'milestone', sentence: string): ID {
  const id = nextId('we');
  mutateDb((d) => {
    dropScriptedFuture(d);
    if (ev) d.window_events = [...d.window_events, { id, ...ev }];
    d.timeline = [...d.timeline, { at: nowIso(), text: timelineText, kind }];
  });
  audit('voting', sentence, SSC);
  return id;
}

export async function pauseVoting(input: { scope: VotingScope; reason: string }) {
  return handle(() => {
    const { me, reason, state } = controlGuard(input.scope, input.reason);
    if (state === 'paused') throw new ApiError(409, 'already_paused', 'This is already paused.');
    if (state !== 'open') throw new ApiError(409, 'not_open', 'This voting window is not open.');
    recordControl({ type: 'paused', at: nowIso(), by: me.id, scope: input.scope, reason },
      `${cap(scopeWords(input.scope))} paused (${reason})`, 'pause',
      `${actorLabel(me)} paused ${scopeWords(input.scope)} · reason: ${reason}`);
    return true;
  });
}

export async function resumeVoting(input: { scope: VotingScope; reason: string }) {
  return handle(() => {
    const { me, reason, state } = controlGuard(input.scope, input.reason);
    const pause = activePause(input.scope);
    if (state !== 'paused' || !pause) throw new ApiError(409, 'not_paused', input.scope !== 'all' && placePause(input.scope) ? 'This is paused by "All voting". Resume that row instead.' : 'This is not paused.');
    const at = nowIso();
    // keep the resume strictly after the pause, even when both happen within the same second
    if (pause.at >= at) mutateDb((d) => { d.window_events = d.window_events.map((e) => (e.id === pause.id ? { ...e, at: toManilaIso(new Date(Date.parse(at) - 1000)) } : e)); });
    recordControl({ type: 'resumed', at, by: me.id, scope: input.scope, reason },
      `${cap(scopeWords(input.scope))} resumed (${reason})`, 'pause',
      `${actorLabel(me)} resumed ${scopeWords(input.scope)} · reason: ${reason}`);
    return true;
  });
}

export async function extendVoting(input: { scope: VotingScope; minutes: number; reason: string }) {
  return handle(() => {
    const { me, reason, state } = controlGuard(input.scope, input.reason);
    const m = input.minutes;
    if (!Number.isInteger(m) || m < 5 || m > 120) throw new ApiError(422, 'bad_minutes', 'Extend by 5 to 120 minutes.', { minutes: 'Enter a number from 5 to 120.' });
    if (state === 'closed') throw new ApiError(409, 'closed', 'This voting window has already closed.');
    const closes = toManilaIso(new Date(closesFor(input.scope) + m * MIN));
    const what = `${cap(scopeWords(input.scope))} extended by ${m} minutes, to ${fmtTime(closes)}`;
    const id = recordControl({ type: 'extended', at: nowIso(), by: me.id, scope: input.scope, reason: `${what}. Reason: ${endSentence(reason)}` },
      `${what} (${reason})`, 'pause', `${actorLabel(me)} extended ${scopeWords(input.scope)} by ${m} minutes · reason: ${reason}`);
    setExt('voting.ext_minutes', { ...getExt<Record<ID, number>>('voting.ext_minutes', {}), [id]: m });
    if (input.scope === 'all') mutateDb((d) => { d.event = { ...d.event, closes_at: closes }; });
    return { closes_at: closes };
  });
}

export async function closeVoting(input: { scope: VotingScope; reason: string }) {
  return handle(() => {
    const { me, reason, state } = controlGuard(input.scope, input.reason);
    if (state === 'closed') throw new ApiError(409, 'closed', 'This voting window has already closed.');
    const at = nowIso();
    if (input.scope === 'all') {
      recordControl({ type: 'closed', at, by: me.id, scope: 'all', reason }, `Voting closed early (${reason})`, 'milestone', `${actorLabel(me)} closed all voting early · reason: ${reason}`);
      const tw = getState().turnout;
      const reportAt = toManilaIso(new Date(Date.parse(at) + db().event.grace_minutes * MIN));
      mutateDb((d) => {
        d.event = { ...d.event, closes_at: at };
        if (tw) {
          const text = `${tw.voted.toLocaleString('en-US')} voters = ${tw.ballots_in_box.toLocaleString('en-US')} ballots.`;
          d.window_events = [...d.window_events, { id: nextId('we'), type: 'closing_report', at: reportAt, by: me.id, scope: 'all', reason: text }];
          d.timeline = [...d.timeline, { at: reportAt, text: `Closing report: ${text}`, kind: 'report' }];
        }
      });
    } else {
      // No window event for one place: a "closed" event would read as all voting closed elsewhere.
      recordControl(null, `${cap(scopeWords(input.scope))} closed early (${reason})`, 'pause', `${actorLabel(me)} closed ${scopeWords(input.scope)} early · reason: ${reason}`);
      setExt('voting.closed_scopes', { ...closedScopes(), [input.scope]: { at, reason, by: me.id } });
    }
    return true;
  });
}

// ───────────── Reopen after recovery (two people) ─────────────
const reopenGuard = () => requireAllowed(mayControl, 'the Control voting permission for the whole election');
function inRecovery() {
  if (!scenario('recovery_mode')) throw new ApiError(409, 'not_in_recovery', 'The system is not in recovery mode.');
}
const reopenRequest = () => getExt<LiveRequest | null>('voting.reopen', null);

export async function requestReopen(input: { reason: string }) {
  return handle(() => {
    const me = reopenGuard();
    inRecovery();
    if (ssc().phase !== 'voting') throw new ApiError(409, 'not_voting', 'Voting can only be reopened during the voting stage.');
    if (reopenRequest()) throw new ApiError(409, 'pending', 'A request to reopen is already waiting.');
    const reason = needReason(input.reason);
    setExt('voting.reopen', { by: me.id, at: nowIso(), reason });
    audit('voting', `${actorLabel(me)} asked to reopen voting after recovery · reason: ${reason} · waiting for a second approver`, SSC);
    mutateDb((d) => { d.timeline = [...d.timeline, { at: nowIso(), text: 'Reopening after recovery requested, waiting for a second approver', kind: 'pause' }]; });
    const approvers = approverNames(me.id, mayControl);
    askForApproval(approvers, me, 'reopen voting after recovery', 'Voting control');
    return { approvers };
  });
}

export async function approveReopen() {
  return handle(() => {
    const me = reopenGuard();
    inRecovery();
    if (ssc().phase !== 'voting') throw new ApiError(409, 'not_voting', 'Voting can only be reopened during the voting stage.');
    const req = reopenRequest();
    if (!req) throw new ApiError(409, 'no_request', 'There is no request to reopen waiting.');
    if (req.by === me.id) throw new ApiError(409, 'same_person', 'A different person has to approve reopening.');
    setExt('voting.reopen', null);
    setState((x) => { x.scenarios.recovery_mode = false; });
    mutateDb((d) => { d.timeline = [...d.timeline, { at: nowIso(), text: `Voting reopened after recovery with two approvals (${req.reason})`, kind: 'milestone' }]; });
    audit('voting', `${actorLabel(me)} approved reopening voting after recovery (requested by ${nameOf(req.by)}) · reason: ${req.reason}`, SSC);
    return true;
  });
}

export async function cancelReopenRequest() {
  return handle(() => {
    const me = reopenGuard();
    if (!reopenRequest()) throw new ApiError(409, 'no_request', 'There is no request to reopen waiting.');
    setExt('voting.reopen', null);
    mutateDb((d) => { d.timeline = [...d.timeline, { at: nowIso(), text: 'Request to reopen after recovery cancelled', kind: 'pause' }]; });
    audit('voting', `${actorLabel(me)} cancelled the request to reopen voting after recovery`, SSC);
    return true;
  }, { fast: true });
}

// ───────────── Live tally ─────────────
function publishLiveSnapshot() {
  const tw = getState().turnout;
  const half = 30 * MIN;
  const stamp = toManilaIso(new Date(Math.floor(now().getTime() / half) * half));
  mutateDb((d) => {
    d.elections = d.elections.map((e) => (e.id === SSC ? { ...e, live_tally_enabled: true, live_tally_paused: false } : e));
    d.live_tally = d.live_tally.map((t) => {
      if (t.election_id !== SSC) return t;
      return {
        ...t, updated_at: stamp,
        positions: t.positions.map((p) => {
          if (!('rows' in p) || !tw || !p.total) return p;
          const f = tw.voted / p.total; // keep the unofficial totals in step with this moment's turnout
          return { ...p, total: tw.voted, rows: p.rows.map((r) => ({ ...r, votes: Math.round(r.votes * f) })), blank: { ...p.blank, votes: Math.round(p.blank.votes * f) } };
        }),
      };
    });
  });
}
function liveGuard() {
  const me = requireAllowed(maySwitchTally, 'the Publish permission');
  refuseInRecovery();
  return me;
}

/** Turning on needs two people: the first call asks, a call by a different person approves. Turning off needs one. */
export async function setLiveTally(input: { on: boolean; reason?: string }) {
  return handle((): { state: 'pending' | 'on' | 'off' } => {
    const me = liveGuard();
    const el = ssc();
    const req = getExt<LiveRequest | null>('voting.live_request', null);
    if (input.on) {
      if (el.phase !== 'voting') throw new ApiError(409, 'not_voting', 'The live tally can only be switched on while voting is open.');
      if (el.live_tally_enabled) throw new ApiError(409, 'already_on', 'The live tally is already on.');
      if (!req) {
        const reason = needReason(input.reason);
        setExt('voting.live_request', { by: me.id, at: nowIso(), reason });
        audit('voting', `${actorLabel(me)} asked to switch the live tally on · reason: ${reason} · waiting for a second approver`, SSC);
        askForApproval(approverNames(me.id, maySwitchTally), me, 'switch on the live tally', 'Voting control');
        return { state: 'pending' };
      }
      if (req.by === me.id) throw new ApiError(409, 'same_person', 'A different person has to approve the live tally.');
      publishLiveSnapshot();
      setExt('voting.live_request', null);
      mutateDb((d) => { d.timeline = [...d.timeline, { at: nowIso(), text: 'Unofficial live tally switched on with two approvals', kind: 'report' }]; });
      audit('voting', `${actorLabel(me)} approved switching the live tally on (requested by ${nameOf(req.by)})`, SSC);
      return { state: 'on' };
    }
    const reason = needReason(input.reason);
    if (!el.live_tally_enabled) throw new ApiError(409, 'already_off', 'The live tally is already off.');
    mutateDb((d) => {
      d.elections = d.elections.map((e) => (e.id === SSC ? { ...e, live_tally_enabled: false, live_tally_paused: false } : e));
      d.timeline = [...d.timeline, { at: nowIso(), text: `Unofficial live tally switched off (${reason})`, kind: 'report' }];
    });
    audit('voting', `${actorLabel(me)} switched the live tally off · reason: ${reason}`, SSC);
    return { state: 'off' };
  });
}

export async function cancelLiveTallyRequest() {
  return handle(() => {
    const me = liveGuard();
    if (!getExt<LiveRequest | null>('voting.live_request', null)) throw new ApiError(409, 'no_request', 'There is no request waiting.');
    setExt('voting.live_request', null);
    audit('voting', `${actorLabel(me)} cancelled the live tally request`, SSC);
    return true;
  }, { fast: true });
}

export async function pauseLiveTally(input: { paused: boolean; reason: string }) {
  return handle(() => {
    const me = liveGuard();
    const reason = needReason(input.reason);
    const el = ssc();
    if (!el.live_tally_enabled) throw new ApiError(409, 'off', 'The live tally is off.');
    if (el.live_tally_paused === input.paused) throw new ApiError(409, 'no_change', input.paused ? 'The live tally is already paused.' : 'The live tally is not paused.');
    mutateDb((d) => {
      d.elections = d.elections.map((e) => (e.id === SSC ? { ...e, live_tally_paused: input.paused } : e));
      d.timeline = [...d.timeline, { at: nowIso(), text: `Unofficial live tally ${input.paused ? 'paused' : 'resumed'} (${reason})`, kind: 'report' }];
    });
    audit('voting', `${actorLabel(me)} ${input.paused ? 'paused' : 'resumed'} the live tally · reason: ${reason}`, SSC);
    return true;
  });
}

// ═════════════ VOT-04 Polling places and officers ═════════════
interface PlaceStaff { officers: ID[]; on_file: boolean }
function placeStaff(): Record<ID, PlaceStaff> {
  // The seed names one officer (Jun T., College C). The other places have an officer on file without a name.
  const def = Object.fromEntries(db().colleges.map((c) => [c.id, c.id === 'col-c' ? { officers: ['p-jun'], on_file: false } : { officers: [], on_file: true }]));
  return getExt<Record<ID, PlaceStaff>>('voting.places', def);
}
export interface PollingPlaceRow {
  college_id: ID; college_name: string; place: string; hours: string; voters: number;
  officers: Array<{ id: ID | null; name: string }>; kiosks: string[]; assigned: boolean;
}
export async function getPollingPlaces() {
  return handle(() => {
    requirePerm('voting', 'manage');
    const d = db();
    const staff = placeStaff();
    const rows: PollingPlaceRow[] = scenario('empty_lists') ? [] : d.colleges.map((c) => {
      const s = staff[c.id];
      const officers: PollingPlaceRow['officers'] = [...(s.on_file ? [{ id: null, name: 'Officer on file' }] : []), ...s.officers.map((id) => ({ id, name: nameOf(id) }))];
      return { college_id: c.id, college_name: c.name, place: c.polling_place, hours: c.desk_hours, voters: c.voters_total, officers, kiosks: c.polling_place === d.officer_today.polling_place ? d.officer_today.kiosks : [], assigned: officers.length > 0 };
    });
    const candidates = d.people.filter((p) => p.kind === 'staff' && !p.role_ids?.includes('role-system-admin'))
      .map((p) => ({ id: p.id, name: p.display_name, title: p.title ?? 'Staff', college_id: p.college_id ?? null }));
    return { places: rows, assigned: rows.filter((r) => r.assigned).length, candidates };
  });
}
function savePlaces(next: Record<ID, PlaceStaff>) {
  setExt('voting.places', next);
  const total = db().colleges.length;
  const n = db().colleges.filter((c) => next[c.id].on_file || next[c.id].officers.length).length;
  setReadiness('officers_assigned', n === total, `${n} of ${total}`);
}
export async function assignOfficer(input: { college_id: ID; person_id: ID }) {
  return handle(() => {
    const me = requirePerm('voting', 'manage', { college_id: input.college_id });
    const p = db().people.find((x) => x.id === input.person_id);
    if (!p) throw new ApiError(422, 'invalid', 'Choose a person.', { person_id: 'Choose a person.' });
    if (p.capabilities?.length) throw new ApiError(409, 'role_rule', 'Candidates and party representatives can never hold staff roles.');
    if (p.college_id && p.college_id !== input.college_id) throw new ApiError(409, 'out_of_scope', `${p.short_name} belongs to another college.`);
    const all = placeStaff();
    if (all[input.college_id].officers.includes(p.id)) throw new ApiError(409, 'already', `${p.short_name} is already assigned here.`);
    savePlaces({ ...all, [input.college_id]: { ...all[input.college_id], officers: [...all[input.college_id].officers, p.id] } });
    audit('voting', `${actorLabel(me)} assigned ${p.short_name} as polling officer at ${collegeName(input.college_id)}`, SSC);
    return true;
  });
}
export async function removeOfficer(input: { college_id: ID; person_id: ID | null }) {
  return handle(() => {
    const me = requirePerm('voting', 'manage', { college_id: input.college_id });
    const all = placeStaff();
    const cur = all[input.college_id];
    savePlaces({ ...all, [input.college_id]: input.person_id ? { ...cur, officers: cur.officers.filter((i) => i !== input.person_id) } : { ...cur, on_file: false } });
    audit('voting', `${actorLabel(me)} removed ${input.person_id ? nameOf(input.person_id) : 'the officer on file'} from the ${collegeName(input.college_id)} polling place`, SSC);
    return true;
  });
}

// ═════════════ POL-01 Officer sign-in and PIN ═════════════
const DEMO_PIN = '246810';
interface PinState { pin: string | null; fails: number; full_signin: boolean }
const pinKey = (id: ID) => `voting.pin.${id}`;
const pinState = (id: ID) => getExt<PinState>(pinKey(id), { pin: DEMO_PIN, fails: 0, full_signin: false });
function isOfficer(): boolean {
  const p = currentPermissions();
  return p.is_officer || (!!p.college_id && !!p.grants.voting?.includes('view'));
}
function setLocked(locked: boolean) { setState((d) => { d.session = { ...d.session, officer_locked: locked }; }); }

export interface OfficerState {
  officer: { id: ID; name: string; short_name: string } | null; locked: boolean; has_pin: boolean;
  tries_left: number; full_signin_required: boolean; place: string; demo_pin: string | null;
}
export async function getOfficerState() {
  return handle((): OfficerState => {
    const me = currentUser();
    const officer = me && isOfficer() ? me : null;
    const s = officer ? pinState(officer.id) : null;
    return {
      officer: officer ? { id: officer.id, name: officer.display_name, short_name: officer.short_name } : null,
      locked: getState().session.officer_locked, has_pin: !!s?.pin, tries_left: 5 - (s?.fails ?? 0),
      full_signin_required: getExt('voting.full_signin', false), place: db().officer_today.polling_place,
      demo_pin: s?.pin === DEMO_PIN ? DEMO_PIN : null,
    };
  }, { fast: true });
}
export async function officerUnlock(input: { pin: string }) {
  return handle(() => {
    const me = currentUser();
    if (!me || !isOfficer()) throw new ApiError(401, 'signed_out', 'Sign in again with your email and password.');
    const s = pinState(me.id);
    if (!/^\d{6}$/.test(input.pin)) throw new ApiError(422, 'bad_pin', 'Your PIN is 6 digits.', { pin: 'Your PIN is 6 digits.' });
    if (input.pin !== s.pin) {
      const fails = s.fails + 1;
      if (fails >= 5) {
        setExt(pinKey(me.id), { pin: null, fails: 0, full_signin: true });
        audit('auth', `${actorLabel(me)} was signed out of the polling tablet after 5 wrong PINs`);
        setExt('voting.full_signin', true);
        setState((d) => { d.session = { ...d.session, actor_id: null, officer_locked: false }; });
        throw new ApiError(429, 'full_signin', 'Too many wrong PINs. Sign in again with your email and password.');
      }
      setExt(pinKey(me.id), { ...s, fails });
      throw new ApiError(422, 'wrong_pin', `Wrong PIN. ${5 - fails} ${5 - fails === 1 ? 'try' : 'tries'} left.`, { pin: `Wrong PIN. ${5 - fails} ${5 - fails === 1 ? 'try' : 'tries'} left.` });
    }
    setExt(pinKey(me.id), { ...s, fails: 0 });
    setExt('voting.handover', false);
    setLocked(false);
    return true;
  }, { fast: true });
}
export async function setOfficerPin(input: { pin: string; confirm: string }) {
  return handle(() => {
    const me = currentUser();
    if (!me || !isOfficer()) throw new ApiError(403, 'forbidden', 'This account is not a polling officer.');
    if (!/^\d{6}$/.test(input.pin)) throw new ApiError(422, 'bad_pin', 'Use 6 digits.', { pin: 'Use 6 digits.' });
    if (/^(\d)\1{5}$/.test(input.pin) || input.pin === '123456') throw new ApiError(422, 'weak_pin', 'Pick a PIN that is harder to guess.', { pin: 'Pick a PIN that is harder to guess.' });
    if (input.pin !== input.confirm) throw new ApiError(422, 'mismatch', "The two PINs don't match.", { confirm: "The two PINs don't match." });
    setExt(pinKey(me.id), { pin: input.pin, fails: 0, full_signin: false });
    setExt('voting.full_signin', false);
    setExt('voting.handover', false);
    setLocked(false);
    audit('auth', `${actorLabel(me)} set a new tablet PIN`);
    return true;
  }, { fast: true });
}
export async function lockOfficerScreen() {
  return handle(() => { if (currentUser() && isOfficer()) { setLocked(true); officerDesk.set(null); } return true; }, { fast: true });
}
/** Single-device setup: the officer session locks and the tablet shows the kiosk. */
export async function handToVoter() {
  return handle(() => {
    const me = requireOfficer();
    setLocked(true);
    officerDesk.set(null);
    setExt('voting.handover', true);
    audit('voting', `${actorLabel(me)} locked the tablet and handed it to a voter`, SSC);
    return true;
  }, { fast: true });
}

// ═════════════ POL-02 Check-in ═════════════
/** The student on the officer's desk, so a trip to the incident form doesn't lose them. Cleared on lock, hand-over and Demo moment changes. */
export const officerDesk = {
  get: () => getExt<VoterLookup | null>('voting.desk', null),
  set: (v: VoterLookup | null) => { if (v || getExt('voting.desk', null)) setExt('voting.desk', v); },
};
function requireOfficer(): Person {
  const me = currentUser();
  if (!me) throw new ApiError(401, 'signed_out', 'Please sign in again.');
  if (!isOfficer()) throw new ApiError(403, 'forbidden', 'Only polling officers can use check-in.');
  if (getState().session.officer_locked) throw new ApiError(423, 'screen_locked', 'The screen is locked. Enter your PIN.');
  return me;
}
const officerCollege = (): ID => currentPermissions().college_id ?? 'col-c';
const KIOSK_COLLEGE = 'col-c';
const thisKiosk = () => db().officer_today.kiosks[1] ?? db().officer_today.kiosks[0];
const fast = () => (scenario('fast_timers') ? 10 : 1);
const codeTtl = () => (15 * MIN) / fast();
const digits = (s: string) => s.replace(/\D/g, '');

function failIfCampusDown() {
  if (scenario('campus_down')) throw new ApiError(503, 'campus_down', "The campus network is down, so we can't reach the voter list. Online voting is not affected.");
}

export interface CheckIn { masked: string; kiosk: string; at: string; assisted: boolean }
export interface ActiveCode { student_id: string; masked: string; expires_at: string }
export interface OfficerBoard {
  place: string; officer_name: string; voting: ScopeState; closes_at: string; opens_at: string;
  paused: { since: string; reason: string } | null;
  kiosks: Array<{ name: string; busy: boolean }>; checkins_today: number; recent: CheckIn[]; active_codes: ActiveCode[]; assisted_today: number;
}
export async function getOfficerBoard() {
  return handle((): OfficerBoard => {
    const me = requireOfficer();
    const d = db();
    const college = officerCollege();
    const t = now().getTime();
    const p = placePause(college);
    const session = getExt<KioskSession | null>('voting.kiosk_session', null);
    const empty = scenario('empty_lists');
    return {
      place: d.colleges.find((c) => c.id === college)?.polling_place ?? d.officer_today.polling_place, officer_name: me.short_name,
      voting: scopeState(college), closes_at: toManilaIso(new Date(closesFor(college))), opens_at: d.event.opens_at,
      paused: p && ssc().phase === 'voting' ? { since: p.at, reason: p.reason ?? '' } : null,
      kiosks: d.officer_today.kiosks.map((name) => ({ name, busy: !!session && name === thisKiosk() })),
      checkins_today: d.officer_today.checkins_today, recent: empty ? [] : getExt<CheckIn[]>('voting.checkins', []),
      active_codes: d.onsite_codes.filter((c) => c.status === 'active' && Date.parse(c.expires_at) > t).map((c) => ({ student_id: c.student_id, masked: maskStudentId(c.student_id), expires_at: c.expires_at })),
      assisted_today: getExt('voting.assisted', 0),
    };
  }, { fast: true });
}

export type LookupResult = 'eligible' | 'registered_online' | 'already_voted' | 'not_on_list' | 'other_college' | 'not_eligible';
export interface VoterLookup {
  result: LookupResult; student_id: string; masked: string;
  short_name?: string; first_name?: string; initials?: string; college_name?: string; place?: string; year_level?: number;
  ballots?: string[]; voted_some?: string[];
}
const ordinal = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

function lookup(studentId: string): VoterLookup {
  const d = db();
  const college = officerCollege();
  const masked = maskStudentId(studentId);
  const voter = d.voters.find((v) => v.student_id === studentId);
  if (!voter) return { result: 'not_on_list', student_id: studentId, masked };
  const person = d.people.find((p) => p.student_id === studentId);
  const parts = voter.name.split(' ');
  const base = {
    student_id: studentId, masked, short_name: person?.short_name ?? `${parts[0]} ${parts[parts.length - 1][0]}.`, first_name: parts[0],
    initials: person?.initials ?? `${parts[0][0]}${parts[parts.length - 1][0]}`, college_name: collegeName(voter.college_id), year_level: voter.year_level,
  };
  const ballots = ballotsFor(d, voter.college_id);
  const voted = d.participations.filter((p) => p.student_id === studentId).map((p) => p.election_id);
  const left = ballots.filter((b) => !voted.includes(b.id));
  // "Already voted" gives no further details.
  if (ballots.length && !left.length) return { result: 'already_voted', student_id: studentId, masked };
  if (voter.enrollment_status !== 'enrolled') return { result: 'not_eligible', ...base };
  if (voter.college_id !== college) return { result: 'other_college', ...base, place: d.colleges.find((c) => c.id === voter.college_id)?.polling_place };
  return {
    result: voter.activation_status === 'approved' ? 'registered_online' : 'eligible', ...base,
    ballots: left.map((b) => b.short_name), voted_some: ballots.filter((b) => voted.includes(b.id)).map((b) => b.short_name),
  };
}
export const yearLabel = (n: number | undefined) => (n ? `${ordinal(n)} year` : '');

export async function lookupVoter(input: { student_id: string }) {
  return handle((): VoterLookup => {
    const me = requireOfficer();
    failIfCampusDown();
    const sid = input.student_id.trim();
    if (!STUDENT_ID_RE.test(sid)) throw new ApiError(422, 'bad_id', 'Use the format 23-1-02158.', { student_id: 'Use the format 23-1-02158.' });
    const out = lookup(sid);
    audit('voting', `${actorLabel(me)} looked up student ${maskStudentId(sid)} at the polling place`, SSC);
    return out;
  });
}

export interface OnsiteCodeView { code: string; status: OnsiteCode['status']; expires_at: string; minutes: string; kiosk: string; assisted: boolean }
function ttlWords(): string { return codeTtl() >= MIN * 2 ? `${Math.round(codeTtl() / MIN)} min` : `${Math.round(codeTtl() / 1000)} s`; }
function latestCode(sid: string): OnsiteCode | undefined { return [...db().onsite_codes].reverse().find((c) => c.student_id === sid); }
export async function getOnsiteCode(input: { student_id: string }) {
  return handle((): OnsiteCodeView | null => {
    requireOfficer();
    const c = latestCode(input.student_id);
    if (!c) return null;
    const expired = c.status === 'active' && Date.parse(c.expires_at) <= now().getTime();
    return { code: c.code, status: expired ? 'expired' : c.status, expires_at: c.expires_at, minutes: ttlWords(), kiosk: thisKiosk(), assisted: c.assisted };
  }, { fast: true });
}

export async function issueOnsiteCode(input: { student_id: string; assisted: boolean }) {
  return handle(() => {
    const me = requireOfficer();
    refuseInRecovery();
    failIfCampusDown();
    const college = officerCollege();
    const state = scopeState(college);
    if (state === 'paused') throw new ApiError(409, 'paused', 'On-site voting is paused here. No codes can be issued until it resumes.');
    if (state !== 'open') throw new ApiError(409, 'not_open', state === 'closed' ? 'On-site voting has closed.' : 'On-site voting is not open yet.');
    const v = lookup(input.student_id);
    if (v.result === 'already_voted') throw new ApiError(409, 'already_voted', 'Already voted.');
    if (v.result !== 'eligible' && v.result !== 'registered_online') throw new ApiError(403, 'not_eligible', "This student can't vote at this polling place.");
    const t = now().getTime();
    if (db().onsite_codes.some((c) => c.student_id === input.student_id && c.status === 'active' && Date.parse(c.expires_at) > t)) {
      throw new ApiError(409, 'active_code', 'This student already has a code. Cancel it before giving a new one.');
    }
    const n = getExt('voting.codes_issued', 0);
    const raw = n === 0 ? '482913' : String(Math.floor(100000 + Math.random() * 900000));
    const code: OnsiteCode = {
      code: `${raw.slice(0, 3)} ${raw.slice(3)}`, student_id: input.student_id, polling_place: db().officer_today.polling_place, issued_by: me.id,
      expires_at: toManilaIso(new Date(t + codeTtl() + 999)), status: 'active', assisted: input.assisted,
    };
    mutateDb((d) => {
      d.onsite_codes = [...d.onsite_codes, code];
      d.officer_today = { ...d.officer_today, checkins_today: d.officer_today.checkins_today + 1 };
    });
    setExt('voting.codes_issued', n + 1);
    setExt('voting.kiosk_tries', 0);
    if (input.assisted) setExt('voting.assisted', getExt('voting.assisted', 0) + 1);
    setExt('voting.checkins', [{ masked: maskStudentId(input.student_id), kiosk: thisKiosk(), at: nowIso(), assisted: input.assisted }, ...getExt<CheckIn[]>('voting.checkins', [])].slice(0, 8));
    audit('voting', `${actorLabel(me)} issued an on-site code to student ${maskStudentId(input.student_id)}${input.assisted ? ' · assisted voting' : ''}`, SSC);
    return { code: code.code, expires_at: code.expires_at };
  });
}

function setCodeStatus(c: OnsiteCode, status: OnsiteCode['status']) {
  mutateDb((d) => { d.onsite_codes = d.onsite_codes.map((x) => (x.student_id === c.student_id && x.code === c.code ? { ...x, status } : x)); });
}
export async function cancelOnsiteCode(input: { student_id: string; reason: string }) {
  return handle(() => {
    const me = requireOfficer();
    const reason = needReason(input.reason, 4);
    const c = latestCode(input.student_id);
    if (!c || c.status !== 'active') throw new ApiError(409, 'no_code', 'There is no active code to cancel.');
    setCodeStatus(c, 'cancelled');
    audit('voting', `${actorLabel(me)} cancelled the on-site code for student ${maskStudentId(input.student_id)} · reason: ${reason}`, SSC);
    return true;
  });
}

// ═════════════ POL-03 / POL-04 Kiosk ═════════════
interface KioskSession { student_id: string; code: string; college_id: ID; assisted: boolean; started_at: string; opened: ID[]; recorded: Record<ID, { reference: string; recorded_at: string }> }
interface KioskSub { id: string; key: string; election_id: ID; started: number; student_id: string; state: 'pending' | 'recorded' | 'not_recorded'; reference?: string; recorded_at?: string }
const kioskSession = () => getExt<KioskSession | null>('voting.kiosk_session', null);

export interface KioskBallot { election_id: ID; short_name: string; name: string; positions: number; recorded: { reference: string; recorded_at: string } | null }
export interface KioskState {
  place: string; kiosk: string; connected: boolean; voting: ScopeState; opens_at: string; closes_at: string;
  paused_reason: string | null; notice: 'cleared' | null; locked_out: boolean; handover: boolean; recovery: boolean;
  timers: { warn_ms: number; clear_ms: number; reset_ms: number };
  session: { college_id: ID; assisted: boolean; ballots: KioskBallot[] } | null;
}
export async function getKioskState() {
  return handle((): KioskState => {
    const d = db();
    const s = kioskSession();
    const p = placePause(KIOSK_COLLEGE);
    return {
      place: collegeName(KIOSK_COLLEGE), kiosk: thisKiosk(), connected: !scenario('campus_down'), voting: scopeState(KIOSK_COLLEGE), opens_at: d.event.opens_at,
      closes_at: toManilaIso(new Date(closesFor(KIOSK_COLLEGE))), paused_reason: p && ssc().phase === 'voting' ? p.reason ?? '' : null,
      notice: getExt<'cleared' | null>('voting.kiosk_notice', null), locked_out: getExt('voting.kiosk_tries', 0) >= 3,
      handover: getExt('voting.handover', false), recovery: scenario('recovery_mode'),
      timers: { warn_ms: 120_000 / fast(), clear_ms: 180_000 / fast(), reset_ms: 10_000 },
      session: s ? {
        college_id: s.college_id, assisted: s.assisted,
        ballots: ballotsFor(d, s.college_id).map((e) => ({
          election_id: e.id, short_name: e.short_name, name: e.name, recorded: s.recorded[e.id] ?? null,
          positions: d.positions.filter((x) => x.election_id === e.id && (x.college_id === null || x.college_id === s.college_id || e.scope_college_id !== null)).length,
        })),
      } : null,
    };
  }, { fast: true });
}

export async function kioskStart(input: { student_id: string; code: string }) {
  return handle(() => {
    refuseInRecovery();
    if (scenario('campus_down')) throw new ApiError(503, 'campus_down', "This kiosk can't reach the server. Please tell the officer.");
    const state = scopeState(KIOSK_COLLEGE);
    if (state === 'paused') throw new ApiError(409, 'paused', 'On-site voting is paused. Please wait for the officer.');
    if (state !== 'open') throw new ApiError(409, 'not_open', state === 'closed' ? 'On-site voting has closed.' : 'On-site voting is not open yet.');
    if (getExt('voting.kiosk_tries', 0) >= 3) throw new ApiError(429, 'ask_officer', 'Too many wrong tries. Please ask the officer for help.');
    const sid = input.student_id.trim();
    const code = digits(input.code);
    const fields: Record<string, string> = {};
    if (!STUDENT_ID_RE.test(sid)) fields.student_id = 'Use the format 23-1-02158.';
    if (code.length !== 6) fields.code = 'Enter all 6 digits.';
    if (Object.keys(fields).length) throw new ApiError(422, 'invalid', Object.values(fields)[0], fields);
    const t = now().getTime();
    const c = [...db().onsite_codes].reverse().find((x) => x.student_id === sid && digits(x.code) === code);
    if (!c || c.status !== 'active' || Date.parse(c.expires_at) <= t) {
      const tries = getExt('voting.kiosk_tries', 0) + 1;
      setExt('voting.kiosk_tries', tries);
      if (tries >= 3) {
        audit('voting', `${thisKiosk()} at ${collegeName(KIOSK_COLLEGE)} stopped after 3 wrong codes`, SSC);
        throw new ApiError(429, 'ask_officer', 'Too many wrong tries. Please ask the officer for help.');
      }
      const why = c && c.status === 'active' ? 'This code has expired. Ask the officer for a new code.' : "That student ID and code don't match.";
      throw new ApiError(422, 'wrong_code', `${why} ${3 - tries} ${3 - tries === 1 ? 'try' : 'tries'} left.`, { code: why });
    }
    const voter = db().voters.find((v) => v.student_id === sid)!;
    setCodeStatus(c, 'used');
    const recorded: KioskSession['recorded'] = {};
    for (const p of db().participations.filter((x) => x.student_id === sid)) recorded[p.election_id] = { reference: p.reference, recorded_at: p.recorded_at };
    setExt<KioskSession>('voting.kiosk_session', { student_id: sid, code: c.code, college_id: voter.college_id, assisted: c.assisted, started_at: nowIso(), opened: [], recorded });
    setExt('voting.kiosk_tries', 0);
    setExt('voting.kiosk_notice', null);
    audit('voting', `A voter started on ${thisKiosk()} at ${collegeName(KIOSK_COLLEGE)} (${maskStudentId(sid)})`, SSC);
    return true;
  });
}

function requireSession(): KioskSession {
  const s = kioskSession();
  if (!s) throw new ApiError(401, 'no_session', 'This kiosk session has ended. Ask the officer for a new code.');
  return s;
}
function checkKioskBallot(electionId: ID, forSubmit: boolean): KioskSession {
  const s = requireSession();
  refuseInRecovery();
  const prior = ballotsFor(db(), s.college_id);
  if (!prior.some((e) => e.id === electionId)) throw new ApiError(403, 'not_eligible', "This ballot isn't for this voter.");
  if (s.recorded[electionId]) throw new ApiError(409, 'already_voted', 'This ballot was already recorded.');
  if (placePause(s.college_id)) throw new ApiError(409, 'paused', 'On-site voting is paused. Please wait for the officer.');
  const limit = closesFor(s.college_id) + (forSubmit && s.opened.includes(electionId) ? db().event.grace_minutes * MIN : 0);
  if (now().getTime() >= limit || ssc().phase !== 'voting') throw new ApiError(409, 'closed', 'Voting has closed.');
  return s;
}
export async function kioskOpenBallot(input: { election_id: ID }) {
  return handle(() => {
    const s = checkKioskBallot(input.election_id, false);
    if (!s.opened.includes(input.election_id)) setExt<KioskSession>('voting.kiosk_session', { ...s, opened: [...s.opened, input.election_id] });
    return true;
  }, { fast: true });
}
export async function kioskSubmitBallot(input: { election_id: ID; selections: Record<string, string[]>; idempotency_key: string }) {
  return handle(async () => {
    const subs = getExt<Record<string, KioskSub>>('voting.kiosk_subs', {});
    const existing = Object.values(subs).find((x) => x.key === input.idempotency_key);
    if (existing && existing.state !== 'not_recorded') return { submission_id: existing.id };
    const s = checkKioskBallot(input.election_id, true);
    const content = await getBallotContent(input.election_id, s.college_id);
    if (!content.ok) throw new ApiError(content.error.status, content.error.code, content.error.message);
    for (const { position } of content.data.positions) {
      if ((input.selections[position.id] ?? []).filter((x) => x !== 'blank').length > position.seats) throw new ApiError(422, 'too_many', `Too many choices for ${position.name}.`);
    }
    const sub: KioskSub = { id: existing?.id ?? nextId('ksub'), key: input.idempotency_key, election_id: input.election_id, student_id: s.student_id, started: Date.now(), state: scenario('not_recorded') ? 'not_recorded' : 'pending' };
    setExt('voting.kiosk_subs', { ...subs, [sub.id]: sub });
    return { submission_id: sub.id };
  });
}

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rnd = (n: number) => Array.from({ length: n }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');

/** One more voter and one more ballot in the box. Turnout only: choices are never counted here. */
function countVoter(collegeId: ID) {
  setState((d) => {
    const t: TurnoutSnapshot | null = d.turnout;
    if (!t) return;
    d.turnout = {
      ...t, voted: t.voted + 1, ballots_in_box: t.ballots_in_box + 1,
      by_college: t.by_college.map((c) => (c.college_id === collegeId ? { ...c, voted: c.voted + 1 } : c)),
      by_channel: { ...t.by_channel, onsite: t.by_channel.onsite + 1 },
    };
  });
}

export async function getKioskSubmissionStatus(submissionId: string) {
  return handle((): { state: 'checking' | 'recorded' | 'not_recorded'; reference?: string; recorded_at?: string } => {
    const s = getExt<Record<string, KioskSub>>('voting.kiosk_subs', {})[submissionId];
    if (!s) throw new ApiError(404, 'not_found', 'We could not find this submission.');
    if (s.state === 'recorded') return { state: 'recorded', reference: s.reference, recorded_at: s.recorded_at };
    if (s.state === 'not_recorded' || scenario('not_recorded')) return { state: 'not_recorded' };
    if (scenario('confirm_timeout')) return { state: 'checking' };
    if (Date.now() - s.started < (scenario('lost_response') ? 8000 : 1200)) return { state: 'checking' };
    const d = db();
    const already = d.participations.find((p) => p.student_id === s.student_id && p.election_id === s.election_id);
    const reference = already?.reference ?? `${rnd(3)}-${rnd(3)}-${rnd(2)}`;
    const recorded_at = already?.recorded_at ?? nowIso();
    const session = kioskSession();
    if (!already) {
      const first = !d.participations.some((p) => p.student_id === s.student_id);
      const part: Participation = { student_id: s.student_id, election_id: s.election_id, channel: 'onsite', reference, recorded_at, assisted: !!session?.assisted };
      mutateDb((x) => { x.participations = [...x.participations, part]; });
      if (first) countVoter(d.voters.find((v) => v.student_id === s.student_id)?.college_id ?? KIOSK_COLLEGE);
      const el = d.elections.find((e) => e.id === s.election_id)!;
      audit('voting', `A participation was recorded for ${el.short_name} (on-site)`, s.election_id);
    }
    if (session && session.student_id === s.student_id) setExt<KioskSession>('voting.kiosk_session', { ...session, recorded: { ...session.recorded, [s.election_id]: { reference, recorded_at } } });
    setExt('voting.kiosk_subs', { ...getExt<Record<string, KioskSub>>('voting.kiosk_subs', {}), [s.id]: { ...s, state: 'recorded', reference, recorded_at } });
    return { state: 'recorded', reference, recorded_at };
  }, { fast: true });
}

/** Idle for too long: the ballot is cleared and the code is cancelled. Local clean-up, so it never waits on the network. */
export async function kioskClear() {
  const s = kioskSession();
  if (s) {
    const c = db().onsite_codes.find((x) => x.student_id === s.student_id && x.code === s.code);
    if (c) setCodeStatus(c, 'cancelled');
    setExt('voting.kiosk_session', null);
    setExt('voting.kiosk_subs', {});
    setExt('voting.kiosk_notice', 'cleared');
    audit('voting', `${thisKiosk()} cleared an idle ballot and cancelled the code (${maskStudentId(s.student_id)})`, SSC);
  }
  return { ok: true as const, data: true };
}
/** After recording: forget the voter completely. */
export async function kioskFinish() {
  setExt('voting.kiosk_session', null);
  setExt('voting.kiosk_subs', {});
  setExt('voting.kiosk_notice', null);
  setExt('voting.kiosk_tries', 0);
  return { ok: true as const, data: true };
}

// ═════════════ POL-05 Incident report ═════════════
export const INCIDENT_TYPES = [
  { value: 'kiosk', label: 'Kiosk or device problem' },
  { value: 'network', label: 'Network or power outage' },
  { value: 'queue', label: 'Crowding or long queue' },
  { value: 'conduct', label: 'Behaviour at the polling place' },
  { value: 'identity', label: 'Identity or eligibility question' },
  { value: 'other', label: 'Something else' },
] as const;

export interface PlaceIncident { id: ID; reference: string; at: string; description: string; step: Case['step'] }
export async function listPlaceIncidents() {
  return handle((): PlaceIncident[] => {
    const me = requireOfficer();
    if (scenario('empty_lists')) return [];
    const t = now().getTime();
    return db().cases.filter((c) => c.type === 'incident' && c.filed_by === me.id && Date.parse(c.created_at) <= t)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((c) => ({ id: c.id, reference: c.reference, at: c.created_at, description: c.description, step: c.step }));
  });
}
/** time is "HH:MM" today (demo clock). Appears in Records → Cases (REC-01) as an incident. */
export async function reportIncident(input: { type: string; description: string; time: string }) {
  return handle(() => {
    const me = requireOfficer();
    const fields: Record<string, string> = {};
    const type = INCIDENT_TYPES.find((x) => x.value === input.type);
    if (!type) fields.type = 'Choose what happened.';
    if (input.description.trim().length < 10) fields.description = 'Describe what happened (at least 10 characters).';
    const today = nowIso().slice(0, 10);
    const at = `${today}T${input.time}:00+08:00`;
    if (!/^\d{2}:\d{2}$/.test(input.time) || Number.isNaN(Date.parse(at))) fields.time = 'Enter the time it happened.';
    else if (Date.parse(at) > now().getTime() + MIN) fields.time = "That time hasn't happened yet.";
    if (Object.keys(fields).length) throw new ApiError(422, 'invalid', 'Please fix the highlighted fields.', fields);
    const n = db().cases.reduce((m, c) => Math.max(m, Number(c.reference.split('-').pop())), 0) + 1;
    const place = db().colleges.find((c) => c.id === officerCollege())?.polling_place ?? db().officer_today.polling_place;
    const c: Case = {
      id: nextId('case'), reference: `CASE-2027-${String(n).padStart(3, '0')}`, type: 'incident', election_id: SSC, filed_by: me.id, step: 'received',
      description: `${type!.label} at ${place}, ${fmtTime(at)}: ${input.description.trim()}`, created_at: nowIso(),
    };
    mutateDb((d) => { d.cases = [c, ...d.cases]; });
    audit('records', `${actorLabel(me)} reported an incident at ${place} (${c.reference})`, SSC);
    return { reference: c.reference, id: c.id };
  });
}

// Shared endpoints used by many areas. Area-specific endpoints live in mock/api/<area>.ts.
// Every function returns Promise<Result<T>>; screens check `res.ok` and never try/catch.
import { useEffect, useState } from 'react';
import { useStore } from '../store';
import type { ScenarioKey } from '../scenarios';
import { getState, setState, applyMoment } from '../store';
import {
  handle, ApiError, db, now, nowIso, currentUser, currentPermissions, requireStudent, sendEmail, audit, getExt, setExt, actorLabel, toManilaIso,
} from '../core';
import { ballotsFor, permissionsOf, phaseIndex, releaseDue, type Permissions } from '../rules';
import type {
  Candidate, College, Election, NewsPost, Party, Person, Phase, Position, ResultVersion, TimelineEntry, TurnoutSnapshot,
  VotingWindowEvent, VotingEvent, Voter, ActivationRequest, Participation, Application, Milestone, ID,
} from '@/data/types';

// ───────────── Session hooks (UI state, not data) ─────────────
export interface SessionInfo {
  user: Person | null;
  perms: Permissions;
  /** phase of the SSC 2027 election (drives Home, nav, Vote tab) */
  phase: Phase;
  snapshot_id: ID;
  snapshot_label: string;
  clock_iso: string;
  is_student: boolean;
  is_staff: boolean;
}

/** Current signed-in person + permissions + phase. Re-renders on any change. */
export function useSession(): SessionInfo {
  const version = useStore((s) => s.version);
  void version;
  const s = getState();
  const user = s.session.actor_id ? s.db.people.find((p) => p.id === s.session.actor_id) ?? null : null;
  const perms = permissionsOf(user, s.db.roles);
  const ssc = s.db.elections.find((e) => e.id === 'el-ssc-2027')!;
  const snap = s.db.phase_snapshots.find((x) => x.id === s.session.snapshot_id);
  return {
    user, perms, phase: ssc.phase, snapshot_id: s.session.snapshot_id, snapshot_label: snap?.label ?? '',
    clock_iso: s.session.clock, is_student: user?.kind === 'student', is_staff: perms.is_staff,
  };
}

/** The demo clock as a Date, updating every `everyMs` (default 1 s). Use for countdowns. */
export function useNow(everyMs = 1000): Date {
  const [t, setT] = useState(() => now());
  const v = useStore((s) => s.session.clock_set_at);
  useEffect(() => { setT(now()); const id = setInterval(() => setT(now()), everyMs); return () => clearInterval(id); }, [everyMs, v]);
  return t;
}

/** Whether a scenario switch is on (for UI banners such as "Email is delayed"). */
export function useScenario(key: ScenarioKey): boolean {
  return useStore((s) => !!s.scenarios[key]);
}

// ───────────── Demo session (used by sign-in screens and the Demo bar) ─────────────
/** Become a seeded person (or Visitor with null). Real app: the session cookie after sign-in. */
export function setActor(personId: ID | null): void {
  setState((d) => { d.session = { ...d.session, actor_id: personId, officer_locked: false }; });
}
export async function signOut() {
  return handle(() => { const who = currentUser(); if (who) audit('auth', `${actorLabel(who)} signed out`); setActor(null); return true; }, { fast: true });
}
export { applyMoment };

/** Look up a person by id (display names in lists, certifications, audit). */
export function personName(id: ID | 'system' | 'demo' | undefined | null): string {
  if (!id) return '—';
  if (id === 'system') return 'System';
  if (id === 'demo') return 'Demo';
  return getState().db.people.find((p) => p.id === id)?.short_name ?? id;
}
export async function getPerson(id: ID) {
  return handle(() => {
    const p = db().people.find((x) => x.id === id);
    if (!p) throw new ApiError(404, 'not_found', 'We could not find this person.');
    return p;
  }, { fast: true });
}
export async function searchPeople(q: string) {
  return handle(() => {
    const s = q.trim().toLowerCase();
    return db().people.filter((p) => !s || p.display_name.toLowerCase().includes(s) || (p.student_id ?? '').includes(s)).slice(0, 30);
  }, { fast: true });
}

// ───────────── Re-confirm code for 🔒 actions (DEC-60) ─────────────
/** Sends a 6-digit re-confirm code to the Demo inbox. */
export async function requestReconfirmCode() {
  return handle(() => {
    const user = currentUser();
    if (!user) throw new ApiError(401, 'signed_out', 'Please sign in again.');
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setExt('auth.reconfirm', { code, person_id: user.id, expires: Date.now() + 5 * 60_000 });
    sendEmail(user.display_name, 'Your eHalalan re-confirm code', `Use this code to confirm a sensitive action. It expires in 5 minutes.`, code);
    return { sent_to: user.display_name };
  }, { fast: true });
}
export async function reconfirm(input: { code: string }) {
  return handle(() => {
    const r = getExt<{ code: string; person_id: ID; expires: number } | null>('auth.reconfirm', null);
    const code = input.code.replace(/\s/g, '');
    if (!r || r.person_id !== currentUser()?.id || Date.now() > r.expires) throw new ApiError(422, 'code_expired', 'This code has expired. Send a new one.', { code: 'This code has expired. Send a new one.' });
    if (r.code !== code) throw new ApiError(422, 'code_wrong', "That code doesn't match. Check the Demo inbox and try again.", { code: "That code doesn't match." });
    setExt('auth.reconfirm', null);
    return true;
  }, { fast: true });
}

// ───────────── Site / Info (public) ─────────────
export interface SiteState {
  event: VotingEvent;
  elections: Election[];
  phase: Phase;
  clock: string;
  live_tally_on: boolean;
  pinned: NewsPost[];
  urgent: Array<{ id: ID; text: string }>;
  recovery_mode: boolean;
  paper_mode: boolean;
}
export async function getSiteState() {
  return handle((): SiteState => {
    const d = db();
    const ssc = d.elections.find((e) => e.id === 'el-ssc-2027')!;
    const urgent: SiteState['urgent'] = [];
    if (ssc.phase === 'voting') {
      const ev = activePauses(d.window_events);
      for (const e of ev) urgent.push({ id: e.id, text: pauseText(e) });
    }
    return {
      event: d.event, elections: d.elections, phase: ssc.phase, clock: nowIso(),
      live_tally_on: ssc.live_tally_enabled && !ssc.live_tally_paused,
      pinned: d.news.filter((n) => n.pinned && n.status === 'published'),
      urgent, recovery_mode: getState().scenarios.recovery_mode, paper_mode: ssc.mode === 'paper',
    };
  }, { fast: true });
}

function activePauses(events: VotingWindowEvent[]): VotingWindowEvent[] {
  const t = now().getTime();
  const pauses = events.filter((e) => e.type === 'paused' && Date.parse(e.at) <= t);
  return pauses.filter((p) => !events.some((e) => e.type === 'resumed' && e.scope === p.scope && Date.parse(e.at) > Date.parse(p.at) && Date.parse(e.at) <= t));
}
function pauseText(e: VotingWindowEvent): string {
  const where = e.scope === 'all' ? 'Voting' : e.scope === 'onsite' ? 'On-site voting' : `On-site voting at ${getState().db.colleges.find((c) => c.id === e.scope)?.name ?? 'a college'}`;
  const reason = e.reason?.trim().replace(/[.\s]+$/, '');
  // Don't repeat what the reason already says about online voting.
  const note = e.scope === 'all' ? ' Online and on-site voting will resume.' : /online voting/i.test(reason ?? '') ? '' : ' Online voting is not affected.';
  return `${where} is paused${reason ? ` · ${reason}` : ''}.${note}`;
}

export async function listColleges() { return handle((): College[] => db().colleges, { fast: true }); }

export async function listElections() {
  return handle((): Election[] => db().elections, { fast: true });
}
export async function getElection(id: ID) {
  return handle(() => {
    const d = db();
    const election = d.elections.find((e) => e.id === id);
    if (!election) throw new ApiError(404, 'not_found', 'We could not find this election.');
    const positions = d.positions.filter((p) => p.election_id === id).sort((a, b) => a.order - b.order);
    const college = election.scope_college_id ? d.colleges.find((c) => c.id === election.scope_college_id) ?? null : null;
    return { election, positions, college };
  });
}

export async function getSchedule() {
  return handle((): { event: SiteState['event']; milestones: Milestone[]; now: string } => {
    const ssc = db().elections.find((e) => e.id === 'el-ssc-2027')!;
    return { event: db().event, milestones: [...ssc.milestones].sort((a, b) => a.at.localeCompare(b.at)), now: nowIso() };
  });
}

export async function listNews(q: { category?: NewsPost['category']; search?: string } = {}) {
  return handle((): NewsPost[] => {
    if (getState().scenarios.empty_lists) return [];
    const s = (q.search ?? '').toLowerCase();
    return db().news
      .filter((n) => n.status === 'published' && (!q.category || n.category === q.category) && (!s || n.title.toLowerCase().includes(s)))
      .filter((n) => !n.published_at || Date.parse(n.published_at) <= now().getTime())
      .sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? ''));
  });
}
export async function getNews(slug: string) {
  return handle((): NewsPost => {
    const n = db().news.find((x) => x.slug === slug && x.status === 'published');
    if (!n) throw new ApiError(404, 'not_found', 'This post was not found or was taken down.');
    return n;
  });
}

// ───────────── Candidates and parties (public projection) ─────────────
export interface CandidateCard extends Candidate { party: Party | null; position: Position; election: Election; college: College | undefined }

function candidatesVisible(election: Election): boolean {
  // Official list is published Apr 9 → visible from Campaign on; archived elections always.
  return phaseIndex(election.phase) >= phaseIndex('campaign');
}
function toCard(c: Candidate): CandidateCard {
  const d = db();
  return {
    ...c,
    party: c.party_id ? d.parties.find((p) => p.id === c.party_id) ?? null : null,
    position: d.positions.find((p) => p.id === c.position_id)!,
    election: d.elections.find((e) => e.id === c.election_id)!,
    college: d.colleges.find((x) => x.id === c.college_id),
  };
}
export async function listCandidates(filter: { election_id?: ID; position_id?: ID; party_id?: ID | 'ind'; q?: string } = {}) {
  return handle((): CandidateCard[] => {
    if (getState().scenarios.empty_lists) return [];
    const d = db();
    const q = (filter.q ?? '').toLowerCase();
    return d.candidates
      .filter((c) => {
        const e = d.elections.find((x) => x.id === c.election_id);
        if (!e || !candidatesVisible(e)) return false;
        if (filter.election_id && c.election_id !== filter.election_id) return false;
        if (filter.position_id && c.position_id !== filter.position_id) return false;
        if (filter.party_id === 'ind' && c.party_id) return false;
        if (filter.party_id && filter.party_id !== 'ind' && c.party_id !== filter.party_id) return false;
        if (q && !c.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.surname.localeCompare(b.surname)) // DEC-28 alphabetical by surname
      .map(toCard);
  });
}
export async function getCandidate(id: ID) {
  return handle((): CandidateCard => {
    const c = db().candidates.find((x) => x.id === id);
    if (!c) throw new ApiError(404, 'not_found', 'We could not find this candidate.');
    return toCard(c);
  });
}
export async function listParties() {
  return handle((): Party[] => db().parties.filter((p) => p.status !== 'draft'));
}
export async function getParty(id: ID) {
  return handle(() => {
    const d = db();
    const party = d.parties.find((p) => p.id === id);
    if (!party) throw new ApiError(404, 'not_found', 'We could not find this party.');
    const candidates = d.candidates.filter((c) => c.party_id === id && candidatesVisible(d.elections.find((e) => e.id === c.election_id)!)).map(toCard);
    const reps = d.people.filter((p) => party.rep_ids.includes(p.id));
    const watchers = d.people.filter((p) => party.watcher_ids.includes(p.id));
    return { party, candidates, reps, watchers };
  });
}

// ───────────── Turnout, timeline, results (public) ─────────────
export async function getTurnout() {
  return handle((): { turnout: TurnoutSnapshot | null; colleges: College[]; window_events: VotingWindowEvent[]; phase: Phase; updated_at: string } => {
    const d = db();
    const ssc = d.elections.find((e) => e.id === 'el-ssc-2027')!;
    const t = now().getTime();
    return {
      turnout: getState().turnout, colleges: d.colleges, phase: ssc.phase, updated_at: nowIso(),
      window_events: phaseIndex(ssc.phase) >= phaseIndex('voting') ? d.window_events.filter((e) => Date.parse(e.at) <= t) : [],
    };
  });
}
export async function getTimeline() {
  return handle((): TimelineEntry[] => {
    const t = now().getTime();
    return db().timeline.filter((e) => Date.parse(e.at) <= t).sort((a, b) => a.at.localeCompare(b.at));
  });
}
/** Published (certified) results for an election. 404 until published. */
export async function getResults(electionId: ID, version?: number) {
  return handle(() => {
    const d = db();
    const versions = releaseDue(d.results.filter((r) => r.election_id === electionId), now().getTime()).sort((a, b) => b.version - a.version);
    const published = versions.filter((r) => r.status === 'published' || r.status === 'superseded');
    const current = version ? published.find((r) => r.version === version) : published.find((r) => r.status === 'published');
    if (!current) throw new ApiError(404, 'not_published', 'Results are not published yet. Certified results appear here after ELECOM publishes them.');
    const election = d.elections.find((e) => e.id === electionId)!;
    const positions = d.positions.filter((p) => p.election_id === electionId).sort((a, b) => a.order - b.order);
    const candidates = d.candidates.filter((c) => c.election_id === electionId).map(toCard);
    // The 24-hour protest window runs from the first publication; a corrected version doesn't restart it here.
    const first = published.map((r) => r.published_at).filter(Boolean).sort()[0];
    const protest_closes = first ? toManilaIso(new Date(Date.parse(first) + 24 * 3600_000)) : null;
    // Turnout of the previous SSC election, for the comparison on the 2027 results.
    const before = electionId === 'el-ssc-2027' ? d.results.find((r) => r.election_id === 'el-ssc-2026' && r.status === 'published') : undefined;
    const previous_turnout = before ? { year: '2026', ...before.turnout } : null;
    return { result: current as ResultVersion, versions: published, election, positions, candidates, colleges: d.colleges, protest_closes, previous_turnout };
  });
}

// ───────────── My status (student) ─────────────
export interface MyStatus {
  person: Person;
  voter: Voter | null;
  activation: ActivationRequest | null;
  participations: Participation[];
  ballots: Election[];
  application: Application | null;
  party: Party | null;
  phase: Phase;
}
export async function getMyStatus() {
  return handle((): MyStatus => {
    const me = requireStudent();
    const d = db();
    const voter = d.voters.find((v) => v.student_id === me.student_id) ?? null;
    const reqs = d.activation_requests.filter((r) => r.student_id === me.student_id).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const activation = reqs.find((r) => r.status === 'pending') ?? reqs[0] ?? null;
    const ssc = d.elections.find((e) => e.id === 'el-ssc-2027')!;
    return {
      person: me, voter, activation,
      participations: d.participations.filter((p) => p.student_id === me.student_id),
      ballots: ballotsFor(d, me.college_id),
      application: d.applications.find((a) => a.person_id === me.id && a.election_id.endsWith('2027')) ?? null,
      party: me.party_id ? d.parties.find((p) => p.id === me.party_id) ?? null : null,
      phase: ssc.phase,
    };
  });
}

/** Permissions of the current user (for showing/hiding buttons; the API still enforces). */
export function getMyPermissions(): Permissions { return currentPermissions(); }

// ───────────── Console context (sidebar, election switcher) ─────────────
/** The election the staff console is focused on (sidebar switcher). Default SSC 2027. */
export function useConsoleElection(): { election_id: ID; elections: Election[] } {
  const id = useStore((s) => (s.ext['console.election_id'] as ID | undefined) ?? 'el-ssc-2027');
  const elections = useStore((s) => s.db.elections);
  return { election_id: id, elections };
}
export function setConsoleElection(id: ID): void { setExt('console.election_id', id); }

/** Sidebar count badges, scoped to the current user's college when they have one. */
export function getConsoleCounts(): { candidacy: number; registry: number; records: number } {
  const d = db();
  const p = currentPermissions();
  const toScreen = d.applications.filter((a) => (a.status === 'filed' || a.status === 'under_review') && (!p.college_id || d.positions.find((x) => x.id === a.position_id)?.college_id === p.college_id || d.elections.find((e) => e.id === a.election_id)?.scope_college_id === p.college_id)).length;
  const reg = p.college_id ? d.registration_by_college.find((r) => r.college_id === p.college_id) : null;
  // college staff: waiting at their desk; university staff: registrations needing attention across colleges
  const waiting = reg ? reg.waiting : d.registration_by_college.reduce((s, r) => s + r.needs_attention, 0);
  const records = d.cases.filter((c) => c.step !== 'closed').length;
  return { candidacy: toScreen, registry: phaseIndex(d.elections.find((e) => e.id === 'el-ssc-2027')!.phase) >= phaseIndex('voting') ? 0 : waiting, records };
}

/** Officer tablet context (header). */
export function getOfficerContext(): { polling_place: string; kiosks: string[]; checkins_today: number } {
  return db().officer_today;
}

// One in-memory store created from a deep copy of the seed. Not persisted, except the Demo bar's
// chosen person, moment and scenarios (sessionStorage). Screens never import this directly:
// they use mock/api (data) and the useSession / useStore hooks only for re-rendering.
import { useSyncExternalStore } from 'react';
import { seed } from '@/data/seed';
import type { SeedData, TurnoutSnapshot, PhaseSnapshot, ID } from '@/data/types';
import { DEFAULT_SCENARIOS, type ScenarioKey } from './scenarios';

export interface Session {
  actor_id: ID | null;           // null = Visitor (signed out)
  snapshot_id: ID;               // current Demo moment
  clock: string;                 // demo clock at the moment it was set (ISO, +08:00)
  clock_set_at: number;          // Date.now() when the clock was set; the clock runs from there
  officer_locked: boolean;       // officer tablet screen lock
}

export interface AppState {
  db: SeedData;
  turnout: TurnoutSnapshot | null;   // current turnout for this moment (null before voting)
  session: Session;
  scenarios: Record<ScenarioKey, boolean>;
  /** Area-specific extra state. Key it by area, e.g. ext['voting.unlock_request']. Use getExt/setExt in mock/core. */
  ext: Record<string, unknown>;
  version: number;                   // bumps on every change (for subscribers)
}

const SS_KEY = 'ehalalan-demo';
const DEFAULT_SNAPSHOT = 'snap-campaign';

function deepCopy<T>(v: T): T { return JSON.parse(JSON.stringify(v)) as T; }

function scaleTurnout(t: TurnoutSnapshot, f: number): TurnoutSnapshot {
  const r = (n: number) => Math.round(n * f);
  return {
    ...t,
    voted: r(t.voted), ballots_in_box: r(t.ballots_in_box),
    by_college: t.by_college.map((c) => ({ ...c, voted: r(c.voted) })),
    by_channel: { online: r(t.by_channel.online), onsite: r(t.by_channel.onsite) },
    by_hour: t.by_hour.map((h) => ({ ...h, voted: r(h.voted) })),
    by_year: t.by_year.map((y) => ({ ...y, voted: r(y.voted) })),
  };
}

/** Build the db + turnout for a moment: fresh seed, then the snapshot overrides. */
export function buildMoment(snapshotId: ID): { db: SeedData; turnout: TurnoutSnapshot | null; snap: PhaseSnapshot } {
  const db = deepCopy(seed);
  const snap = db.phase_snapshots.find((s) => s.id === snapshotId) ?? db.phase_snapshots.find((s) => s.id === DEFAULT_SNAPSHOT)!;
  const order = ['setup', 'preparation', 'screening', 'campaign', 'voting', 'counting', 'results', 'archived'];
  const phaseIdx = order.indexOf(snap.phase);

  // phase applies to every election in the 2027 event
  for (const e of db.elections) if (db.event.election_ids.includes(e.id)) e.phase = snap.phase;

  // registration overrides (voter rows); not_started hides that student's activation requests
  for (const [sid, st] of Object.entries(snap.activation_overrides ?? {})) {
    for (const v of db.voters) if (v.student_id === sid) { v.activation_status = st; if (st !== 'needs_attention') delete v.attention_reason; }
    if (st === 'not_started') db.activation_requests = db.activation_requests.filter((r) => r.student_id !== sid);
    if (st === 'approved') for (const r of db.activation_requests) if (r.student_id === sid) r.status = r.id.endsWith('-dup') ? 'cancelled' : 'approved';
  }

  // applications: null = doesn't exist yet
  for (const [id, patch] of Object.entries(snap.application_overrides ?? {})) {
    if (patch === null) db.applications = db.applications.filter((a) => a.id !== id);
    else db.applications = db.applications.map((a) => (a.id === id ? { ...a, ...patch } : a));
  }
  for (const [id, patch] of Object.entries(snap.party_overrides ?? {})) {
    db.parties = db.parties.map((p) => (p.id === id ? { ...p, ...patch } : p));
  }
  if (snap.readiness_done) for (const r of db.readiness) r.done = snap.readiness_done.includes(r.key);
  const locked = db.readiness.find((r) => r.key === 'ballot_locked')?.done ?? false;
  for (const e of db.elections) if (db.event.election_ids.includes(e.id)) e.ballot_locked = locked || phaseIdx >= 4;

  // turnout
  let turnout: TurnoutSnapshot | null = null;
  if (snap.turnout) {
    const m = snap.turnout.match(/^(turnout_voting|turnout_final)(?:_scaled_([\d.]+))?$/);
    if (m) { const base = db[m[1] as 'turnout_voting' | 'turnout_final']; turnout = m[2] ? scaleTurnout(base, Number(m[2])) : base; }
  }

  // results for 2027: hidden (draft) before counting; status from the snapshot otherwise
  for (const r of db.results) {
    if (!db.event.election_ids.includes(r.election_id)) continue;
    const st = phaseIdx < 5 ? 'draft' : (snap.results_status ?? 'ready');
    r.status = st;
    if (st !== 'published') { r.published_at = undefined; r.publish_at = undefined; r.certifications = []; }
  }

  // Lea's participations exist only when the moment says she voted
  if (!snap.lea_voted) db.participations = db.participations.filter((p) => p.student_id !== '21-1-04834');

  return { db, turnout, snap };
}

function loadSession(): { actor_id: ID | null; snapshot_id: ID; scenarios?: Record<ScenarioKey, boolean> } {
  try {
    const raw = sessionStorage.getItem(SS_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return { actor_id: null, snapshot_id: DEFAULT_SNAPSHOT };
}

function initialState(): AppState {
  const saved = loadSession();
  const { db, turnout, snap } = buildMoment(saved.snapshot_id);
  return {
    db, turnout,
    session: { actor_id: saved.actor_id, snapshot_id: snap.id, clock: snap.clock, clock_set_at: Date.now(), officer_locked: false },
    scenarios: { ...DEFAULT_SCENARIOS, ...(saved.scenarios ?? {}) },
    ext: {},
    version: 0,
  };
}

let state: AppState = initialState();
const listeners = new Set<() => void>();

function persist() {
  try {
    sessionStorage.setItem(SS_KEY, JSON.stringify({ actor_id: state.session.actor_id, snapshot_id: state.session.snapshot_id, scenarios: state.scenarios }));
  } catch { /* ignore */ }
}

export function getState(): AppState { return state; }

/** Mutate a draft copy of the state. Always produces a new top-level object so React re-renders. */
export function setState(fn: (draft: AppState) => void): void {
  const draft: AppState = { ...state, db: { ...state.db }, session: { ...state.session }, scenarios: { ...state.scenarios }, ext: { ...state.ext } };
  fn(draft);
  draft.version = state.version + 1;
  state = draft;
  persist();
  listeners.forEach((l) => l());
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Jump to a Demo moment: reset the store to the seed, then apply that snapshot. Keeps the actor and scenarios. */
export function applyMoment(snapshotId: ID): void {
  const { db, turnout, snap } = buildMoment(snapshotId);
  setState((d) => {
    d.db = db; d.turnout = turnout; d.ext = {};
    d.session = { ...d.session, snapshot_id: snap.id, clock: snap.clock, clock_set_at: Date.now(), officer_locked: false };
  });
}

/** Reset demo: default moment, Visitor, default scenarios. */
export function reset(): void {
  const { db, turnout, snap } = buildMoment(DEFAULT_SNAPSHOT);
  setState((d) => {
    d.db = db; d.turnout = turnout; d.ext = {};
    d.scenarios = { ...DEFAULT_SCENARIOS };
    d.session = { actor_id: null, snapshot_id: snap.id, clock: snap.clock, clock_set_at: Date.now(), officer_locked: false };
  });
}

/** Re-render when the store changes. Keep selectors cheap; return primitives or stable references. */
export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state), () => selector(state));
}

/** Bumps whenever anything changes. Pass it as a dependency to useApi so screens reload after writes. */
export function useStoreVersion(): number {
  return useStore((s) => s.version);
}

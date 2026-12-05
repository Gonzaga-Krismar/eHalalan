// mock/api/tally.ts: counting, checks, certification, publishing, ties, versions (TAL-01…08).
// Counts stay sealed until the Counting phase (domain-rules §8). Staff screens never see live-tally label mappings.
import { getState } from '../store';
import {
  handle, ApiError, db, mutateDb, requirePerm, currentUser, currentPermissions, audit, sendEmail, actorLabel, now, nowIso, getExt, setExt,
  scenario, nextId, toManilaIso,
} from '../core';
import { phaseIndex, permissionsOf, hasPerm } from '../rules';
import type {
  Case, College, Election, NewsPost, Party, Person, Phase, Position, PositionResult, ResultVersion, TieMethod, TurnoutSnapshot, VotingWindowEvent, ID,
} from '@/data/types';

const REQUIRED_DEFAULT = 2;
const fmt = (n: number) => n.toLocaleString('en-US');

// ───────────── helpers ─────────────
function elecOf(id: ID): Election {
  const e = db().elections.find((x) => x.id === id);
  if (!e) throw new ApiError(404, 'not_found', 'We could not find this election.');
  return e;
}
function requireCounting(e: Election) {
  if (phaseIndex(e.phase) < phaseIndex('counting')) throw new ApiError(423, 'sealed', 'Counts are sealed until voting closes.');
}
/** The version being worked on: published/superseded history aside, the highest non-superseded version. */
function currentVersion(electionId: ID): ResultVersion | undefined {
  return db().results.filter((r) => r.election_id === electionId && r.status !== 'superseded').sort((a, b) => b.version - a.version)[0];
}

export interface CheckRow { key: string; label: string; passed: boolean; detail?: string; flag?: boolean; link?: string }

/** Reconciliation checks for a 2027 election, derived from the seed turnout and the scenario switches. */
function computeChecks(e: Election, v: ResultVersion): CheckRow[] {
  if (e.id === 'el-ssc-2026') return v.checks;
  const t = db().turnout_final;
  const rows: CheckRow[] = [];
  const mismatch = scenario('count_mismatch');
  if (e.scope_college_id) {
    const c = t.by_college.find((x) => x.college_id === e.scope_college_id)!;
    const ballots = mismatch && e.scope_college_id === 'col-f' ? c.voted - 3 : c.voted;
    const ok = ballots === c.voted;
    rows.push({ key: 'participation_matches', label: 'Voters recorded match ballots', passed: ok, detail: ok ? `${fmt(c.voted)} = ${fmt(ballots)}` : `${fmt(c.voted)} participation records ≠ ${fmt(ballots)} ballots · ${fmt(c.voted - ballots)} missing` });
  } else {
    rows.push({ key: 'participation_matches', label: 'Voters recorded match ballots', passed: true, detail: `${fmt(t.voted)} = ${fmt(t.ballots_in_box)}` });
    rows.push({ key: 'per_college', label: 'Every college matches', passed: true, detail: `${t.by_college.length} of ${t.by_college.length} colleges` });
  }
  rows.push({ key: 'valid_ballots', label: 'Every ballot is valid', passed: true, detail: '0 invalid' });
  const ties = v.positions.filter((p) => p.tie);
  const open = ties.filter((p) => !p.tie?.resolved);
  rows.push({
    key: 'ties', label: 'Ties flagged', passed: true, flag: open.length > 0, link: '/console/tally/ties',
    detail: ties.length === 0 ? 'No ties' : open.length ? `${open.length} tie · College C councilor · ${methodLabel(e.tie_method)}` : `${ties.length} tie resolved · ${methodLabel(e.tie_method)}`,
  });
  return rows;
}
export function methodLabel(m: TieMethod): string {
  return { elecom_decides: 'ELECOM decides', draw_lots: 'Drawing of lots', run_off: 'Run-off vote' }[m];
}

/** Version with live checks and the scheduled → published display rule applied. Pure. */
function effective(e: Election, v: ResultVersion): ResultVersion {
  let r: ResultVersion = v;
  if (['draft', 'ready', 'checks_failed'].includes(v.status) && phaseIndex(e.phase) >= phaseIndex('counting')) {
    const checks = computeChecks(e, v);
    r = { ...v, checks, status: checks.every((c) => c.passed) ? 'ready' : 'checks_failed' };
  }
  if (r.status === 'scheduled' && r.publish_at && Date.parse(r.publish_at) <= now().getTime()) {
    r = { ...r, status: 'published', published_at: r.publish_at };
  }
  return r;
}

function required(e: Election): number { return e.certify_approvals_required || REQUIRED_DEFAULT; }

export interface Named { id: ID; name: string; title: string }
function named(id: ID): Named {
  const p = db().people.find((x) => x.id === id);
  return { id, name: p?.display_name ?? 'Staff member', title: p?.title ?? '' };
}
/** People whose role lets them certify or publish this election. Used to say who can act next. */
function holdersOf(s: 'certify' | 'publish', e: Election): Named[] {
  const d = db();
  return d.people.filter((p) => {
    const perms = permissionsOf(p, d.roles);
    return perms.sensitive.includes(s) && hasPerm(perms, 'tally', 'approve') && !perms.is_watcher && (!perms.college_id || perms.college_id === e.scope_college_id);
  }).map((p) => named(p.id));
}
function iMay(s: 'certify' | 'publish'): boolean {
  const perms = currentPermissions();
  return perms.sensitive.includes(s) && hasPerm(perms, 'tally', 'approve') && !perms.is_watcher;
}
function approvalsOf(v: ResultVersion) { return v.certifications.map((c) => ({ ...named(c.by), by: c.by, at: c.at })); }
function checkIncident(electionId: ID): Case | undefined {
  return db().cases.find((c) => c.type === 'incident' && c.election_id === electionId && c.description.startsWith('Count check failed'));
}
/** A failed check always has an incident (BR-73). Opens it once; later calls do nothing. */
function openCheckIncident(e: Election, failed: CheckRow[], me: Person) {
  if (!failed.length || checkIncident(e.id)) return;
  const n = db().cases.length + 5;
  const c: Case = {
    id: nextId('case'), reference: `CASE-2027-${String(n).padStart(3, '0')}`, type: 'incident', election_id: e.id, filed_by: me.id, step: 'received',
    description: `Count check failed: ${failed[0].detail ?? failed[0].label}. Certification is blocked until the records are reconciled.`,
    created_at: nowIso(),
  };
  mutateDb((d) => { d.cases = [...d.cases, c]; });
  audit('tally', `System blocked certification of ${e.short_name} results · ${failed[0].detail} · incident ${c.reference} opened`, e.id);
}

function watchersPresent() {
  const d = db();
  const ids = d.roles.find((r) => r.id === 'role-watcher')?.holder_ids ?? [];
  return ids.map((id) => d.people.find((p) => p.id === id)).filter((p): p is Person => !!p).map((p) => ({
    id: p.id, name: p.display_name, party_id: p.party_id ?? null,
    party_name: d.parties.find((x) => x.id === p.party_id)?.name ?? 'Party',
  }));
}

export interface CanvassCandidate { id: ID; name: string; party_id: ID | null; party_name: string | null }
export interface CanvassRow {
  position: Position; result: PositionResult;
  rows: Array<{ candidate: CanvassCandidate | null; kind: 'candidate' | 'blank' | 'yes' | 'no'; votes: number; pct: number; winner: boolean }>;
  winner_name: string | null;
}
function buildCanvass(e: Election, v: ResultVersion) {
  const d = db();
  const positions = d.positions.filter((p) => p.election_id === e.id).sort((a, b) => a.order - b.order);
  const cands = new Map<ID, CanvassCandidate>();
  for (const c of d.candidates.filter((x) => x.election_id === e.id)) {
    const party: Party | undefined = d.parties.find((p) => p.id === c.party_id);
    cands.set(c.id, { id: c.id, name: c.name, party_id: c.party_id, party_name: party?.name ?? null });
  }
  const out: CanvassRow[] = [];
  for (const pos of positions) {
    const result = v.positions.find((p) => p.position_id === pos.id);
    if (!result) continue;
    const rows = result.rows.map((r) => ({
      candidate: cands.get(r.candidate_id as ID) ?? null,
      kind: (['blank', 'yes', 'no'].includes(r.candidate_id) ? r.candidate_id : 'candidate') as 'candidate' | 'blank' | 'yes' | 'no',
      votes: r.votes, pct: r.pct, winner: r.winner,
    }));
    const w = rows.find((r) => r.winner)?.candidate?.name ?? null;
    out.push({ position: pos, result, rows, winner_name: w });
  }
  return out;
}

// ───────────── TAL-01 turnout monitor ─────────────
export async function getTurnoutMonitor() {
  return handle((): { turnout: TurnoutSnapshot | null; colleges: College[]; window_events: VotingWindowEvent[]; phase: Phase; updated_at: string; voting_starts: string; election_id: ID } => {
    requirePerm('tally', 'view'); // watchers hold tally·view; this endpoint returns turnout only
    const d = db();
    const ssc = d.elections.find((e) => e.id === 'el-ssc-2027')!;
    const t = now().getTime();
    const voting = ssc.milestones.find((m) => m.key === 'voting')?.at ?? '2027-04-29T08:00:00+08:00';
    return {
      turnout: phaseIndex(ssc.phase) >= phaseIndex('voting') ? getState().turnout : null,
      colleges: d.colleges, phase: ssc.phase, updated_at: nowIso(), voting_starts: voting, election_id: ssc.id,
      window_events: phaseIndex(ssc.phase) >= phaseIndex('voting') ? d.window_events.filter((x) => Date.parse(x.at) <= t) : [],
    };
  });
}

// ───────────── TAL-02/03/04 overview, checks, canvass ─────────────
export async function getTallyOverview(electionId: ID) {
  return handle(() => {
    requirePerm('tally', 'view');
    const e = elecOf(electionId);
    const raw = currentVersion(electionId);
    const counting = phaseIndex(e.phase) >= phaseIndex('counting');
    const version = raw && counting ? effective(e, raw) : null;
    const collegeName = e.scope_college_id ? db().colleges.find((c) => c.id === e.scope_college_id)?.name ?? null : null;
    const publish_at = e.milestones.find((m) => m.key === 'results_publish')?.at ?? null;
    const protest_closes = e.milestones.find((m) => m.key === 'protest_closes')?.at ?? null;
    const incident = checkIncident(electionId);
    const approvals = version ? approvalsOf(version) : [];
    const scheduled = raw ? getExt<{ by: ID; at: string } | null>(`tally.scheduled.${raw.id}`, null) : null;
    return {
      election: e, phase: e.phase, counting, version, required: required(e), college_name: collegeName,
      default_publish_at: publish_at, protest_closes, incident_id: incident?.id ?? null, incident_ref: incident?.reference ?? null,
      voting_closes: e.milestones.find((m) => m.key === 'voting') ? '2027-04-29T17:00:00+08:00' : null,
      approvals, eligible_next: holdersOf('certify', e).filter((p) => !approvals.some((a) => a.by === p.id)),
      publishers: holdersOf('publish', e), can_publish: iMay('publish'), can_certify_role: iMay('certify'),
      scheduled_by: version?.status === 'scheduled' && scheduled ? named(scheduled.by).name : null,
    };
  });
}

/** Make sure a failed count has its incident. Safe to call every time the checks are shown. */
export async function recordFailedChecks(electionId: ID) {
  return handle(() => {
    const me = requirePerm('tally', 'manage');
    const e = elecOf(electionId);
    const v = currentVersion(electionId);
    if (!v || phaseIndex(e.phase) < phaseIndex('counting')) return null;
    const ev = effective(e, v);
    if (ev.status !== 'checks_failed') return null;
    openCheckIncident(e, ev.checks.filter((c) => !c.passed), me);
    return checkIncident(electionId)?.reference ?? null;
  }, { fast: true });
}

/** Run the reconciliation checks. A failed check blocks certification; there is no override (BR-73). */
export async function runChecks(electionId: ID) {
  return handle(() => {
    const me = requirePerm('tally', 'manage');
    const e = elecOf(electionId);
    requireCounting(e);
    const v = currentVersion(electionId);
    if (!v) throw new ApiError(404, 'not_found', 'No count exists for this election yet.');
    const ev = effective(e, v);
    if (['draft', 'ready', 'checks_failed'].includes(v.status)) {
      mutateDb((d) => { d.results = d.results.map((r) => (r.id === v.id ? { ...r, checks: ev.checks, status: ev.status } : r)); });
      const failed = ev.checks.filter((c) => !c.passed);
      if (failed.length) {
        openCheckIncident(e, failed, me);
      } else {
        audit('tally', `${actorLabel(me)} re-ran the checks for ${e.short_name} · ${ev.checks.length} of ${ev.checks.length} passed`, electionId);
      }
    }
    return { election: e, checks: ev.checks, status: ev.status, passed: ev.checks.every((c) => c.passed) };
  });
}

export async function getCanvass(electionId: ID) {
  return handle(() => {
    requirePerm('tally', 'view');
    const e = elecOf(electionId);
    requireCounting(e); // 423 "Counts are sealed until voting closes."
    const v = currentVersion(electionId);
    if (!v) throw new ApiError(404, 'not_found', 'No count exists for this election yet.');
    const ev = effective(e, v);
    return { election: e, version: ev, positions: buildCanvass(e, ev), turnout: ev.turnout };
  });
}

// ───────────── TAL-03 certify ─────────────
export async function getCertifyView(electionId: ID) {
  return handle(() => {
    requirePerm('tally', 'view'); // staff and party watchers (read-only witness view)
    const e = elecOf(electionId);
    requireCounting(e);
    const v = currentVersion(electionId);
    if (!v) throw new ApiError(404, 'not_found', 'No count exists for this election yet.');
    const ev = effective(e, v);
    const me = currentUser();
    const perms = currentPermissions();
    const req = required(e);
    const d = db();
    const approvals = approvalsOf(ev);
    const done = ev.certifications.length;
    const mine = !!me && ev.certifications.some((c) => c.by === me.id);
    const canAct = iMay('certify');
    const incident = checkIncident(electionId);
    return {
      election: e, version: ev, positions: buildCanvass(e, ev), approvals, required: req, done,
      eligible_next: holdersOf('certify', e).filter((p) => !approvals.some((a) => a.by === p.id)),
      can_publish: iMay('publish'), publishers: holdersOf('publish', e),
      incident_id: incident && hasPerm(perms, 'records', 'view') ? incident.id : null,
      watchers: watchersPresent(),
      me: me ? { id: me.id, name: me.display_name, title: me.title ?? '' } : null,
      is_witness: perms.is_watcher && !canAct,
      can_certify: canAct && !mine && done < req && ev.status === 'ready',
      already_certified: mine,
      blocked: ev.status === 'checks_failed', incident_ref: incident?.reference ?? null,
      all_certified: done >= req || ['certified', 'scheduled', 'published'].includes(ev.status),
    };
  });
}

/** 🔒 Certify as one of N approvers. The same person cannot certify twice. */
export async function certify(electionId: ID) {
  return handle(() => {
    const me = requirePerm('tally', 'approve', { sensitive: 'certify' });
    const e = elecOf(electionId);
    requireCounting(e);
    const v0 = currentVersion(electionId);
    if (!v0) throw new ApiError(404, 'not_found', 'No count exists for this election yet.');
    const v = effective(e, v0);
    if (v.status === 'checks_failed') throw new ApiError(409, 'checks_failed', 'Checks failed, so this count cannot be certified. There is no override.');
    if (v.status !== 'ready') throw new ApiError(409, 'not_ready', 'These results are already certified.');
    if (v.certifications.some((c) => c.by === me.id)) throw new ApiError(409, 'already_certified', 'You already certified. A different approver must certify next.');
    const watchers = watchersPresent();
    const cert = { by: me.id, at: nowIso(), watchers_present: watchers.map((w) => w.id) };
    const certs = [...v.certifications, cert];
    const req = required(e);
    const status: ResultVersion['status'] = certs.length >= req ? 'certified' : 'ready';
    mutateDb((d) => { d.results = d.results.map((r) => (r.id === v0.id ? { ...r, checks: v.checks, certifications: certs, status } : r)); });
    audit('tally', `${actorLabel(me)} certified ${e.short_name} results · ${certs.length} of ${req} · watchers present: ${watchers.length}`, electionId);
    for (const w of watchers) sendEmail(`${w.name.split(' ')[0]}•••`, `${e.short_name} results certification ${certs.length} of ${req}`, `${actorLabel(me)} certified the ${e.short_name} results. ${status === 'certified' ? 'Both approvals are in. Results are not public yet.' : 'One more approver is needed.'}`);
    return { done: certs.length, required: req, status, at: cert.at };
  });
}

// ───────────── TAL-04 publish ─────────────
export async function publish(input: { election_id: ID; at?: string }) {
  return handle(() => {
    const me = requirePerm('tally', 'approve', { sensitive: 'publish' });
    const e = elecOf(input.election_id);
    const v0 = currentVersion(input.election_id);
    if (!v0 || !['certified', 'scheduled'].includes(effective(e, v0).status)) throw new ApiError(409, 'not_certified', 'Both approvers must certify before results can be published.');
    const when = input.at ? Date.parse(input.at) : NaN;
    const later = !isNaN(when) && when > now().getTime() + 30_000;
    const stamp = nowIso();
    if (later) {
      mutateDb((d) => { d.results = d.results.map((r) => (r.id === v0.id ? { ...r, status: 'scheduled', publish_at: input.at } : r)); });
      setExt(`tally.scheduled.${v0.id}`, { by: me.id, at: stamp });
      audit('tally', `${actorLabel(me)} scheduled publication of ${e.short_name} results for ${new Date(when).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' })}`, input.election_id);
      return { status: 'scheduled' as const, at: input.at! };
    }
    mutateDb((d) => {
      d.results = d.results.map((r) => (r.id === v0.id ? { ...r, status: 'published', published_at: stamp, publish_at: r.publish_at ?? stamp } : r));
      const post: NewsPost = {
        id: nextId('news'), slug: `${e.short_name.toLowerCase()}-results-${Date.now()}`, title: `${e.name.replace(' General Election', '')} results are out`, category: 'results', election_id: e.id,
        excerpt: 'Certified results are now public. The protest window is open for 24 hours.', body: 'Certified results are now public. Anyone may file a protest within 24 hours.',
        pinned: false, status: 'published', published_at: stamp, author_id: me.id,
      };
      d.news = [post, ...d.news];
      // the protest window is 24 hours from publication, so Home and the staff pages show the same closing time
      const closes = toManilaIso(new Date(Date.parse(stamp) + 24 * 3600_000));
      d.elections = d.elections.map((x) => (x.id === e.id ? { ...x, milestones: x.milestones.map((m) => (m.key === 'protest_closes' ? { ...m, at: closes } : m)) } : x));
    });
    audit('tally', `${actorLabel(me)} published ${e.short_name} results · protest window open for 24 hours`, input.election_id);
    return { status: 'published' as const, at: stamp };
  });
}

export async function cancelSchedule(electionId: ID) {
  return handle(() => {
    const me = requirePerm('tally', 'approve', { sensitive: 'publish' });
    const v = currentVersion(electionId);
    if (!v || v.status !== 'scheduled') throw new ApiError(409, 'not_scheduled', 'Nothing is scheduled.');
    mutateDb((d) => { d.results = d.results.map((r) => (r.id === v.id ? { ...r, status: 'certified', publish_at: undefined } : r)); });
    audit('tally', `${actorLabel(me)} cancelled the scheduled publication of ${elecOf(electionId).short_name} results`, electionId);
    return true;
  });
}

// ───────────── TAL-05 ties ─────────────
export async function listTies() {
  return handle(() => {
    requirePerm('tally', 'manage');
    if (scenario('empty_lists')) return [];
    const d = db();
    const out: Array<{ election: Election; position: Position; candidates: CanvassCandidate[]; votes: number; method: TieMethod; resolved: NonNullable<NonNullable<PositionResult['tie']>['resolved']> | null; winner_name: string | null }> = [];
    for (const e of d.elections.filter((x) => d.event.election_ids.includes(x.id) && phaseIndex(x.phase) >= phaseIndex('counting'))) {
      const v = currentVersion(e.id);
      if (!v) continue;
      for (const c of buildCanvass(e, v)) {
        if (!c.result.tie) continue;
        const cands = c.result.tie.candidate_ids.map((id) => c.rows.find((r) => r.candidate?.id === id)?.candidate).filter((x): x is CanvassCandidate => !!x);
        const res = c.result.tie.resolved ?? null;
        out.push({ election: e, position: c.position, candidates: cands, votes: c.result.rows[0]?.votes ?? 0, method: e.tie_method, resolved: res, winner_name: res ? cands.find((x) => x.id === res.winner_id)?.name ?? null : null });
      }
    }
    return out;
  });
}

export async function recordTieResolution(input: { election_id: ID; position_id: ID; winner_id: ID; on: string; note: string }) {
  return handle(() => {
    const me = requirePerm('tally', 'manage');
    const e = elecOf(input.election_id);
    const v = currentVersion(input.election_id);
    const pr = v?.positions.find((p) => p.position_id === input.position_id);
    if (!v || !pr?.tie) throw new ApiError(404, 'not_found', 'We could not find this tie.');
    const fields: Record<string, string> = {};
    if (!input.winner_id) fields.winner = 'Choose the winner.';
    if (!input.on) fields.on = 'Enter the date it was decided.';
    if (!input.note.trim()) fields.note = 'Add a short note about how it was decided.';
    if (Object.keys(fields).length) throw new ApiError(422, 'invalid', 'Please fix the highlighted fields.', fields);
    const resolved = { method: e.tie_method, on: input.on, winner_id: input.winner_id, note: input.note.trim() };
    mutateDb((d) => {
      d.results = d.results.map((r) => (r.id !== v.id ? r : {
        ...r,
        positions: r.positions.map((p) => (p.position_id !== input.position_id ? p : {
          ...p, tie: { ...p.tie!, resolved }, rows: p.rows.map((row) => ({ ...row, winner: row.candidate_id === input.winner_id })),
        })),
      }));
    });
    audit('tally', `${actorLabel(me)} recorded the tie resolution for ${db().positions.find((p) => p.id === input.position_id)?.name} · ${methodLabel(e.tie_method)} on ${input.on}`, input.election_id);
    return resolved;
  });
}

// ───────────── TAL-06 versions ─────────────
export async function listResultVersions(electionId: ID) {
  return handle(() => {
    requirePerm('tally', 'view');
    const e = elecOf(electionId);
    const all = db().results.filter((r) => r.election_id === electionId).sort((a, b) => b.version - a.version);
    const versions = all.map((v, i) => ({
      ...v,
      reason: v.status === 'superseded' ? v.superseded_reason ?? 'Replaced by a corrected version.'
        : (all[i + 1]?.superseded_reason ?? (v.version === 1 ? 'First count, certified by two approvers.' : 'Corrected version.')),
    }));
    return {
      election: e, versions, can_correct: versions.some((v) => v.status === 'published'),
      can_publish: iMay('publish'), publishers: holdersOf('publish', e), counting: phaseIndex(e.phase) >= phaseIndex('counting'),
    };
  });
}

export async function publishCorrection(input: { election_id: ID; reason: string }) {
  return handle(() => {
    const me = requirePerm('tally', 'approve', { sensitive: 'publish' });
    const e = elecOf(input.election_id);
    const cur = db().results.filter((r) => r.election_id === e.id && r.status === 'published').sort((a, b) => b.version - a.version)[0];
    if (!cur) throw new ApiError(409, 'not_published', 'Only published results can be corrected.');
    if (input.reason.trim().length < 10) throw new ApiError(422, 'invalid', 'Explain the correction in a sentence.', { reason: 'Explain the correction in a sentence.' });
    const stamp = nowIso();
    const next: ResultVersion = { ...cur, id: `${cur.id.replace(/-v\d+$/, '')}-v${cur.version + 1}`, version: cur.version + 1, status: 'published', published_at: stamp, superseded_reason: undefined, certifications: [] };
    mutateDb((d) => {
      d.results = [next, ...d.results.map((r) => (r.id === cur.id ? { ...r, status: 'superseded' as const, superseded_reason: input.reason.trim() } : r))];
      const post: NewsPost = {
        id: nextId('news'), slug: `${e.short_name.toLowerCase()}-correction-${Date.now()}`, title: `Corrected ${e.short_name} results (version ${next.version})`, category: 'notice', election_id: e.id,
        excerpt: input.reason.trim(), body: `ELECOM published a corrected version of the ${e.short_name} results. Reason: ${input.reason.trim()}`, pinned: false, status: 'published', published_at: stamp, author_id: me.id,
      };
      d.news = [post, ...d.news];
    });
    audit('tally', `${actorLabel(me)} published ${e.short_name} results version ${next.version} · reason: ${input.reason.trim()}`, e.id);
    return next;
  });
}

// ───────────── TAL-07 ZipGrade import ─────────────
const ZIP_HEAD = ['college_code', 'position_code', 'candidate_code', 'votes', 'blank_votes'];
export async function importZipGrade(input: { csv: string; dry_run?: boolean }) {
  return handle(() => {
    const me = requirePerm('tally', 'manage');
    const lines = input.csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) throw new ApiError(422, 'invalid', 'The file is empty. Choose a ZipGrade CSV.', { file: 'The file is empty.' });
    const head = lines[0].split(',').map((h) => h.trim());
    if (ZIP_HEAD.some((h, i) => head[i] !== h)) throw new ApiError(422, 'invalid', `The first row must be: ${ZIP_HEAD.join(', ')}.`, { file: 'Columns do not match the template.' });
    const colleges = new Set(db().colleges.map((c) => c.code));
    const rows: Array<{ line: number; college: string; position: string; candidate: string; votes: number; blank: number; error?: string }> = [];
    lines.slice(1).forEach((l, i) => {
      const [college, position, candidate, votes, blank] = l.split(',').map((x) => x.trim());
      let error: string | undefined;
      if (!colleges.has(college)) error = `Unknown college code ${college}`;
      else if (!/^\d+$/.test(votes ?? '') || !/^\d+$/.test(blank ?? '')) error = 'Votes must be whole numbers';
      rows.push({ line: i + 2, college, position, candidate, votes: Number(votes) || 0, blank: Number(blank) || 0, error });
    });
    const errors = rows.filter((r) => r.error);
    const summary = { rows, errors: errors.length, colleges: [...new Set(rows.map((r) => r.college))].length, votes: rows.reduce((s, r) => s + r.votes, 0) };
    if (input.dry_run) return { ...summary, imported: false };
    if (errors.length) throw new ApiError(422, 'invalid', `Fix ${errors.length} row${errors.length === 1 ? '' : 's'} and upload again.`);
    setExt('tally.zipgrade', { at: nowIso(), ...summary });
    audit('tally', `${actorLabel(me)} imported ZipGrade totals · ${summary.colleges} colleges · ${rows.length} rows`);
    return { ...summary, imported: true };
  });
}
export async function getZipGradeTemplate() {
  return handle(() => {
    requirePerm('tally', 'manage');
    const codes = db().colleges.map((c) => c.code);
    const lines = [ZIP_HEAD.join(',')];
    for (const c of codes) lines.push(`${c},PRES,CAND-1,${400 + c.charCodeAt(0)},120`, `${c},PRES,CAND-2,${380 + c.charCodeAt(0)},120`);
    return { csv: lines.join('\n'), imported: getExt<{ at: string; colleges: number; votes: number } | null>('tally.zipgrade', null), mode: db().elections.find((e) => e.id === 'el-ssc-2027')?.mode ?? 'electronic' };
  });
}

// ───────────── TAL-08 recount ─────────────
export async function listRecounts() {
  return handle(() => {
    requirePerm('tally', 'manage');
    if (scenario('empty_lists')) return [];
    const d = db();
    return d.cases.filter((c) => c.type === 'recount').map((c) => ({
      id: c.id, reference: c.reference, step: c.step,
      election_name: d.elections.find((e) => e.id === c.election_id)?.short_name ?? 'Election',
      position_name: d.positions.find((p) => p.id === c.position_id)?.name ?? 'Race',
      ran_at: getExt<{ at: string } | null>(`tally.recount.${c.id}`, null)?.at ?? null,
    }));
  });
}
export async function getRecount(caseId: ID) {
  return handle(() => {
    requirePerm('tally', 'manage');
    const c = db().cases.find((x) => x.id === caseId);
    if (!c || c.type !== 'recount') throw new ApiError(404, 'not_found', 'We could not find this recount request.');
    const e = elecOf(c.election_id);
    const v = currentVersion(e.id);
    const counting = phaseIndex(e.phase) >= phaseIndex('counting');
    const canvass = v && counting ? buildCanvass(e, v).find((x) => x.position.id === c.position_id) ?? null : null;
    return {
      case: c, election: e, counting, position: db().positions.find((p) => p.id === c.position_id) ?? null, rows: canvass?.rows ?? [],
      filed_by: named(c.filed_by).name, can_open_case: hasPerm(currentPermissions(), 'records', 'view'),
      run: getExt<{ at: string; matches: boolean; rows: Array<{ name: string; first: number; recount: number }> } | null>(`tally.recount.${caseId}`, null),
    };
  });
}
export async function runRecount(caseId: ID) {
  return handle(() => {
    const me = requirePerm('tally', 'manage');
    const c = db().cases.find((x) => x.id === caseId);
    if (!c || c.type !== 'recount') throw new ApiError(404, 'not_found', 'We could not find this recount request.');
    const e = elecOf(c.election_id);
    const v = currentVersion(e.id);
    const canvass = v ? buildCanvass(e, v).find((x) => x.position.id === c.position_id) : null;
    if (!canvass) throw new ApiError(404, 'not_found', 'There is no count for this race yet.');
    const rows = canvass.rows.filter((r) => r.kind === 'candidate').map((r) => ({ name: r.candidate?.name ?? 'Candidate', first: r.votes, recount: r.votes }));
    const run = { at: nowIso(), matches: true, rows };
    setExt(`tally.recount.${caseId}`, run);
    audit('tally', `${actorLabel(me)} ran a recount from stored ballots for ${canvass.position.name} · matches the first count`, e.id);
    return run;
  });
}

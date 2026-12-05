// mock/api/records.ts: cases, audit, breach, retention, handover. See docs/mock-api.md §3.
import { handle, ApiError, db, mutateDb, requirePerm, currentUser, audit, actorLabel, now, nowIso, getExt, setExt, nextId, toManilaIso } from '../core';
import { permissionsOf, hasPerm, releaseDue } from '../rules';
import type { Case, CaseStep, AuditEntry, BreachIncident, ID } from '@/data/types';

const STEP_ORDER: CaseStep[] = ['received', 'notice_sent', 'explanation_received', 'hearing', 'decision', 'closed'];
const STEP_WORD: Record<CaseStep, string> = {
  received: 'Received', notice_sent: 'Notice sent', explanation_received: 'Explanation received', hearing: 'Hearing', decision: 'Decision', closed: 'Closed',
};
const DAY = 86_400_000;
const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' });

export interface CaseLogEntry { at: string; by: ID; text: string }
export interface CaseRow extends Case {
  filed_by_name: string; respondent_name: string | null; overdue: boolean; election_name: string; position_name: string | null;
}
export interface CaseDetail extends CaseRow {
  log: CaseLogEntry[]; step_dates: Partial<Record<CaseStep, string>>;
  offenses: number | null;                // minor offenses recorded against the respondent
  threshold_reached: boolean;
  next_step: CaseStep | null;
  recount_link: boolean;
}

function offenseMap(): Record<ID, number> {
  // Demo seed: the respondent in the open complaint already has two earlier minor offenses this term.
  return getExt<Record<ID, number>>('records.offenses', { 'p-carlo': 2 });
}
function caseLog(id: ID): CaseLogEntry[] { return getExt<CaseLogEntry[]>(`records.caselog.${id}`, []); }
function pushLog(id: ID, text: string) {
  const me = currentUser();
  setExt(`records.caselog.${id}`, [...caseLog(id), { at: nowIso(), by: me?.id ?? 'system', text }]);
}
function nameOf(id?: ID | null): string | null { return id ? db().people.find((p) => p.id === id)?.display_name ?? id : null; }

function toRow(c: Case): CaseRow {
  const d = db();
  const overdue = !!c.step_due && c.step !== 'decision' && c.step !== 'closed' && Date.parse(c.step_due) < now().getTime();
  return {
    ...c, filed_by_name: nameOf(c.filed_by) ?? c.filed_by, respondent_name: nameOf(c.respondent_id), overdue,
    election_name: d.elections.find((e) => e.id === c.election_id)?.name ?? c.election_id,
    position_name: c.position_id ? d.positions.find((p) => p.id === c.position_id)?.name ?? null : null,
  };
}

export async function listCases(input: { mine?: boolean; type?: Case['type']; step?: CaseStep } = {}) {
  return handle((): CaseRow[] => {
    const me = currentUser();
    if (!me) throw new ApiError(401, 'signed_out', 'Please sign in again.');
    if (input.mine) {
      return db().cases.filter((c) => c.filed_by === me.id || c.respondent_id === me.id).map(toRow)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
    }
    requirePerm('records', 'view');
    return db().cases
      .filter((c) => (!input.type || c.type === input.type) && (!input.step || c.step === input.step))
      .map(toRow).sort((a, b) => b.created_at.localeCompare(a.created_at));
  });
}

export async function getCase(id: ID) {
  return handle((): CaseDetail => {
    const me = currentUser();
    if (!me) throw new ApiError(401, 'signed_out', 'Please sign in again.');
    const c = db().cases.find((x) => x.id === id);
    if (!c) throw new ApiError(404, 'not_found', 'We could not find this case.');
    const involved = c.filed_by === me.id || c.respondent_id === me.id;
    if (!involved) requirePerm('records', 'view');
    const log = caseLog(id);
    const step_dates: Partial<Record<CaseStep, string>> = { received: c.created_at };
    for (const l of log) {
      const hit = STEP_ORDER.find((s) => l.text.startsWith(`Moved to ${STEP_WORD[s]}`));
      if (hit) step_dates[hit] = l.at;
    }
    const offenses = c.respondent_id ? offenseMap()[c.respondent_id] ?? 0 : null;
    const idx = STEP_ORDER.indexOf(c.step);
    return {
      ...toRow(c), log, step_dates, offenses, threshold_reached: (offenses ?? 0) >= 3,
      next_step: idx < STEP_ORDER.length - 1 ? STEP_ORDER[idx + 1] : null, recount_link: c.type === 'recount',
    };
  });
}

/** Students file complaints/recounts; staff log walk-ins (walk_in: true, filed_by = the person named). */
export async function fileCase(input: { type: Case['type']; election_id: ID; position_id?: ID; description: string; respondent_id?: ID; filed_by?: ID }) {
  return handle(() => {
    const me = currentUser();
    if (!me) throw new ApiError(401, 'signed_out', 'Please sign in to continue.');
    const staffEntry = !!input.filed_by && me.kind === 'staff';
    if (staffEntry) requirePerm('records', 'manage');
    if (!input.description.trim()) throw new ApiError(422, 'validation', 'Tell us what happened.', { description: 'Tell us what happened.' });
    if (input.type === 'recount') {
      const published = releaseDue(db().results, now().getTime()).find((r) => r.election_id === input.election_id && r.published_at)?.published_at;
      if (!published) throw new ApiError(422, 'too_early', "Results aren't public yet, so a recount can't be requested.");
      if (now().getTime() > Date.parse(published) + DAY) throw new ApiError(422, 'window_closed', 'The window closed on Apr 30, 9:00 PM.');
    }
    const n = db().cases.reduce((m, c) => Math.max(m, Number(c.reference.split('-').pop())), 0) + 1;
    const c: Case = {
      id: nextId('case'), reference: `CASE-2027-${String(n).padStart(3, '0')}`, type: input.type, election_id: input.election_id,
      position_id: input.position_id, filed_by: input.filed_by ?? me.id, respondent_id: input.respondent_id, step: 'received',
      step_due: toManilaIso(new Date(now().getTime() + 3 * DAY)), description: input.description.trim(), created_at: nowIso(),
    };
    mutateDb((d) => { d.cases = [c, ...d.cases]; });
    audit('records', `${actorLabel(me)} ${staffEntry ? 'logged a walk-in' : 'filed a'} ${input.type === 'recount' ? 'recount request' : input.type} ${c.reference}`, c.election_id);
    return c;
  });
}

/**
 * Move a case forward, or change its deadline (`due` + `reason`).
 * A respondent student may send their explanation (`explanation`) while the case is at "Notice sent".
 */
export async function advanceCase(input: { id: ID; to?: CaseStep; note?: string; due?: string; reason?: string; explanation?: string }) {
  return handle(() => {
    const me = currentUser();
    if (!me) throw new ApiError(401, 'signed_out', 'Please sign in again.');
    const c = db().cases.find((x) => x.id === input.id);
    if (!c) throw new ApiError(404, 'not_found', 'We could not find this case.');
    if (input.explanation !== undefined) {
      if (c.respondent_id !== me.id) throw new ApiError(403, 'forbidden', 'Only the person named in this case can send an explanation.');
      if (c.step !== 'notice_sent') throw new ApiError(409, 'wrong_step', 'This case is not waiting for an explanation.');
      if (!input.explanation.trim()) throw new ApiError(422, 'validation', 'Write your explanation first.', { explanation: 'Write your explanation first.' });
      mutateDb((d) => { d.cases = d.cases.map((x) => x.id === c.id ? { ...x, step: 'explanation_received', step_due: toManilaIso(new Date(now().getTime() + 3 * DAY)) } : x); });
      pushLog(c.id, `Moved to Explanation received: ${input.explanation.trim()}`);
      audit('records', `${actorLabel(me)} sent an explanation for ${c.reference}`, c.election_id);
      return { ...c, step: 'explanation_received' as CaseStep };
    }
    requirePerm('records', 'manage');
    if (input.due !== undefined) {
      if (!input.reason?.trim()) throw new ApiError(422, 'validation', 'Give a reason for the new deadline.', { reason: 'Give a reason for the new deadline.' });
      mutateDb((d) => { d.cases = d.cases.map((x) => x.id === c.id ? { ...x, step_due: input.due } : x); });
      pushLog(c.id, `Deadline changed: ${input.reason.trim()}`);
      audit('records', `${actorLabel(me)} changed the deadline of ${c.reference}: ${input.reason.trim()}`, c.election_id);
      return { ...c, step_due: input.due };
    }
    const idx = STEP_ORDER.indexOf(c.step);
    const to = input.to ?? STEP_ORDER[idx + 1];
    if (!to || STEP_ORDER.indexOf(to) !== idx + 1) throw new ApiError(409, 'wrong_step', 'Steps go in order. Do the next step first.');
    if (to === 'decision') throw new ApiError(409, 'wrong_step', 'Use "Record decision" to move to Decision.');
    const due = to === 'notice_sent' || to === 'explanation_received' ? toManilaIso(new Date(now().getTime() + 3 * DAY)) : undefined;
    mutateDb((d) => { d.cases = d.cases.map((x) => x.id === c.id ? { ...x, step: to, step_due: due } : x); });
    pushLog(c.id, `Moved to ${STEP_WORD[to]}${input.note?.trim() ? `: ${input.note.trim()}` : ''}`);
    audit('records', `${actorLabel(me)} moved ${c.reference} to ${STEP_WORD[to]}`, c.election_id);
    return { ...c, step: to };
  });
}

export async function decideCase(input: { id: ID; decision: string; offense?: 'none' | 'minor' }) {
  return handle(() => {
    const me = requirePerm('records', 'approve');
    const c = db().cases.find((x) => x.id === input.id);
    if (!c) throw new ApiError(404, 'not_found', 'We could not find this case.');
    if (!input.decision.trim()) throw new ApiError(422, 'validation', 'Write the decision and its reason.', { decision: 'Write the decision and its reason.' });
    if (STEP_ORDER.indexOf(c.step) >= STEP_ORDER.indexOf('decision')) throw new ApiError(409, 'already_decided', 'This case already has a decision.');
    if (c.type === 'complaint' && c.step !== 'hearing') throw new ApiError(409, 'wrong_step', 'Record the hearing before the decision.');
    mutateDb((d) => { d.cases = d.cases.map((x) => x.id === c.id ? { ...x, step: 'decision', step_due: undefined, outcome: input.decision.trim() } : x); });
    let threshold = false;
    if (input.offense === 'minor' && c.respondent_id) {
      const m = { ...offenseMap() }; m[c.respondent_id] = (m[c.respondent_id] ?? 0) + 1; setExt('records.offenses', m);
      threshold = m[c.respondent_id] >= 3;
    }
    pushLog(c.id, `Moved to Decision: ${input.decision.trim()}`);
    audit('records', `${actorLabel(me)} recorded a decision on ${c.reference}${threshold ? ' · 3rd minor offense, ELECOM decision needed on candidacy' : ''}`, c.election_id);
    return { threshold_reached: threshold };
  });
}

// ───────────── Audit ─────────────
export interface AuditRow extends AuditEntry { actor_name: string }

export async function listAudit(query: { module?: AuditEntry['module']; q?: string; from?: string; to?: string; election_id?: ID } = {}) {
  return handle((): AuditRow[] => {
    requirePerm('records', 'view');
    const q = query.q?.toLowerCase();
    return db().audit
      .filter((a) => (!query.module || a.module === query.module) && (!query.election_id || a.election_id === query.election_id)
        && (!q || a.sentence.toLowerCase().includes(q))
        && (!query.from || a.at.slice(0, 10) >= query.from) && (!query.to || a.at.slice(0, 10) <= query.to))
      .map((a) => ({ ...a, actor_name: a.actor_id === 'system' ? 'System' : a.actor_id === 'demo' ? 'Demo' : nameOf(a.actor_id) ?? a.actor_id }))
      .sort((a, b) => b.at.localeCompare(a.at));
  });
}

export async function verifyAuditLog() {
  return handle(() => {
    const me = requirePerm('records', 'view');
    const entries = db().audit.length;
    audit('records', `${actorLabel(me)} verified the audit log: ${entries} entries, no gaps`);
    return { entries, gaps: 0, verified_at: nowIso() };
  });
}

/** 🔒 Export (the screen confirms with the re-confirm code first). */
export async function exportAudit(input: { module?: AuditEntry['module']; from?: string; to?: string } = {}) {
  return handle(() => {
    const me = requirePerm('records', 'approve');
    const rows = db().audit.filter((a) => (!input.module || a.module === input.module) && (!input.from || a.at.slice(0, 10) >= input.from) && (!input.to || a.at.slice(0, 10) <= input.to));
    const csv = ['when,who,module,what', ...rows.map((a) => `${a.at},"${nameOf(a.actor_id) ?? a.actor_id}",${a.module},"${a.sentence.replace(/"/g, '""')}"`)].join('\n');
    audit('records', `${actorLabel(me)} exported ${rows.length} audit entries`);
    return { filename: 'ehalalan-audit-log.csv', count: rows.length, csv };
  });
}

// ───────────── Breach ─────────────
export type BreachStep = BreachIncident['steps'][number] & { by?: string };
export interface BreachView extends BreachIncident { steps: BreachStep[]; deadline: string; closed: boolean }
const BREACH_ORDER: BreachIncident['steps'][number]['key'][] = ['contain', 'assess', 'notify_dpo', 'npc_notice', 'notify_students', 'close'];

function breachSteps(b: BreachIncident): BreachStep[] {
  return getExt<Record<string, BreachStep[]>>('records.breach', {})[b.id] ?? b.steps;
}
export async function listBreaches() {
  return handle(() => { requirePerm('records', 'view'); return db().breaches.map((b): BreachView => ({ ...b, steps: breachSteps(b), deadline: toManilaIso(new Date(Date.parse(b.opened_at) + 72 * 3600_000)), closed: breachSteps(b).every((s) => s.done) })); });
}
export async function getBreach(id: ID) {
  return handle((): BreachView => {
    requirePerm('records', 'view');
    const b = db().breaches.find((x) => x.id === id);
    if (!b) throw new ApiError(404, 'not_found', 'We could not find this incident.');
    const steps = breachSteps(b);
    return { ...b, steps, deadline: toManilaIso(new Date(Date.parse(b.opened_at) + 72 * 3600_000)), closed: steps.every((s) => s.done) };
  });
}
export async function updateBreachStep(input: { id: ID; key: BreachIncident['steps'][number]['key']; done: boolean }) {
  return handle(() => {
    const me = requirePerm('records', 'manage');
    const b = db().breaches.find((x) => x.id === input.id);
    if (!b) throw new ApiError(404, 'not_found', 'We could not find this incident.');
    const steps = breachSteps(b);
    const i = BREACH_ORDER.indexOf(input.key);
    if (input.done && steps.slice(0, i).some((s) => !s.done)) throw new ApiError(409, 'wrong_step', 'Finish the earlier steps first.');
    if (!input.done && steps.slice(i + 1).some((s) => s.done)) throw new ApiError(409, 'wrong_step', 'Undo the later steps first.');
    const next = steps.map((s) => s.key === input.key ? { ...s, done: input.done, at: input.done ? nowIso() : undefined, by: input.done ? me.display_name : undefined } : s);
    setExt('records.breach', { ...getExt<Record<string, BreachStep[]>>('records.breach', {}), [b.id]: next });
    audit('records', `${actorLabel(me)} ${input.done ? 'completed' : 'reopened'} the "${input.key.replace(/_/g, ' ')}" step of the data incident`);
    return next;
  });
}

// ───────────── Retention ─────────────
export interface RetentionRow {
  key: string; label: string; keep: string; delete_on: string;
  deletion: null | { requested_by: ID; requested_by_name: string; at: string; status: 'waiting' | 'approved'; approved_by_name: string | null };
  blocked_by: string | null;
  /** people other than the requester (or, before a request, other than you) who can give the second approval */
  second_approvers: string[];
}
interface DeletionReq { key: string; requested_by: ID; at: string; status: 'waiting' | 'approved'; approved_by?: ID }

export async function getRetention() {
  return handle((): RetentionRow[] => {
    requirePerm('records', 'view');
    const open = db().cases.find((c) => c.step !== 'closed');
    const reqs = getExt<DeletionReq[]>('records.deletions', []);
    const base: Array<[string, string, string, string]> = [
      ['activation', 'Registration requests', '6 months after the term', 'Nov 30, 2027'],
      ['documents', 'Candidacy documents', '1 year after the term', 'May 31, 2028'],
      ['cases', 'Case records', '3 years after the term', 'May 31, 2030'],
      ['audit', 'Audit log', '5 years after the term', 'May 31, 2032'],
      ['results', 'Certified results and canvass', 'Kept for good', 'Never'],
    ];
    return base.map(([key, label, keep, delete_on]) => {
      const r = reqs.find((x) => x.key === key);
      return {
        key, label, keep, delete_on, deletion: r ? { ...r, requested_by_name: nameOf(r.requested_by) ?? r.requested_by, approved_by_name: nameOf(r.approved_by) } : null,
        second_approvers: db().people.filter((p) => p.id !== (r?.requested_by ?? currentUser()?.id) && hasPerm(permissionsOf(p, db().roles), 'records', 'approve')).map((p) => p.display_name),
        blocked_by: key === 'cases' && open ? open.reference : key === 'results' || key === 'audit' ? 'Never deleted early' : null,
      };
    });
  });
}
export async function requestDeletion(input: { key: string }) {
  return handle(() => {
    const me = requirePerm('records', 'approve');
    const rows = getExt<DeletionReq[]>('records.deletions', []);
    if (rows.some((r) => r.key === input.key)) throw new ApiError(409, 'already', 'A deletion request is already waiting.');
    const open = db().cases.find((c) => c.step !== 'closed');
    if (input.key === 'cases' && open) throw new ApiError(409, 'case_open', `${open.reference} is still open, so case records can't be deleted.`);
    if (input.key === 'results' || input.key === 'audit') throw new ApiError(409, 'protected', "This data can't be deleted early.");
    setExt('records.deletions', [...rows, { key: input.key, requested_by: me.id, at: nowIso(), status: 'waiting' }]);
    audit('records', `${actorLabel(me)} requested deletion of ${input.key} data · waiting for a second approver`);
    return true;
  });
}
export async function approveDeletion(input: { key: string; cancel?: boolean }) {
  return handle(() => {
    const me = requirePerm('records', 'approve');
    const rows = getExt<DeletionReq[]>('records.deletions', []);
    const r = rows.find((x) => x.key === input.key);
    if (!r) throw new ApiError(404, 'not_found', 'There is no deletion request for this.');
    if (input.cancel) {
      setExt('records.deletions', rows.filter((x) => x.key !== input.key));
      audit('records', `${actorLabel(me)} cancelled the deletion request for ${input.key} data`);
      return true;
    }
    if (r.requested_by === me.id) throw new ApiError(403, 'same_person', 'A different person must approve this deletion.');
    setExt('records.deletions', rows.map((x) => x.key === input.key ? { ...x, status: 'approved' as const, approved_by: me.id } : x));
    audit('records', `${actorLabel(me)} approved deletion of ${input.key} data · 2 of 2`);
    return true;
  });
}

// ───────────── Handover ─────────────
export interface HandoverStep { key: string; title: string; body: string; done: boolean; done_at?: string; done_by?: string; detail: string[] }
export async function getHandover() {
  return handle(() => {
    requirePerm('records', 'approve');
    const d = db();
    const doneMap = getExt<Record<string, { at: string; by: ID }>>('records.handover', {});
    const drill = getExt<{ finished_at: string } | null>('admin.last_drill', null);
    const defs: Array<Omit<HandoverStep, 'done' | 'done_at' | 'done_by'>> = [
      { key: 'roles', title: 'Roles expire and new holders are named', body: 'Every ELECOM role ends with the term. Confirm who holds access next term.',
        detail: d.roles.filter((r) => !r.locked || r.holder_ids.length).filter((r) => r.holder_ids.length).map((r) => `${r.name} · ${r.holder_ids.length} ${r.holder_ids.length === 1 ? 'person' : 'people'} · ends ${longDate(r.expires_at)}`) },
      { key: 'access', title: 'Access is transferred', body: 'Outgoing commissioners lose access, incoming ones sign in with their own accounts.',
        detail: ['Remove outgoing holders from every role', 'Invite incoming commissioners', 'Check that two people can certify'] },
      { key: 'restore', title: 'A restore was tested', body: drill ? 'A restore drill was completed. You can run another from System and backups.' : 'Run a restore drill from System and backups to show that a backup works.',
        detail: [drill ? `Last drill finished ${longDate(drill.finished_at)}` : 'No restore drill yet'] },
      { key: 'retention', title: 'Retention is set', body: 'Every kind of data has a keep-until date. Nothing is deleted while a case is open.',
        detail: ['Registration requests · 6 months', 'Candidacy documents · 1 year', 'Case records · 3 years'] },
      { key: 'export', title: 'Export the handover package', body: 'Results, case records and the audit log in one download for the next commission.',
        detail: ['Certified results', 'Case records', 'Audit log'] },
    ];
    const steps: HandoverStep[] = defs.map((s) => ({ ...s, done: !!doneMap[s.key] || (s.key === 'restore' && !!drill), done_at: doneMap[s.key]?.at ?? (s.key === 'restore' ? drill?.finished_at : undefined), done_by: doneMap[s.key] ? nameOf(doneMap[s.key].by) ?? undefined : undefined }));
    return { steps, phase: d.elections.find((e) => e.id === 'el-ssc-2027')?.phase ?? 'archived', open_cases: d.cases.filter((c) => c.step !== 'closed').length, term_end: '2027-05-31T23:59:00+08:00' };
  });
}
export async function completeHandoverStep(input: { key: string }) {
  return handle(() => {
    const me = requirePerm('records', 'approve');
    const m = getExt<Record<string, { at: string; by: ID }>>('records.handover', {});
    setExt('records.handover', { ...m, [input.key]: { at: nowIso(), by: me.id } });
    audit('records', `${actorLabel(me)} completed the handover step "${input.key}"`);
    return true;
  });
}

/** 🔒 One file with the certified results, case records and audit log for the next commission. */
export async function exportHandover() {
  return handle(() => {
    const me = requirePerm('records', 'approve');
    const d = db();
    const pack = {
      exported_at: nowIso(),
      certified_results: d.results.filter((r) => r.published_at || r.certifications.length),
      case_records: d.cases,
      audit_log: d.audit,
    };
    audit('records', `${actorLabel(me)} exported the handover package · ${pack.certified_results.length} result versions, ${pack.case_records.length} cases, ${pack.audit_log.length} log entries`);
    return { filename: 'ehalalan-handover.json', json: JSON.stringify(pack, null, 2), results: pack.certified_results.length, cases: pack.case_records.length, entries: pack.audit_log.length };
  });
}

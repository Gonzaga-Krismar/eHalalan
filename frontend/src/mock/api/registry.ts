// mock/api/registry.ts: Voter Registry (staff side). Names follow docs/mock-api.md §3.
// Scope: college staff (Ana, Rina) only see and act on their own college; ELECOM heads (Maria) see all colleges.
// Reads never write to the store (useApi re-runs on store changes). Writes append an audit sentence.
import {
  handle, ApiError, db, mutateDb, requirePerm, currentPermissions, audit, sendEmail, actorLabel, now, nowIso, getExt, setExt, scenario, nextId,
} from '../core';
import { maskStudentId, phaseAtLeast, isSecondPerson } from '../rules';
import type { ActivationRequest, ActivationStatus, AttentionReason, Correction, College, ID, Voter } from '@/data/types';

// ───────────── Helpers ─────────────
const SSC = 'el-ssc-2027';
const DESK_COLLEGE = 'col-c';

function sscPhase() { return db().elections.find((e) => e.id === SSC)!.phase; }
function registrationClosed(): boolean { return phaseAtLeast(sscPhase(), 'voting'); }
/** Frozen once the freeze date has passed on the demo clock (or someone froze it by hand). */
function listFrozen(): boolean {
  const o = getExt<boolean | null>('registry.frozen', null);
  if (o !== null) return o;
  const el = db().elections.find((e) => e.id === SSC)!;
  const freeze = el.milestones.find((m) => m.key === 'voter_list_freeze');
  return freeze ? Date.parse(freeze.at) <= now().getTime() : !!el.voter_list_frozen;
}
function myScope(): ID | null { return currentPermissions().college_id; }
function collegeOf(id: ID): College | undefined { return db().colleges.find((c) => c.id === id); }
function collegeName(id: ID): string { return collegeOf(id)?.name ?? id; }
function inScope(college_id: ID): boolean { const s = myScope(); return !s || s === college_id; }
function deskCollege(requested?: ID): ID { return myScope() ?? requested ?? DESK_COLLEGE; }

export interface DeskCounters { college_id: ID; approved_today: number; approved: number; waiting: number; not_started: number; needs_attention: number }
function desk(): DeskCounters { return getExt<DeskCounters>('registry.desk', { ...db().desk_today }); }
function setDesk(fn: (d: DeskCounters) => DeskCounters) { setExt('registry.desk', fn(desk())); }

/** Move one voter between registration statuses in the college totals (and the desk counters for College C). */
function bump(college_id: ID, from: ActivationStatus | null, to: ActivationStatus | null, today = 0) {
  mutateDb((d) => {
    d.registration_by_college = d.registration_by_college.map((r) => {
      if (r.college_id !== college_id) return r;
      const n = { ...r };
      if (from) n[from] -= 1;
      if (to) n[to] += 1;
      return n;
    });
  });
  if (college_id === desk().college_id) {
    setDesk((c) => {
      const n = { ...c, approved_today: c.approved_today + today };
      if (from) n[from] -= 1;
      if (to) n[to] += 1;
      return n;
    });
  }
}

function setVoter(student_id: string, patch: Partial<Voter>, clear: Array<keyof Voter> = []) {
  mutateDb((d) => {
    d.voters = d.voters.map((v) => {
      if (v.student_id !== student_id) return v;
      const n: Voter = { ...v, ...patch };
      for (const k of clear) delete (n as unknown as Record<string, unknown>)[k];
      return n;
    });
  });
}
function setRequests(ids: ID[], patch: Partial<ActivationRequest>) {
  mutateDb((d) => { d.activation_requests = d.activation_requests.map((r) => (ids.includes(r.id) ? { ...r, ...patch } : r)); });
}
function voterOrThrow(student_id: string): Voter {
  const v = db().voters.find((x) => x.student_id === student_id);
  if (!v) throw new ApiError(404, 'not_found', 'We could not find this student on the voter list.');
  return v;
}
function scopeOrThrow(college_id: ID) {
  if (!inScope(college_id)) throw new ApiError(403, 'out_of_scope', `This student belongs to ${collegeName(college_id)}. You can only act for your own college.`);
}
function maskEmail(email: string): string {
  const [u, dom] = email.split('@');
  return `${u.slice(0, 1)}•••@${dom}`;
}
function plain(v: Voter) { return { ...v, college_name: collegeName(v.college_id), masked_id: maskStudentId(v.student_id) }; }

/** duplicate_attempt scenario: a second pending request for Lea's ID (added once). */
function ensureScenarioRequests() {
  if (!scenario('duplicate_attempt')) return;
  if (db().activation_requests.some((r) => r.id === 'act-lea-dup')) return;
  const t = now();
  const req: ActivationRequest = {
    id: 'act-lea-dup', student_id: '21-1-04834', email_masked: 'l•••@outlook.com', status: 'pending', short_code: 'T5H-9VC',
    created_at: nowIso(), expires_at: new Date(t.getTime() + 7 * 86400_000).toISOString().replace(/\.\d{3}Z$/, 'Z'), delivery: 'delivered', other_pending_count: 1,
  };
  mutateDb((d) => {
    d.activation_requests = [...d.activation_requests.map((r) => (r.id === 'act-lea' ? { ...r, other_pending_count: 1 } : r)), req];
  });
}
function pendingFor(student_id: string): ActivationRequest[] {
  return db().activation_requests.filter((r) => r.student_id === student_id && r.status === 'pending').sort((a, b) => a.created_at.localeCompare(b.created_at));
}
function normCode(s: string) { return s.replace(/[\s-]/g, '').toUpperCase(); }

// ───────────── REG-01 Voter list ─────────────
export interface VoterRow extends Voter { college_name: string; masked_id: string }
export async function listVoters(query: { college_id?: ID; status?: ActivationStatus } = {}) {
  return handle(() => {
    requirePerm('registry', 'view');
    const scope = myScope();
    const cols = db().registration_by_college.filter((r) => !scope || r.college_id === scope);
    const sum = (k: 'approved' | 'waiting' | 'not_started' | 'needs_attention') => cols.reduce((s, r) => s + r[k], 0);
    const counts = { approved: sum('approved'), waiting: sum('waiting'), not_started: sum('not_started'), needs_attention: sum('needs_attention') };
    const total = counts.approved + counts.waiting + counts.not_started + counts.needs_attention;
    let rows: VoterRow[] = scenario('empty_lists') ? [] : db().voters.filter((v) => inScope(v.college_id)).map(plain);
    if (query.college_id) rows = rows.filter((v) => v.college_id === query.college_id);
    if (query.status) rows = rows.filter((v) => v.activation_status === query.status);
    return {
      rows, counts: { ...counts, total }, scope_college: scope ? collegeName(scope) : null,
      colleges: db().colleges.filter((c) => !scope || c.id === scope), frozen: listFrozen(),
    };
  });
}

export async function getVoterDetail(student_id: string) {
  return handle(() => {
    requirePerm('registry', 'view');
    const v = voterOrThrow(student_id);
    scopeOrThrow(v.college_id);
    const reqs = db().activation_requests.filter((r) => r.student_id === student_id);
    const history = reqs.flatMap((r) => {
      const ev = [{ at: r.created_at, text: `Registered online with ${r.email_masked}`, request_id: r.id }];
      if (r.status === 'approved' && r.approved_at) ev.push({ at: r.approved_at, text: 'Approved at the desk', request_id: r.id });
      if (r.status === 'cancelled') ev.push({ at: r.created_at, text: 'Request cancelled when another email was approved', request_id: r.id });
      if (r.status === 'rejected') ev.push({ at: r.created_at, text: 'Request not approved', request_id: r.id });
      if (r.delivery === 'bounced') ev.push({ at: r.created_at, text: 'Email bounced', request_id: r.id });
      return ev;
    }).sort((a, b) => b.at.localeCompare(a.at));
    return { voter: plain(v), requests: reqs, history };
  });
}

/** Search/lookups are logged (BR-22). Called when a staff member opens a voter. */
export async function logVoterLookup(input: { student_id: string }) {
  return handle(() => {
    requirePerm('registry', 'view');
    audit('registry', `${actorLabel()} looked up ${maskStudentId(input.student_id)} in the voter list`);
    return { logged: true };
  }, { fast: true });
}

export async function exportVoters(input: { college_id?: ID } = {}) {
  return handle(() => {
    const me = requirePerm('registry', 'approve');
    const scope = myScope();
    const rows = db().voters.filter((v) => (!scope || v.college_id === scope) && (!input.college_id || v.college_id === input.college_id));
    const header = 'student_id,name,college,program,year,status';
    const csv = [header, ...rows.map((v) => [v.student_id, `"${v.name}"`, collegeName(v.college_id), `"${v.program}"`, v.year_level, v.activation_status].join(','))].join('\n');
    audit('registry', `${actorLabel(me)} exported the voter list (${rows.length} rows, no emails)`);
    return { filename: `voters-${scope ?? 'all'}.csv`, csv, rows: rows.length, note: 'Emails are not included.' };
  });
}

// ───────────── REG-04 Desk mode ─────────────
export type ScanState = 'card' | 'no_request' | 'other_college' | 'already_approved' | 'closed' | 'not_found';
export interface ScanResult {
  state: ScanState;
  voter?: VoterRow;
  requests: ActivationRequest[];
  primary_id?: ID;
  college_name?: string;
  approved_by?: string;
  message: string;
}

export async function scanActivationQr(input: { code?: string; student_id?: string }) {
  return handle((): ScanResult => {
    requirePerm('registry', 'approve');
    ensureScenarioRequests();
    const raw = (input.code ?? input.student_id ?? '').trim();
    let voter: Voter | undefined;
    let primary: ActivationRequest | undefined;
    if (/^\d{2}-\d-\d{5}$/.test(raw) || /^\d{8}$/.test(raw.replace(/-/g, ''))) {
      const id = /^\d{2}-\d-\d{5}$/.test(raw) ? raw : `${raw.slice(0, 2)}-${raw.slice(2, 3)}-${raw.slice(3).replace(/-/g, '')}`;
      voter = db().voters.find((v) => v.student_id === id);
    } else if (raw) {
      primary = db().activation_requests.find((r) => normCode(r.short_code) === normCode(raw));
      voter = primary ? db().voters.find((v) => v.student_id === primary!.student_id) : undefined;
    }
    if (!voter) return { state: 'not_found', requests: [], message: "We can't find this code or ID on the voter list. Check it and try again, or file a correction." };
    const base = { voter: plain(voter), college_name: collegeName(voter.college_id) };
    if (registrationClosed()) return { ...base, state: 'closed', requests: [], message: 'Registration is closed. This student can vote on-site on election day.' };
    if (!inScope(voter.college_id) && !db().settings.any_desk_can_approve) {
      return { ...base, state: 'other_college', requests: [], message: `This student belongs to ${collegeName(voter.college_id)}. Send them to the ${collegeName(voter.college_id)} desk.` };
    }
    if (voter.activation_status === 'approved') {
      const ap = db().activation_requests.find((r) => r.student_id === voter!.student_id && r.status === 'approved');
      return { ...base, state: 'already_approved', requests: [], approved_by: ap?.approved_by ? (db().people.find((p) => p.id === ap.approved_by)?.short_name ?? 'another officer') : 'another officer', message: 'Already approved by another officer.' };
    }
    const reqs = pendingFor(voter.student_id);
    if (!reqs.length) return { ...base, state: 'no_request', requests: [], message: "This student hasn't registered online yet. Ask them to register on their phone first, then scan again." };
    const pick = primary && primary.status === 'pending' ? primary : reqs[0];
    return { ...base, state: 'card', requests: reqs, primary_id: pick.id, message: '' };
  }, { fast: true });
}

export async function approveActivation(input: { request_id: string }) {
  return handle(() => {
    const req = db().activation_requests.find((r) => r.id === input.request_id);
    if (!req) throw new ApiError(404, 'not_found', 'We could not find this request.');
    const voter = voterOrThrow(req.student_id);
    const me = requirePerm('registry', 'approve', { college_id: db().settings.any_desk_can_approve ? null : voter.college_id, sensitive: 'approve_activations' });
    if (registrationClosed()) throw new ApiError(409, 'registration_closed', 'Registration is closed. This student can vote on-site on election day.');
    if (req.status !== 'pending' || voter.activation_status === 'approved') throw new ApiError(409, 'already_approved', 'Already approved by another officer.');
    const others = pendingFor(req.student_id).filter((r) => r.id !== req.id).map((r) => r.id);
    const at = nowIso();
    setRequests([req.id], { status: 'approved', approved_by: me.id, approved_at: at, other_pending_count: 0 });
    if (others.length) setRequests(others, { status: 'cancelled', other_pending_count: 0 });
    const prev = voter.activation_status;
    setVoter(voter.student_id, { activation_status: 'approved' }, ['attention_reason']);
    bump(voter.college_id, prev, 'approved', 1);
    const mail = sendEmail(req.email_masked, "You're ready to vote online", 'Your registration is approved. You can vote online on election day.');
    audit('registry', `${actorLabel(me)} approved ${voter.name}'s registration`);
    setExt(`registry.undo.${req.id}`, { at: Date.now(), others, prev, mail_id: mail.id });
    return { request_id: req.id, student_id: voter.student_id, name: voter.name, cancelled: others.length };
  }, { fast: true });
}

export async function undoApproval(input: { request_id: string }) {
  return handle(() => {
    const info = getExt<{ at: number; others: ID[]; prev: ActivationStatus; mail_id: ID } | null>(`registry.undo.${input.request_id}`, null);
    const req = db().activation_requests.find((r) => r.id === input.request_id);
    if (!info || !req) throw new ApiError(404, 'not_found', 'There is nothing to undo.');
    const voter = voterOrThrow(req.student_id);
    const me = requirePerm('registry', 'approve', { college_id: voter.college_id, sensitive: 'approve_activations' });
    if (Date.now() - info.at > 11_000) throw new ApiError(409, 'undo_expired', 'The 10 seconds are over. Use "Reset activation" on the student help page instead.');
    setRequests([req.id], { status: 'pending', approved_by: undefined, approved_at: undefined, other_pending_count: info.others.length });
    if (info.others.length) setRequests(info.others, { status: 'pending', other_pending_count: 1 });
    setVoter(voter.student_id, { activation_status: info.prev });
    bump(voter.college_id, 'approved', info.prev, -1);
    mutateDb((d) => { d.demo_emails = d.demo_emails.filter((m) => m.id !== info.mail_id); });
    setExt(`registry.undo.${req.id}`, null);
    audit('registry', `${actorLabel(me)} undid the approval for ${voter.name}`);
    return { request_id: req.id, student_id: voter.student_id, restored: 1 + info.others.length };
  }, { fast: true });
}

export const REJECT_REASONS = [
  { value: 'photo_mismatch', label: "The CMU ID photo doesn't match" },
  { value: 'no_id', label: "The student doesn't have their CMU ID" },
  { value: 'not_the_owner', label: "The student doesn't recognise this email" },
  { value: 'other', label: 'Another reason' },
] as const;

export async function rejectActivation(input: { request_id: string; reason: string }) {
  return handle(() => {
    const req = db().activation_requests.find((r) => r.id === input.request_id);
    if (!req) throw new ApiError(404, 'not_found', 'We could not find this request.');
    const voter = voterOrThrow(req.student_id);
    const me = requirePerm('registry', 'approve', { college_id: voter.college_id, sensitive: 'approve_activations' });
    if (!input.reason?.trim()) throw new ApiError(422, 'reason_required', 'Choose a reason first.', { reason: 'Choose a reason first.' });
    if (req.status !== 'pending') throw new ApiError(409, 'not_pending', 'This request was already handled.');
    setRequests([req.id], { status: 'rejected' });
    const left = pendingFor(req.student_id).filter((r) => r.id !== req.id).length;
    const next: ActivationStatus = left ? 'waiting' : 'not_started';
    setVoter(voter.student_id, { activation_status: next });
    if (next !== voter.activation_status) bump(voter.college_id, voter.activation_status, next);
    const label = REJECT_REASONS.find((r) => r.value === input.reason)?.label ?? input.reason;
    audit('registry', `${actorLabel(me)} did not approve ${voter.name}'s request: ${label}`);
    return { request_id: req.id, student_id: voter.student_id };
  }, { fast: true });
}

export async function getDeskToday(input: { college_id?: ID } = {}) {
  return handle(() => {
    requirePerm('registry', 'view');
    const cid = deskCollege(input.college_id);
    const c = desk();
    const reg = db().registration_by_college.find((r) => r.college_id === cid)!;
    const d = c.college_id === cid ? c : { ...reg, college_id: cid, approved_today: 0 };
    return {
      ...d, college_name: collegeName(cid), desk_hours: collegeOf(cid)?.desk_hours ?? '', closed: registrationClosed(),
      any_desk: db().settings.any_desk_can_approve,
    };
  }, { fast: true });
}

// ───────────── REG-05 Exceptions ─────────────
const REASON_LABEL: Record<AttentionReason, { name: string; one: string; many: string; fix: string }> = {
  email_bounced: { name: 'Emails bounced', one: 'bounced email', many: 'bounced emails', fix: 'Check the student’s email after an ID check' },
  duplicate_attempt: { name: 'Duplicate attempts', one: 'duplicate attempt', many: 'duplicate attempts', fix: 'Check the CMU ID, then approve one email' },
  not_on_list: { name: 'Not on the voter list', one: 'student not on the voter list', many: 'students not on the voter list', fix: 'File a correction after an ID check' },
  reset_requested: { name: 'Reset requests', one: 'reset request', many: 'reset requests', fix: 'Confirm the ID, then reset' },
  approved_elsewhere: { name: 'Approved elsewhere', one: 'approved elsewhere', many: 'approved elsewhere', fix: 'Check the other approval' },
};
export interface ExceptionItem { student_id: string; masked_id: string; name: string; college_id: ID; college_name: string; reason: AttentionReason; program: string; year_level: number }
export interface ExceptionGroup { key: AttentionReason; name: string; label: string; count: number; fix: string; items: ExceptionItem[] }

export async function listExceptions() {
  return handle(() => {
    requirePerm('registry', 'manage');
    const groups = new Map<AttentionReason, ExceptionGroup>();
    if (!scenario('empty_lists')) {
      for (const v of db().voters) {
        if (v.activation_status !== 'needs_attention' || !inScope(v.college_id)) continue;
        // Prototype simplification: College C's 6 need-attention rows are all bounced emails (journey J5).
        const reason: AttentionReason = v.college_id === DESK_COLLEGE ? 'email_bounced' : (v.attention_reason ?? 'email_bounced');
        const g = groups.get(reason) ?? { key: reason, name: REASON_LABEL[reason].name, label: '', count: 0, fix: REASON_LABEL[reason].fix, items: [] };
        g.items.push({ student_id: v.student_id, masked_id: maskStudentId(v.student_id), name: v.name, college_id: v.college_id, college_name: collegeName(v.college_id), reason, program: v.program, year_level: v.year_level });
        groups.set(reason, g);
      }
    }
    const out = [...groups.values()].map((g) => ({ ...g, count: g.items.length, label: `${g.items.length} ${g.items.length === 1 ? REASON_LABEL[g.key].one : REASON_LABEL[g.key].many}` }));
    return { groups: out.sort((a, b) => b.count - a.count), total: out.reduce((s, g) => s + g.count, 0), scope_college: myScope() ? collegeName(myScope()!) : null };
  });
}

export async function resolveException(input: { student_id: string; action: 'fix' | 'dismiss'; id_checked: boolean; new_email?: string; note?: string }) {
  return handle(() => {
    const v = voterOrThrow(input.student_id);
    const me = requirePerm('registry', 'manage', { college_id: v.college_id });
    if (!input.id_checked) throw new ApiError(422, 'id_check', 'Check the student’s CMU ID first.', { id_checked: 'Tick this after you have seen their CMU ID.' });
    if (v.activation_status !== 'needs_attention') throw new ApiError(409, 'already_fixed', 'This case was already fixed.');
    if (input.new_email && !/^\S+@\S+\.\S+$/.test(input.new_email)) throw new ApiError(422, 'bad_email', 'Enter a valid email address.', { new_email: 'Enter a valid email address.' });
    const target: ActivationStatus = input.action === 'fix' ? 'waiting' : 'not_started';
    setVoter(v.student_id, { activation_status: target }, ['attention_reason']);
    bump(v.college_id, 'needs_attention', target);
    if (input.new_email) {
      sendEmail(maskEmail(input.new_email), 'Your eHalalan code', 'Use this code to finish registering. It works for 10 minutes.', String(100000 + Math.floor(Math.random() * 900000)));
    }
    audit('registry', `${actorLabel(me)} ${input.action === 'fix' ? 'fixed' : 'dismissed'} the registration issue for ${v.name} after an ID check`);
    return { student_id: v.student_id, name: v.name };
  }, { fast: true });
}

// ───────────── REG-06 Progress and reminders ─────────────
export async function getProgress() {
  return handle(() => {
    requirePerm('registry', 'view');
    const scope = myScope();
    const rows = db().registration_by_college.filter((r) => !scope || r.college_id === scope).map((r) => {
      const c = collegeOf(r.college_id)!;
      const total = r.approved + r.waiting + r.not_started + r.needs_attention;
      return { ...r, college_name: c.name, voters_total: c.voters_total, total, pct_approved: total ? r.approved / total : 0 };
    });
    const sum = (k: 'approved' | 'waiting' | 'not_started' | 'needs_attention' | 'total') => rows.reduce((s, r) => s + r[k], 0);
    const totals = { approved: sum('approved'), waiting: sum('waiting'), not_started: sum('not_started'), needs_attention: sum('needs_attention'), total: sum('total') };
    const avg = totals.total ? totals.approved / totals.total : 0;
    return {
      rows, totals, scope_college: scope ? collegeName(scope) : null, closed: registrationClosed(),
      behind: rows.filter((r) => r.pct_approved < avg - 0.03).map((r) => r.college_id),
      last_reminder: getExt<Record<string, string>>('registry.reminders', {}),
    };
  });
}

export async function sendReminders(input: { group: 'waiting' | 'not_started'; college_id: ID }) {
  return handle(() => {
    const me = requirePerm('registry', 'manage', { college_id: input.college_id });
    if (registrationClosed()) throw new ApiError(409, 'registration_closed', 'Registration is closed. Reminders are off.');
    const reg = db().registration_by_college.find((r) => r.college_id === input.college_id);
    if (!reg) throw new ApiError(404, 'not_found', 'We could not find this college.');
    const n = input.group === 'waiting' ? reg.waiting : reg.not_started;
    const name = collegeName(input.college_id);
    const subject = input.group === 'waiting' ? 'Reminder: show your QR code at your college desk' : 'Reminder: register to vote online';
    const body = input.group === 'waiting'
      ? `You started registering. Show your QR code and your CMU ID at the ${name} desk to finish.`
      : 'Register on eHalalan before Apr 28 so you can vote online on Apr 29.';
    sendEmail(`${n.toLocaleString()} students in ${name} (${input.group === 'waiting' ? 'waiting' : 'not started'})`, subject, body);
    setExt('registry.reminders', { ...getExt<Record<string, string>>('registry.reminders', {}), [`${input.college_id}.${input.group}`]: nowIso() });
    audit('registry', `${actorLabel(me)} sent ${n.toLocaleString()} reminder emails to ${name} students (${input.group === 'waiting' ? 'waiting' : 'not started'})`);
    return { sent: n, college_name: name, group: input.group };
  });
}

// ───────────── REG-02 Import wizard ─────────────
export interface ImportIssue { id: string; group: 'duplicate_ids' | 'missing_college' | 'bad_year'; student_id: string; name: string; detail: string; resolution: 'fixed' | 'skipped' | null }
interface ImportState { upload_id: string; file_name: string; rows: number; mapping: Record<string, string> | null; issues: ImportIssue[]; previewed: boolean }
const REQUIRED_COLS = ['student_id', 'name', 'college', 'program', 'year', 'enrollment_status'];

export async function uploadMasterlist(input: { file_name: string; simulate?: 'ok' | 'error' }) {
  return handle(() => {
    requirePerm('registry', 'manage');
    if (listFrozen()) throw new ApiError(423, 'frozen', 'The voter list is frozen. Use a correction to change a student.');
    if (input.simulate === 'error') throw new ApiError(422, 'bad_file', "We couldn't read this file. Save it as CSV or Excel and try again.");
    const issues: ImportIssue[] = [];
    const dupNames = ['Aaron Abella', 'Bianca Bacani', 'Carlos Cajucom', 'Diane Ebalo', 'Ethan Fuentes', 'Faith Hizon', 'Gabriel Ignacio', 'Hannah Jimenez', 'Ian Katigbak', 'Jasmine Lontoc', 'Kevin Macaraeg'];
    dupNames.forEach((n, i) => issues.push({ id: `iss-d${i + 1}`, group: 'duplicate_ids', student_id: `22-1-0${5100 + i * 7}`, name: n, detail: `Appears on rows ${210 + i * 40} and ${1900 + i * 31}`, resolution: null }));
    ['Pia Quezada', 'Renz Roxas', 'Sam Sison'].forEach((n, i) => issues.push({ id: `iss-m${i + 1}`, group: 'missing_college', student_id: `23-1-0${6400 + i * 11}`, name: n, detail: `Row ${3400 + i * 120} has no college`, resolution: null }));
    const st: ImportState = { upload_id: nextId('upl'), file_name: input.file_name, rows: 15012, mapping: null, issues, previewed: false };
    setExt('registry.import', st);
    audit('registry', `${actorLabel()} uploaded ${input.file_name} (15,012 rows)`);
    return {
      upload_id: st.upload_id, file_name: st.file_name, rows: st.rows, size_label: '1.8 MB',
      columns: ['Student No.', 'Full Name', 'College', 'Course', 'Year Level', 'Status', 'Section'],
      suggested: { student_id: 'Student No.', name: 'Full Name', college: 'College', program: 'Course', year: 'Year Level', enrollment_status: 'Status' } as Record<string, string>,
      required: REQUIRED_COLS,
    };
  });
}

function importState(): ImportState {
  const s = getExt<ImportState | null>('registry.import', null);
  if (!s) throw new ApiError(404, 'no_upload', 'Upload a file first.');
  return s;
}
function importSummary(s: ImportState) {
  const open = s.issues.filter((i) => !i.resolution).length;
  return { upload_id: s.upload_id, file_name: s.file_name, rows: s.rows, open, issues: s.issues, new_count: 38, updated: 112, unchanged: s.rows - 150 - s.issues.length };
}

export async function previewImport(input: { mapping?: Record<string, string> } = {}) {
  return handle(() => {
    requirePerm('registry', 'manage');
    if (listFrozen()) throw new ApiError(423, 'frozen', 'The voter list is frozen. Use a correction to change a student.');
    const s = importState();
    const missing = REQUIRED_COLS.filter((c) => input.mapping && !input.mapping[c]);
    if (input.mapping && missing.length) throw new ApiError(422, 'missing_columns', `Match every required column: ${missing.join(', ')}.`, Object.fromEntries(missing.map((m) => [m, 'Choose a column.'])));
    const next = { ...s, mapping: input.mapping ?? s.mapping, previewed: true };
    setExt('registry.import', next);
    return importSummary(next);
  });
}

export async function resolveImportIssue(input: { issue_id?: string; group?: ImportIssue['group']; action: 'fixed' | 'skipped' | null }) {
  return handle(() => {
    requirePerm('registry', 'manage');
    const s = importState();
    const issues = s.issues.map((i) => ((input.issue_id ? i.id === input.issue_id : i.group === input.group) ? { ...i, resolution: input.action } : i));
    const next = { ...s, issues };
    setExt('registry.import', next);
    return importSummary(next);
  }, { fast: true });
}

export async function commitImport() {
  return handle(() => {
    const me = requirePerm('registry', 'manage');
    if (listFrozen()) throw new ApiError(423, 'frozen', 'The voter list is frozen. Use a correction to change a student.');
    const s = importState();
    const open = s.issues.filter((i) => !i.resolution).length;
    if (open) throw new ApiError(422, 'issues_open', 'Fix or skip every issue before importing.');
    const skipped = s.issues.filter((i) => i.resolution === 'skipped').length;
    const result = { at: nowIso(), file_name: s.file_name, by: actorLabel(me), added: 38, updated: 112, skipped, total: s.rows - skipped };
    setExt('registry.import_history', [result, ...getExt<typeof result[]>('registry.import_history', [])]);
    setExt('registry.import', null);
    audit('registry', `${actorLabel(me)} imported ${s.file_name}: ${result.added} new, ${result.updated} changed, ${skipped} skipped`);
    return result;
  });
}

export async function getImportHistory() {
  return handle(() => {
    requirePerm('registry', 'manage');
    return {
      frozen: listFrozen(),
      history: [...getExt<Array<{ at: string; file_name: string; by: string; added: number; updated: number; skipped: number; total: number }>>('registry.import_history', []),
        { at: '2027-04-21T16:20:00+08:00', file_name: 'CMU-masterlist-2027-04-21.csv', by: 'Maria R. (SSC ELECOM head)', added: 0, updated: 0, skipped: 0, total: 14996 }]
        .filter((h) => Date.parse(h.at) <= now().getTime()),
    };
  });
}

// ───────────── REG-03 Refresh ─────────────
const MISSING_COUNT = 9;
function missingCandidates(): Voter[] {
  return db().voters.filter((v) => v.person_id === null && v.in_latest_file).slice(0, MISSING_COUNT);
}
export async function previewRefresh() {
  return handle(() => {
    requirePerm('registry', 'manage');
    const done = getExt<{ ids: string[]; at: string } | null>('registry.refresh_done', null);
    const missing = done ? db().voters.filter((v) => done.ids.includes(v.student_id)) : missingCandidates();
    return {
      frozen: listFrozen(), committed: !!done, committed_at: done?.at ?? null,
      new_count: 38, changed_count: 112, missing_count: MISSING_COUNT,
      new_samples: [
        { student_id: '24-1-00112', name: 'Alyssa Ramos', detail: 'BS Information Technology · 1st year · College C' },
        { student_id: '24-1-00318', name: 'Joel Mercado', detail: 'BS Forestry · 1st year · College F' },
        { student_id: '24-1-00541', name: 'Mae Tolentino', detail: 'BS Nursing · 1st year · College H' },
      ],
      changed_samples: [
        { student_id: '22-1-08103', name: 'Dennis Alcantara', detail: 'Program: BS Information Technology to BS Computer Science' },
        { student_id: '21-1-03377', name: 'Rhea Dumlao', detail: 'Year level: 3 to 4' },
        { student_id: '23-1-01290', name: 'Paul Sarmiento', detail: 'Status: enrolled to on leave' },
      ],
      missing: missing.map((v) => ({ student_id: v.student_id, masked_id: maskStudentId(v.student_id), name: v.name, college_name: collegeName(v.college_id), flagged: !v.in_latest_file })),
    };
  });
}
export async function commitRefresh() {
  return handle(() => {
    const me = requirePerm('registry', 'manage');
    if (listFrozen()) throw new ApiError(423, 'frozen', 'The voter list is frozen. Changes now go through corrections.');
    const ids = missingCandidates().map((v) => v.student_id);
    mutateDb((d) => { d.voters = d.voters.map((v) => (ids.includes(v.student_id) ? { ...v, in_latest_file: false } : v)); });
    setExt('registry.refresh_done', { ids, at: nowIso() });
    audit('registry', `${actorLabel(me)} refreshed the voter list: 38 new, 112 changed, ${ids.length} flagged as not in the latest file (none deleted)`);
    return { new_count: 38, changed_count: 112, flagged: ids.length };
  });
}

export async function freezeVoterList() {
  return handle(() => {
    const me = requirePerm('registry', 'approve');
    if (listFrozen()) throw new ApiError(409, 'already_frozen', 'The voter list is already frozen.');
    setExt('registry.frozen', true);
    audit('registry', `${actorLabel(me)} froze the voter list`);
    return { frozen: true };
  });
}

// ───────────── REG-07 Corrections ─────────────
export const CORRECTION_TYPE_LABEL: Record<Correction['type'], string> = {
  wrong_college: 'Wrong college', wrong_program_year: 'Wrong program or year', not_on_list: 'Not on the voter list',
};
export async function listCorrections() {
  return handle(() => {
    requirePerm('registry', 'manage');
    const p = currentPermissions();
    const started = getExt<Record<string, string>>('registry.cor_started_by', { 'cor-2': 'p-ana' });
    const rows = (scenario('empty_lists') ? [] : db().corrections).map((c) => {
      const v = db().voters.find((x) => x.student_id === c.student_id);
      const college_id = v?.college_id ?? DESK_COLLEGE;
      return { ...c, type_label: CORRECTION_TYPE_LABEL[c.type], college_id, college_name: collegeName(college_id), masked_id: maskStudentId(c.student_id), name: v?.name ?? null, started_by: started[c.id] ?? null };
    }).filter((c) => inScope(c.college_id));
    return { rows, frozen: listFrozen(), can_second_approve: !p.college_id };
  });
}

/** N-13: tell the student what was decided (it also shows in their Notices). */
function notifyCorrection(student_id: string, status: 'corrected' | 'not changed', reason?: string) {
  const person = db().people.find((x) => x.student_id === student_id);
  const to = person?.email_masked ?? db().activation_requests.find((r) => r.student_id === student_id)?.email_masked ?? `student ${maskStudentId(student_id)}`;
  sendEmail(to, `Your voter information: ${status}`, status === 'corrected' ? 'ELECOM checked your request and corrected your voter information.' : `ELECOM checked your request and did not change your record. Reason: ${reason}`);
}

export async function decideCorrection(input: { id: ID; decision: 'apply' | 'reject' | 'second_approve'; coc_checked?: boolean; reason?: string }) {
  return handle(() => {
    const c = db().corrections.find((x) => x.id === input.id);
    if (!c) throw new ApiError(404, 'not_found', 'We could not find this correction.');
    const v = db().voters.find((x) => x.student_id === c.student_id);
    const college_id = v?.college_id ?? DESK_COLLEGE;
    const me = requirePerm('registry', 'manage', { college_id });
    const set = (patch: Partial<Correction>) => mutateDb((d) => { d.corrections = d.corrections.map((x) => (x.id === c.id ? { ...x, ...patch } : x)); });
    const started = getExt<Record<string, string>>('registry.cor_started_by', { 'cor-2': 'p-ana' });
    if (c.status === 'applied' || c.status === 'rejected') throw new ApiError(409, 'decided', 'This correction was already decided.');
    if (input.decision === 'reject') {
      if (!input.reason?.trim()) throw new ApiError(422, 'reason_required', 'Write a reason the student will see.', { reason: 'Write a reason the student will see.' });
      set({ status: 'rejected', reason: input.reason.trim() });
      audit('registry', `${actorLabel(me)} rejected the correction for ${maskStudentId(c.student_id)}: ${input.reason.trim()}`);
      notifyCorrection(c.student_id, 'not changed', input.reason.trim());
      return { id: c.id, status: 'rejected' as const };
    }
    if (input.decision === 'apply') {
      if (!input.coc_checked) throw new ApiError(422, 'coc_unchecked', 'Tick that you checked the student’s COR before applying.', { coc_checked: 'Tick this to continue.' });
      if (c.status === 'second_approval') throw new ApiError(409, 'waiting', 'This is already waiting for a second approval.');
      if (listFrozen()) {
        set({ status: 'second_approval' });
        setExt('registry.cor_started_by', { ...started, [c.id]: me.id });
        audit('registry', `${actorLabel(me)} reviewed the correction for ${maskStudentId(c.student_id)}; it waits for a second approval`);
        return { id: c.id, status: 'second_approval' as const };
      }
      set({ status: 'applied' });
      audit('registry', `${actorLabel(me)} applied the correction for ${maskStudentId(c.student_id)}`);
      notifyCorrection(c.student_id, 'corrected');
      return { id: c.id, status: 'applied' as const };
    }
    // second approval: a different person, university scope (ELECOM head)
    const p = currentPermissions();
    if (c.status !== 'second_approval') throw new ApiError(409, 'not_waiting', 'This correction is not waiting for a second approval.');
    if (p.college_id) throw new ApiError(403, 'head_only', 'Only an ELECOM head can give the second approval.');
    if (!isSecondPerson(started[c.id], me.id)) throw new ApiError(403, 'same_person', 'A different person must give the second approval.');
    set({ status: 'applied' });
    audit('registry', `${actorLabel(me)} gave the second approval and applied the correction for ${maskStudentId(c.student_id)}`);
    notifyCorrection(c.student_id, 'corrected');
    return { id: c.id, status: 'applied' as const };
  });
}

// ───────────── REG-08 Student help ─────────────
export async function getStudentHelp(student_id: string) {
  return handle(() => {
    requirePerm('registry', 'manage');
    ensureScenarioRequests();
    const v = voterOrThrow(student_id);
    scopeOrThrow(v.college_id);
    const person = db().people.find((p) => p.student_id === student_id);
    const bounced = scenario('email_bounced') && student_id === '21-1-04834';
    const reqs = db().activation_requests.filter((r) => r.student_id === student_id).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const sent = getExt<Array<{ student_id: string; at: string; to: string }>>('registry.resends', []).filter((x) => x.student_id === student_id);
    const deliveries = [
      ...sent.map((s) => ({ at: s.at, to: s.to, kind: 'Code resent by the desk', status: (bounced ? 'bounced' : 'sent') as 'sent' | 'delivered' | 'bounced' })),
      ...reqs.map((r, i) => ({ at: r.created_at, to: r.email_masked, kind: 'Sign-up code', status: (bounced && i === 0 ? 'bounced' : r.delivery) as 'sent' | 'delivered' | 'bounced' })),
    ].sort((a, b) => b.at.localeCompare(a.at));
    return {
      voter: plain(v), email_masked: reqs.find((r) => r.status === 'pending' || r.status === 'approved')?.email_masked ?? person?.email_masked ?? null,
      requests: reqs, deliveries, bounced: deliveries[0]?.status === 'bounced', closed: registrationClosed(),
    };
  });
}

export async function changeStudentEmail(input: { student_id: string; new_email: string; id_checked: boolean; reason: string }) {
  return handle(() => {
    const v = voterOrThrow(input.student_id);
    const me = requirePerm('registry', 'manage', { college_id: v.college_id });
    const fields: Record<string, string> = {};
    if (!input.id_checked) fields.id_checked = 'Tick this after you have seen their CMU ID.';
    if (!/^\S+@\S+\.\S+$/.test(input.new_email ?? '')) fields.new_email = 'Enter a valid email address.';
    if (!input.reason?.trim()) fields.reason = 'Write a short reason.';
    if (Object.keys(fields).length) throw new ApiError(422, 'invalid', 'Fix the highlighted fields.', fields);
    const masked = maskEmail(input.new_email);
    const pending = pendingFor(v.student_id);
    if (pending.length) setRequests([pending[pending.length - 1].id], { email_masked: masked, delivery: 'sent' });
    sendEmail(masked, 'Your eHalalan code', 'Use this code to finish registering. It works for 10 minutes.', String(100000 + Math.floor(Math.random() * 900000)));
    if (v.activation_status === 'needs_attention') { setVoter(v.student_id, { activation_status: 'waiting' }, ['attention_reason']); bump(v.college_id, 'needs_attention', 'waiting'); }
    audit('registry', `${actorLabel(me)} changed the email for ${v.name} after an ID check: ${input.reason.trim()}`);
    return { email_masked: masked };
  });
}

export async function resendStudentCode(input: { student_id: string }) {
  return handle(() => {
    const v = voterOrThrow(input.student_id);
    const me = requirePerm('registry', 'manage', { college_id: v.college_id });
    const to = pendingFor(v.student_id)[0]?.email_masked ?? db().people.find((p) => p.student_id === v.student_id)?.email_masked;
    if (!to) throw new ApiError(409, 'no_email', 'This student has not registered an email yet.');
    const last = getExt<Array<{ student_id: string; at: string; to: string }>>('registry.resends', []);
    if (last.filter((x) => x.student_id === v.student_id).length >= 5) throw new ApiError(429, 'too_many', 'Too many codes sent. Try again in an hour.');
    sendEmail(to, 'Your eHalalan code', 'Use this code to finish registering. It works for 10 minutes.', String(100000 + Math.floor(Math.random() * 900000)));
    setExt('registry.resends', [...last, { student_id: v.student_id, at: nowIso(), to }]);
    audit('registry', `${actorLabel(me)} resent a code to ${v.name}`);
    return { to };
  });
}

export async function resetStudentActivation(input: { student_id: string; reason: string }) {
  return handle(() => {
    const v = voterOrThrow(input.student_id);
    const me = requirePerm('registry', 'approve', { college_id: v.college_id, sensitive: 'approve_activations' });
    if (!input.reason?.trim()) throw new ApiError(422, 'reason_required', 'Write a reason. It goes in the incident note.', { reason: 'Write a reason.' });
    const ids = db().activation_requests.filter((r) => r.student_id === v.student_id && (r.status === 'pending' || r.status === 'approved')).map((r) => r.id);
    setRequests(ids, { status: 'cancelled' });
    const prev = v.activation_status;
    setVoter(v.student_id, { activation_status: 'not_started' }, ['attention_reason']);
    if (prev !== 'not_started') bump(v.college_id, prev, 'not_started', prev === 'approved' ? -1 : 0);
    audit('registry', `${actorLabel(me)} reset the registration for ${v.name} (incident note: ${input.reason.trim()})`);
    return { student_id: v.student_id };
  });
}

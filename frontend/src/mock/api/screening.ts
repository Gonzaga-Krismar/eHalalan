// mock/api/screening.ts: candidacy screening (staff console). CNS-01…06.
// Scope: election-scoped roles (SSC screener) see that election; college heads see their college's election
// plus that college's councilor positions in the SSC election; university-wide roles see everything.
import {
  handle, ApiError, db, mutateDb, requirePerm, currentPermissions, audit, sendEmail, actorLabel, now, nowIso, getExt, setExt, scenario,
} from '../core';
import type { Application, ApplicationDocument, ApplicationStatus, Election, Party, Person, Position, DocumentRequirement, ID } from '@/data/types';

// ───────────── helpers ─────────────
function electionOf(a: Application): Election { return db().elections.find((e) => e.id === a.election_id)!; }
function positionOf(a: Application): Position { return db().positions.find((p) => p.id === a.position_id)!; }

function posVisible(pos: Position): boolean {
  const p = currentPermissions();
  const el = db().elections.find((e) => e.id === pos.election_id);
  if (p.election_id && pos.election_id !== p.election_id) return false;
  if (p.college_id) return el?.scope_college_id === p.college_id || pos.college_id === p.college_id;
  return true;
}
function visible(a: Application): boolean { return posVisible(positionOf(a)); }

function personOf(id: ID): Person | undefined { return db().people.find((p) => p.id === id); }
function nameOf(id: ID): string {
  const p = personOf(id);
  if (p) return p.display_name;
  const c = db().candidates.find((x) => x.person_id === id);
  return c?.name ?? 'Applicant';
}
function shortOf(id: ID): string { return personOf(id)?.short_name ?? nameOf(id); }
function mailTo(id: ID): string { return personOf(id)?.email_masked ?? 'student@cmu.edu.ph'; }

function getApp(id: ID): Application {
  const a = db().applications.find((x) => x.id === id);
  if (!a) throw new ApiError(404, 'not_found', 'We could not find this application.');
  if (!visible(a)) throw new ApiError(403, 'out_of_scope', "This application belongs to another election. You can only screen applications in your own scope.");
  return a;
}
function patchApp(id: ID, patch: Partial<Application>) {
  mutateDb((d) => { d.applications = d.applications.map((a) => (a.id === id ? { ...a, ...patch } : a)); });
}
function locked(a: Application): boolean { return electionOf(a).ballot_locked; }
function assertOpen(a: Application) {
  if (locked(a)) throw new ApiError(409, 'locked', 'The ballot is locked, so this application is read-only.');
}
const LIVE: ApplicationStatus[] = ['filed', 'under_review', 'needs_fixing', 'approved', 'hardcopy_not_received', 'official', 'not_fixed'];

// ───────────── shapes ─────────────
export interface ApplicationRow {
  id: ID; reference: string; name: string; initials: string; position: string; party_id: ID | null; party: string;
  election: string; status: ApplicationStatus; approvals: number; approvals_required: number; filed_at: string | null; fix_by: string | null;
}
function row(a: Application): ApplicationRow {
  const el = electionOf(a);
  const party = a.party_id ? db().parties.find((p) => p.id === a.party_id) : null;
  return {
    id: a.id, reference: a.reference, name: nameOf(a.person_id), initials: personOf(a.person_id)?.initials ?? '··',
    position: positionOf(a).name, party_id: a.party_id, party: party?.name ?? 'Independent', election: el.short_name,
    status: a.status, approvals: ['approved', 'hardcopy_not_received', 'official'].includes(a.status) ? Math.max(a.approvals.length, el.approvals_required) : a.approvals.length, approvals_required: el.approvals_required, filed_at: a.filed_at ?? null, fix_by: a.fix_by ?? null,
  };
}

// ───────────── CNS-01 dashboard ─────────────
export async function getCandidacyDashboard() {
  return handle(() => {
    requirePerm('candidacy', 'view');
    const apps = db().applications.filter(visible);
    const counts: Record<string, number> = {};
    for (const a of apps) counts[a.status] = (counts[a.status] ?? 0) + 1;
    const positions = db().positions.filter((p) => p.kind === 'race' && posVisible(p));
    const parties = db().parties.filter((p) => p.status === 'approved').map((party) => {
      const filled = positions.filter((pos) => apps.some((a) => a.position_id === pos.id && a.party_id === party.id && LIVE.includes(a.status)));
      const missing = positions.filter((pos) => !filled.includes(pos)).map((pos) => pos.name);
      return { party_id: party.id, name: party.name, filled: filled.length, total: positions.length, missing: Array.from(new Set(missing)) };
    });
    const els = db().elections.filter((e) => apps.some((a) => a.election_id === e.id));
    const deadlines = els.flatMap((e) => {
      const fc = e.milestones.find((m) => m.key === 'filing_closes');
      return [
        ...(fc ? [{ label: `${e.short_name}: filing closes`, at: fc.at }] : []),
        { label: `${e.short_name}: hardcopy due`, at: e.hardcopy.deadline },
      ];
    });
    const n = now().getTime();
    const attention = [
      { label: 'Applications waiting for a decision', count: (counts.filed ?? 0) + (counts.under_review ?? 0), to: '/console/candidacy/queue?filter=to_screen' },
      { label: 'Needs fixing, waiting on the candidate', count: counts.needs_fixing ?? 0, to: '/console/candidacy/queue?filter=needs_fixing' },
      { label: 'Approved, hardcopy not yet received', count: counts.approved ?? 0, to: '/console/candidacy/hardcopy' },
      { label: 'Fix-by date has passed', count: apps.filter((a) => a.status === 'needs_fixing' && a.fix_by && Date.parse(a.fix_by) < n).length, to: '/console/candidacy/queue?filter=needs_fixing' },
    ];
    const pendingParties = db().parties.filter((p) => p.status === 'pending').length;
    const pendingMaterials = readMaterials().filter((m) => m.status === 'pending' && apps.some((a) => a.person_id === m.person_id)).length;
    const hardcopy_venues = Array.from(new Set(els.map((e) => e.hardcopy.venue)));
    return { total: apps.length, counts, parties, deadlines, hardcopy_venues, attention, pending_parties: pendingParties, pending_materials: pendingMaterials, to_screen: (counts.filed ?? 0) + (counts.under_review ?? 0) };
  });
}

// ───────────── CNS-02 queue ─────────────
export async function listApplications(filter: { status?: string } = {}) {
  return handle(() => {
    requirePerm('candidacy', 'view');
    if (scenario('empty_lists')) return [] as ApplicationRow[];
    let apps = db().applications.filter(visible);
    if (filter.status) apps = apps.filter((a) => a.status === filter.status);
    return apps.map(row).sort((a, b) => (a.filed_at ?? '9') < (b.filed_at ?? '9') ? -1 : 1);
  });
}

// ───────────── CNS-03 review ─────────────
export interface HistoryItem { at: string; text: string }
export async function getApplication(id: ID) {
  return handle(() => {
    const me = requirePerm('candidacy', 'view');
    const a = getApp(id);
    const el = electionOf(a);
    const person = personOf(a.person_id);
    const reqs = db().document_requirements;
    const documents = reqs.map((r) => {
      const d = a.documents.find((x) => x.requirement_id === r.id);
      return { requirement: r as DocumentRequirement, status: (d?.status ?? 'missing') as ApplicationDocument['status'], file_name: d?.file_name ?? (d && d.status !== 'missing' ? `${r.id.replace('doc-', '')}-${a.reference}.pdf` : undefined), note: d?.note };
    });
    const party = a.party_id ? db().parties.find((p) => p.id === a.party_id) ?? null : null;
    const college = db().colleges.find((c) => c.id === person?.college_id) ?? null;
    const audits = db().audit.filter((x) => x.sentence.includes(a.reference)).map((x) => ({ at: x.at, text: x.sentence }));
    const history: HistoryItem[] = [
      ...(a.filed_at ? [{ at: a.filed_at, text: `${nameOf(a.person_id)} filed the application (${a.reference}).` }] : []),
      ...a.approvals.map((x) => ({ at: x.at, text: `${shortOf(x.by)} approved the application.` })),
      ...audits,
    ].sort((x, y) => (x.at < y.at ? 1 : -1));
    const recommendedBy = getExt<Record<string, ID>>('screening.recommended', {})[a.id] ?? null;
    const isLocked = el.ballot_locked;
    const open = ['filed', 'under_review'].includes(a.status);
    return {
      application: a, reference: a.reference, status: a.status,
      person: person ? { id: person.id, name: person.display_name, initials: person.initials, student_id: person.student_id ?? null, program: person.program ?? null, year_level: person.year_level ?? null, email_masked: person.email_masked ?? null } : { id: a.person_id, name: nameOf(a.person_id), initials: '··', student_id: null, program: null, year_level: null, email_masked: null },
      college_name: college?.name ?? null,
      election: el, position: positionOf(a), party: party as Party | null, documents, history,
      approvals: a.approvals.map((x) => ({ by: x.by, name: shortOf(x.by), at: x.at })),
      approvals_required: el.approvals_required,
      my_approved: a.approvals.some((x) => x.by === me.id),
      recommended_by: recommendedBy ? shortOf(recommendedBy) : null,
      locked: isLocked,
      can_decide: open && !isLocked,
      hardcopy_deadline: a.fix_by && ['approved', 'hardcopy_not_received'].includes(a.status) ? a.fix_by : el.hardcopy.deadline,
      hardcopy_venue: el.hardcopy.venue,
      contact: { preferred: a.contact.preferred, mobile: a.contact.mobile ?? null },
    };
  });
}

export async function recommend(input: { application_id: ID }) {
  return handle(() => {
    const me = requirePerm('candidacy', 'manage');
    const a = getApp(input.application_id); assertOpen(a);
    if (!['filed', 'under_review'].includes(a.status)) throw new ApiError(409, 'not_open', 'This application is not waiting for screening.');
    if (a.documents.some((d) => d.status === 'missing' || d.status === 'needs_fixing')) throw new ApiError(409, 'documents_open', 'Accept every document before you recommend this application.');
    setExt('screening.recommended', { ...getExt<Record<string, ID>>('screening.recommended', {}), [a.id]: me.id });
    patchApp(a.id, { status: 'under_review' });
    audit('candidacy', `${actorLabel(me)} recommended ${nameOf(a.person_id)}'s application for approval (${a.reference})`, a.election_id);
    return { ok: true as const };
  });
}

export async function setDocumentStatus(input: { application_id: ID; requirement_id: ID; status: 'accepted' | 'needs_fixing'; note?: string }) {
  return handle(() => {
    const me = requirePerm('candidacy', 'manage');
    const a = getApp(input.application_id); assertOpen(a);
    if (!['filed', 'under_review', 'needs_fixing'].includes(a.status)) throw new ApiError(409, 'not_open', 'This application is no longer being screened.');
    if (input.status === 'needs_fixing' && !input.note?.trim()) throw new ApiError(422, 'note_required', 'Tell the candidate what to fix.', { note: 'Add a short note.' });
    const req = db().document_requirements.find((r) => r.id === input.requirement_id);
    if (!req) throw new ApiError(404, 'not_found', 'We could not find this document.');
    const exists = a.documents.some((d) => d.requirement_id === req.id);
    const nd: ApplicationDocument = { requirement_id: req.id, status: input.status, note: input.status === 'needs_fixing' ? input.note!.trim() : undefined };
    const documents = exists ? a.documents.map((d) => (d.requirement_id === req.id ? { ...d, ...nd } : d)) : [...a.documents, nd];
    patchApp(a.id, { documents });
    audit('candidacy', `${actorLabel(me)} marked ${req.name} as ${input.status === 'accepted' ? 'accepted' : 'needs fixing'} for ${nameOf(a.person_id)} (${a.reference})`, a.election_id);
    return { ok: true as const };
  });
}

export async function sendDeficiencyNotice(input: { application_id: ID; items: Array<{ requirement_id: ID; note: string }>; note?: string; fix_by: string }) {
  return handle(() => {
    const me = requirePerm('candidacy', 'manage');
    const a = getApp(input.application_id); assertOpen(a);
    const fields: Record<string, string> = {};
    if (!input.items.length) fields.items = 'Pick at least one document.';
    if (input.items.some((i) => !i.note.trim())) fields.items = 'Add a note for each document.';
    if (!(Date.parse(input.fix_by) > now().getTime())) fields.fix_by = 'Pick a date and time in the future.';
    if (Object.keys(fields).length) throw new ApiError(422, 'invalid', 'Please fix the highlighted items.', fields);
    const documents = a.documents.map((d) => {
      const it = input.items.find((i) => i.requirement_id === d.requirement_id);
      return it ? { ...d, status: 'needs_fixing' as const, note: it.note.trim() } : d;
    });
    patchApp(a.id, { status: 'needs_fixing', fix_by: input.fix_by, documents, approvals: [] });
    const names = input.items.map((i) => db().document_requirements.find((r) => r.id === i.requirement_id)?.name ?? i.requirement_id).join(', ');
    audit('candidacy', `${actorLabel(me)} sent a deficiency notice to ${nameOf(a.person_id)} (${a.reference}): ${names}`, a.election_id);
    sendEmail(mailTo(a.person_id), 'Your application needs fixing', `Please fix: ${names}. Fix by ${input.fix_by.slice(0, 10)}. ${input.note ?? ''}`.trim());
    return { ok: true as const };
  });
}

export async function extendDeadline(input: { application_id: ID; fix_by: string; reason?: string }) {
  return handle(() => {
    const me = requirePerm('candidacy', 'manage');
    const a = getApp(input.application_id); assertOpen(a);
    if (!['needs_fixing', 'not_fixed', 'approved', 'hardcopy_not_received'].includes(a.status)) throw new ApiError(409, 'not_extendable', 'There is no open deadline on this application.');
    if (!(Date.parse(input.fix_by) > now().getTime())) throw new ApiError(422, 'invalid', 'Pick a date and time in the future.', { fix_by: 'Pick a date and time in the future.' });
    const status: ApplicationStatus = a.status === 'not_fixed' ? 'needs_fixing' : a.status === 'hardcopy_not_received' ? 'approved' : a.status;
    patchApp(a.id, { fix_by: input.fix_by, status });
    audit('candidacy', `${actorLabel(me)} extended the deadline for ${nameOf(a.person_id)} (${a.reference}) to ${input.fix_by.slice(0, 16).replace('T', ' ')}${input.reason ? `: ${input.reason}` : ''}`, a.election_id);
    sendEmail(mailTo(a.person_id), 'Your deadline was extended', `ELECOM extended your deadline to ${input.fix_by.slice(0, 10)}.`);
    return { ok: true as const };
  });
}

export async function approveApplication(input: { application_id: ID }) {
  return handle(() => {
    const me = requirePerm('candidacy', 'approve');
    const a = getApp(input.application_id); assertOpen(a);
    const el = electionOf(a);
    if (!['filed', 'under_review'].includes(a.status)) throw new ApiError(409, 'not_open', 'This application is not waiting for a decision.');
    if (a.approvals.some((x) => x.by === me.id)) throw new ApiError(409, 'same_approver', 'You already approved this.');
    if (a.documents.some((d) => d.status === 'missing' || d.status === 'needs_fixing')) throw new ApiError(409, 'documents_open', 'Every document must be accepted before approval.');
    const approvals = [...a.approvals, { by: me.id, at: nowIso() }];
    const done = approvals.length >= el.approvals_required;
    patchApp(a.id, { approvals, status: done ? 'approved' : 'under_review', fix_by: done ? el.hardcopy.deadline : a.fix_by });
    audit('candidacy', `${actorLabel(me)} approved ${nameOf(a.person_id)}'s application (${a.reference}): ${approvals.length} of ${el.approvals_required} approvals`, a.election_id);
    if (done) sendEmail(mailTo(a.person_id), 'Your application is approved', `Approved online. Submit your hardcopy by Apr 9, 5:00 PM at ${el.hardcopy.venue}.`);
    return { approvals: approvals.length, required: el.approvals_required, approved: done };
  });
}

export async function denyApplication(input: { application_id: ID; reason: string }) {
  return handle(() => {
    const me = requirePerm('candidacy', 'approve');
    const a = getApp(input.application_id); assertOpen(a);
    if (!input.reason.trim()) throw new ApiError(422, 'reason_required', 'Write the reason the candidate will see.', { reason: 'A reason is required.' });
    if (['denied', 'official', 'withdrawn', 'disqualified'].includes(a.status)) throw new ApiError(409, 'closed', 'This application is already closed.');
    patchApp(a.id, { status: 'denied', denial_reason: input.reason.trim(), approvals: [] });
    audit('candidacy', `${actorLabel(me)} denied ${nameOf(a.person_id)}'s application (${a.reference}): ${input.reason.trim()}`, a.election_id);
    sendEmail(mailTo(a.person_id), 'Your application was not approved', `Reason: ${input.reason.trim()}`);
    return { ok: true as const };
  });
}

// ───────────── CNS-04 hardcopy desk ─────────────
export async function findByReference(reference: string) {
  return handle(() => {
    requirePerm('candidacy', 'manage');
    const ref = reference.trim().toUpperCase();
    const a = db().applications.find((x) => x.reference.toUpperCase() === ref);
    if (!a) throw new ApiError(404, 'not_found', `No application has the reference ${reference.trim() || '(empty)'}. Check the code on the print pack.`);
    if (!visible(a)) throw new ApiError(403, 'out_of_scope', 'This application belongs to another election.');
    const el = electionOf(a);
    const person = personOf(a.person_id);
    return {
      id: a.id, reference: a.reference, name: nameOf(a.person_id), initials: person?.initials ?? '··', student_id: person?.student_id ?? null,
      position: positionOf(a).name, party: a.party_id ? db().parties.find((p) => p.id === a.party_id)?.name ?? 'Independent' : 'Independent',
      election: el.short_name, status: a.status, deadline: a.fix_by ?? el.hardcopy.deadline, venue: el.hardcopy.venue,
    };
  });
}

export async function markHardcopyReceived(input: { reference: string }) {
  return handle(() => {
    const me = requirePerm('candidacy', 'manage');
    const ref = input.reference.trim().toUpperCase();
    const a = db().applications.find((x) => x.reference.toUpperCase() === ref);
    if (!a) throw new ApiError(404, 'not_found', 'We could not find this reference.');
    getApp(a.id); assertOpen(a);
    if (a.status === 'official') throw new ApiError(409, 'already_official', 'Hardcopy was already received. This candidate is official.');
    if (!['approved', 'hardcopy_not_received'].includes(a.status)) throw new ApiError(409, 'not_approved', 'This application is not approved online yet, so it cannot receive a hardcopy.');
    patchApp(a.id, { status: 'official' });
    const sid = personOf(a.person_id)?.student_id;
    mutateDb((d) => { d.voters = d.voters.map((v) => (v.person_id === a.person_id || (sid && v.student_id === sid) ? { ...v, activation_status: 'approved' as const, attention_reason: undefined } : v)); });
    audit('candidacy', `${actorLabel(me)} received the hardcopy for ${nameOf(a.person_id)} (${a.reference}): official candidate and registration approved`, a.election_id);
    sendEmail(mailTo(a.person_id), "You're an official candidate", 'ELECOM received your hardcopy. You are an official candidate and your online registration is approved.');
    return { reference: a.reference, name: nameOf(a.person_id) };
  });
}

// ───────────── CNS-05 parties ─────────────
export async function listStaffParties() {
  return handle(() => {
    requirePerm('candidacy', 'view');
    return (scenario('empty_lists') ? [] : db().parties).map((p) => ({
      ...p,
      reps: p.rep_ids.map((id) => nameOf(id)),
      watchers: p.watcher_ids.map((id) => nameOf(id)),
      slate_count: db().applications.filter((a) => a.party_id === p.id && LIVE.includes(a.status)).length,
    }));
  });
}

export async function decideParty(input: { party_id: ID; decision: 'approve' | 'reject'; reason?: string }) {
  return handle(() => {
    const me = requirePerm('candidacy', 'manage');
    const p = db().parties.find((x) => x.id === input.party_id);
    if (!p) throw new ApiError(404, 'not_found', 'We could not find this party.');
    if (p.status !== 'pending') throw new ApiError(409, 'not_pending', 'This party is not waiting for a decision.');
    if (input.decision === 'reject' && !input.reason?.trim()) throw new ApiError(422, 'reason_required', 'Write the reason the party will see.', { reason: 'A reason is required.' });
    mutateDb((d) => { d.parties = d.parties.map((x) => (x.id === p.id ? { ...x, status: input.decision === 'approve' ? 'approved' : 'rejected', decision_reason: input.decision === 'reject' ? input.reason!.trim() : undefined } : x)); });
    audit('candidacy', `${actorLabel(me)} ${input.decision === 'approve' ? 'approved' : 'rejected'} ${p.name}${input.decision === 'reject' ? `: ${input.reason!.trim()}` : ''}`);
    for (const id of p.rep_ids) sendEmail(mailTo(id), input.decision === 'approve' ? `${p.name} is approved` : `${p.name} was not approved`, input.decision === 'approve' ? 'Your party can now take candidates.' : `Reason: ${input.reason!.trim()}`);
    return { ok: true as const };
  });
}

// ───────────── CNS-06 materials ─────────────
// Student submissions (CAN-08) live under 'candidacy.materials'; the other candidates' demo items under 'screening.materials'.
type Material = import('./candidacy').Material;
const OTHER_MATERIALS: Material[] = [
  { id: 'smat-1', person_id: 'p-cand-02', kind: 'video', caption: 'Two-minute platform video', url: 'https://example.org/video/platform', submitted_at: '2027-04-05T11:05:00+08:00', status: 'pending' },
  { id: 'smat-2', person_id: 'p-cand-03', kind: 'image', caption: 'Flyer for the open forum', url: 'https://example.org/forum-flyer.jpg', submitted_at: '2027-04-06T08:40:00+08:00', status: 'pending' },
  { id: 'smat-3', person_id: 'p-cand-12', kind: 'image', caption: 'College C meet-the-candidate banner', url: 'https://example.org/colc-banner.png', submitted_at: '2027-04-06T10:10:00+08:00', status: 'pending' },
  { id: 'smat-4', person_id: 'p-cand-05', kind: 'image', caption: 'Tarpaulin design', url: 'https://example.org/tarpaulin.png', submitted_at: '2027-04-04T15:00:00+08:00', status: 'approved' },
];
// Same fallback as mock/api/candidacy.ts, so both sides show the same list before anything is written.
const STUDENT_MATERIALS: Material[] = [
  { id: 'mat-1', person_id: 'p-carlo', kind: 'image', url: 'https://example.org/carlo-poster.png', caption: 'Library hours poster', status: 'approved', submitted_at: '2027-04-10T10:00:00+08:00' },
  { id: 'mat-2', person_id: 'p-carlo', kind: 'video', url: 'https://example.org/carlo-intro', caption: 'Meet Carlo, 60-second intro', status: 'rejected', reason: 'The video is longer than the 90-second limit.', submitted_at: '2027-04-11T09:00:00+08:00' },
];
const STORES = [['candidacy.materials', STUDENT_MATERIALS], ['screening.materials', OTHER_MATERIALS]] as const;
function readMaterials(): Material[] {
  const n = now().getTime();
  // Never show a submission dated after the demo clock (e.g. at the Apr 6 moment).
  return STORES.flatMap(([key, fallback]) => getExt<Material[]>(key, fallback)).filter((m) => Date.parse(m.submitted_at) <= n);
}
function appOfPerson(personId: ID): Application | undefined {
  const mine = db().applications.filter((a) => a.person_id === personId);
  return mine.find((a) => LIVE.includes(a.status)) ?? mine[0];
}

export async function listMaterials() {
  return handle(() => {
    requirePerm('candidacy', 'approve');
    return (scenario('empty_lists') ? [] : readMaterials()).flatMap((m) => {
      const a = appOfPerson(m.person_id);
      return a && visible(a) ? [{ ...m, name: nameOf(m.person_id), position: positionOf(a).name, reference: a.reference }] : [];
    }).sort((x, y) => (x.submitted_at < y.submitted_at ? -1 : 1));
  });
}

export async function decideMaterial(input: { material_id: ID; decision: 'approve' | 'reject'; reason?: string }) {
  return handle(() => {
    const me = requirePerm('candidacy', 'approve');
    const m = readMaterials().find((x) => x.id === input.material_id);
    const owner = m && appOfPerson(m.person_id);
    if (!m || !owner) throw new ApiError(404, 'not_found', 'We could not find this material.');
    const a = getApp(owner.id);
    if (m.status !== 'pending') throw new ApiError(409, 'decided', 'Someone already decided this.');
    if (input.decision === 'reject' && !input.reason?.trim()) throw new ApiError(422, 'reason_required', 'Write the reason the candidate will see.', { reason: 'A reason is required.' });
    for (const [key, fallback] of STORES) {
      const list = getExt<Material[]>(key, fallback);
      if (list.some((x) => x.id === m.id)) setExt(key, list.map((x) => (x.id === m.id ? { ...x, status: input.decision === 'approve' ? 'approved' as const : 'rejected' as const, reason: input.decision === 'reject' ? input.reason!.trim() : undefined } : x)));
    }
    audit('candidacy', `${actorLabel(me)} ${input.decision === 'approve' ? 'approved' : 'rejected'} campaign material "${m.caption}" from ${nameOf(a.person_id)} (${a.reference})`, a.election_id);
    sendEmail(mailTo(a.person_id), input.decision === 'approve' ? 'Your campaign material is approved' : 'Your campaign material was not approved', input.decision === 'approve' ? m.caption : `Reason: ${input.reason!.trim()}`);
    return { ok: true as const };
  });
}

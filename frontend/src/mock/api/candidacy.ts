// mock/api/candidacy.ts: student-side candidacy and party endpoints. See docs/mock-api.md §3.
import { handle, ApiError, db, mutateDb, requireStudent, audit, sendEmail, nowIso, getExt, setExt, nextId } from '../core';
import type { Application, ApplicationDocument, Party, Person, ID } from '@/data/types';

const SSC = 'el-ssc-2027';
const FILE_RE = /\.(pdf|jpe?g|png)$/i;

function myApp(me: Person): Application | null {
  return db().applications.find((a) => a.person_id === me.id && a.election_id.endsWith('2027')) ?? null;
}
function milestone(electionId: ID, key: string): string | null {
  return db().elections.find((e) => e.id === electionId)?.milestones.find((m) => m.key === key)?.at ?? null;
}
function filingInfo(electionId: ID) {
  const el = db().elections.find((e) => e.id === electionId)!;
  return { election: el, filing_open: el.phase === 'preparation', filing_opens: milestone(electionId, 'filing_opens'), filing_closes: milestone(electionId, 'filing_closes'), phase: el.phase };
}
const ACTIVE = ['filed', 'under_review', 'needs_fixing', 'not_fixed', 'approved', 'hardcopy_not_received', 'official'];
export function isActiveApplication(a: Application | null): boolean { return !!a && ACTIVE.includes(a.status); }

function emptyDocs(): ApplicationDocument[] { return db().document_requirements.map((r) => ({ requirement_id: r.id, status: 'missing' as const })); }

function ensureDraft(me: Person): Application {
  const existing = myApp(me);
  if (existing && existing.status === 'draft') return existing;
  if (existing && existing.status !== 'withdrawn' && existing.status !== 'denied') throw new ApiError(409, 'already_filed', 'You already have an application. Open your tracker to follow it.');
  const app: Application = {
    id: nextId('app'), reference: `COC-2027-${String(200 + Math.floor(Math.random() * 90)).padStart(4, '0')}`, person_id: me.id, election_id: SSC,
    position_id: '', party_id: null, slate_status: 'not_applicable', status: 'draft', documents: emptyDocs(), approvals: [], filed_at: null, draft_step: 1,
    profile: { bio: '', platform: '', photo_ready: false }, contact: { preferred: 'email' },
  };
  mutateDb((d) => { d.applications = [...d.applications.filter((a) => a.id !== existing?.id), app]; });
  return app;
}

function patchApp(id: ID, fn: (a: Application) => Application): Application {
  let out!: Application;
  mutateDb((d) => { d.applications = d.applications.map((a) => (a.id === id ? (out = fn(a)) : a)); });
  return out;
}

// ───────────── Filing ─────────────
export async function getFilingGuide(electionId: ID = SSC) {
  return handle(() => {
    requireStudent();
    const d = db();
    return { ...filingInfo(electionId), requirements: d.document_requirements, positions: d.positions.filter((p) => p.election_id === electionId && p.kind === 'race') };
  }, { fast: true });
}

export async function getMyApplication() {
  return handle(() => {
    const me = requireStudent();
    const d = db();
    const application = myApp(me);
    const info = filingInfo(application?.election_id ?? SSC);
    const position = application ? d.positions.find((p) => p.id === application.position_id) ?? null : null;
    const party = application?.party_id ? d.parties.find((p) => p.id === application.party_id) ?? null : null;
    const parties = d.parties.filter((p) => p.status === 'approved' || p.id === application?.party_id);
    const positions = d.positions.filter((p) => p.election_id === info.election.id && p.kind === 'race' && (!p.college_id || p.college_id === me.college_id));
    const messages: Array<{ at: string; text: string }> = [];
    if (application?.status === 'approved' || application?.status === 'official') messages.push({ at: '2027-04-06T14:00:00+08:00', text: 'Approved. Please sign each page of the print pack before you bring it.' });
    if (application?.status === 'needs_fixing') messages.push({ at: '2027-04-05T09:30:00+08:00', text: application.documents.find((x) => x.status === 'needs_fixing')?.note ?? 'Please fix the flagged document.' });
    if (application?.status === 'denied' && application.denial_reason) messages.push({ at: application.filed_at ?? nowIso(), text: application.denial_reason });
    return {
      application, ...info, requirements: d.document_requirements, position, party, parties, positions, messages, person: me,
      hardcopy_due: milestone(info.election.id, 'official_list'), ballot_locked: info.election.ballot_locked,
      active: isActiveApplication(application),
    };
  }, { fast: true });
}

export async function saveDraft(patch: { position_id?: ID; party_id?: ID | null; profile?: Partial<Application['profile']>; contact?: Partial<Application['contact']>; draft_step?: number }) {
  return handle(() => {
    const me = requireStudent();
    if (!filingInfo(SSC).filing_open) throw new ApiError(409, 'filing_closed', 'Filing is closed. You can no longer change a draft.');
    const cur = ensureDraft(me);
    const app = patchApp(cur.id, (a) => ({
      ...a,
      position_id: patch.position_id ?? a.position_id,
      party_id: patch.party_id !== undefined ? patch.party_id : a.party_id,
      slate_status: patch.party_id !== undefined ? (patch.party_id ? 'waiting' : 'not_applicable') : a.slate_status,
      profile: { ...a.profile, ...patch.profile },
      contact: { ...a.contact, ...patch.contact },
      draft_step: Math.max(a.draft_step ?? 1, patch.draft_step ?? 1),
    }));
    return { saved_at: nowIso(), application: app };
  }, { fast: true });
}

export async function uploadDocument(input: { requirement_id: ID; file_name: string; size_mb: number }) {
  return handle(() => {
    const me = requireStudent();
    if (!filingInfo(SSC).filing_open) throw new ApiError(409, 'filing_closed', 'Filing is closed.');
    const req = db().document_requirements.find((r) => r.id === input.requirement_id);
    if (!req) throw new ApiError(404, 'not_found', 'We could not find this document.');
    if (input.size_mb > req.max_mb) throw new ApiError(413, 'too_large', `This file is ${Math.round(input.size_mb * 10) / 10} MB. The limit is ${req.max_mb} MB.`);
    const ext = input.file_name.split('.').pop()?.toLowerCase() ?? '';
    if (!FILE_RE.test(input.file_name) || !req.file_types.includes(ext === 'jpeg' ? 'jpg' : ext)) {
      throw new ApiError(415, 'bad_type', `Use a ${req.file_types.map((t) => t.toUpperCase()).join(', ')} file.`);
    }
    const cur = ensureDraft(me);
    patchApp(cur.id, (a) => ({
      ...a,
      documents: a.documents.some((x) => x.requirement_id === req.id)
        ? a.documents.map((x) => (x.requirement_id === req.id ? { requirement_id: req.id, status: 'uploaded' as const, file_name: input.file_name } : x))
        : [...a.documents, { requirement_id: req.id, status: 'uploaded' as const, file_name: input.file_name }],
    }));
    setExt(`candidacy.size.${cur.id}.${req.id}`, input.size_mb);
    audit('candidacy', `${me.short_name} uploaded ${req.name} (${input.file_name})`, SSC);
    return { requirement_id: req.id, file_name: input.file_name, size_mb: input.size_mb };
  });
}

export async function submitApplication() {
  return handle(() => {
    const me = requireStudent();
    const info = filingInfo(SSC);
    if (!info.filing_open) throw new ApiError(409, 'filing_closed', 'Filing is closed, so you can no longer submit.');
    const a = myApp(me);
    if (!a || a.status !== 'draft') throw new ApiError(409, 'no_draft', 'There is no draft to submit.');
    const fields: Record<string, string> = {};
    if (!a.position_id) fields.position = 'Choose a position.';
    if (!a.profile.bio.trim()) fields.bio = 'Write a short bio.';
    const missing = db().document_requirements.filter((r) => r.required && !a.documents.some((x) => x.requirement_id === r.id && x.status !== 'missing'));
    if (missing.length) fields.documents = `Upload: ${missing.map((m) => m.name).join(', ')}.`;
    if (Object.keys(fields).length) throw new ApiError(422, 'incomplete', 'Some steps are not finished yet.', fields);
    const filed = patchApp(a.id, (x) => ({ ...x, status: 'filed', filed_at: nowIso(), draft_step: 5 }));
    audit('candidacy', `${me.short_name} filed an application (${filed.reference})`, SSC);
    sendEmail(me.email_masked ?? 'you', 'We received your application', `Filed (not yet approved). Reference ${filed.reference}.`);
    return { reference: filed.reference, status: 'filed' as const, filed_at: filed.filed_at!, text: `Filed (not yet approved). Reference ${filed.reference}.` };
  });
}

export async function fixDeficiency(input: { requirement_id: ID; file_name: string }) {
  return handle(() => {
    const me = requireStudent();
    const a = myApp(me);
    if (!a || a.status !== 'needs_fixing') throw new ApiError(409, 'nothing_to_fix', 'Nothing needs fixing right now.');
    const doc = a.documents.find((x) => x.requirement_id === input.requirement_id);
    if (!doc || doc.status !== 'needs_fixing') throw new ApiError(403, 'locked', 'This document is locked. Only flagged documents can be replaced.');
    if (!FILE_RE.test(input.file_name)) throw new ApiError(415, 'bad_type', 'Use a PDF, JPG or PNG file.');
    const next = patchApp(a.id, (x) => {
      const documents = x.documents.map((d) => (d.requirement_id === input.requirement_id ? { requirement_id: d.requirement_id, status: 'uploaded' as const, file_name: input.file_name } : d));
      const left = documents.some((d) => d.status === 'needs_fixing');
      return { ...x, documents, status: left ? 'needs_fixing' : 'under_review', fix_by: left ? x.fix_by : null };
    });
    audit('candidacy', `${me.short_name} replaced a flagged document (${input.file_name})`, a.election_id);
    return { status: next.status };
  });
}

export async function withdrawApplication(input: { reason: string }) {
  return handle(() => {
    const me = requireStudent();
    const a = myApp(me);
    if (!a || !isActiveApplication(a)) throw new ApiError(409, 'nothing_to_withdraw', 'You have no active application to withdraw.');
    const locked = db().elections.find((e) => e.id === a.election_id)?.ballot_locked ?? false;
    patchApp(a.id, (x) => ({ ...x, status: 'withdrawn' }));
    audit('candidacy', `${me.short_name} withdrew application ${a.reference}${input.reason ? `: ${input.reason}` : ''}`, a.election_id);
    return { status: 'withdrawn' as const, name_stays_on_ballot: locked };
  });
}

// ───────────── Campaign materials ─────────────
export interface Material { id: ID; person_id: ID; kind: 'image' | 'video'; url: string; caption: string; status: 'pending' | 'approved' | 'rejected'; reason?: string; submitted_at: string }
function materials(): Material[] {
  return getExt<Material[]>('candidacy.materials', [
    { id: 'mat-1', person_id: 'p-carlo', kind: 'image', url: 'https://example.org/carlo-poster.png', caption: 'Library hours poster', status: 'approved', submitted_at: '2027-04-10T10:00:00+08:00' },
    { id: 'mat-2', person_id: 'p-carlo', kind: 'video', url: 'https://example.org/carlo-intro', caption: 'Meet Carlo, 60-second intro', status: 'rejected', reason: 'The video is longer than the 90-second limit.', submitted_at: '2027-04-11T09:00:00+08:00' },
  ]);
}
export async function listMyMaterials() {
  return handle(() => {
    const me = requireStudent();
    const a = myApp(me);
    const locked = db().elections.find((e) => e.id === (a?.election_id ?? SSC))?.ballot_locked ?? false;
    return { items: materials().filter((m) => m.person_id === me.id), locked, eligible: !!a && ['approved', 'hardcopy_not_received', 'official'].includes(a.status) };
  }, { fast: true });
}
export async function submitMaterial(input: { kind: 'image' | 'video'; url: string; caption: string }) {
  return handle(() => {
    const me = requireStudent();
    const a = myApp(me);
    if (!a || !isActiveApplication(a)) throw new ApiError(409, 'no_application', 'You need an active application to add materials.');
    if (db().elections.find((e) => e.id === a.election_id)?.ballot_locked) throw new ApiError(409, 'locked', 'Materials are locked since the ballot lock.');
    const fields: Record<string, string> = {};
    if (!/^https?:\/\/\S+\.\S+/.test(input.url.trim())) fields.url = 'Paste a link that starts with https://';
    if (!input.caption.trim()) fields.caption = 'Add a short caption.';
    if (Object.keys(fields).length) throw new ApiError(422, 'invalid', 'Please check the highlighted fields.', fields);
    const m: Material = { id: nextId('mat'), person_id: me.id, kind: input.kind, url: input.url.trim(), caption: input.caption.trim(), status: 'pending', submitted_at: nowIso() };
    setExt('candidacy.materials', [m, ...materials()]);
    audit('candidacy', `${me.short_name} submitted a campaign material`, a.election_id);
    return m;
  });
}

// ───────────── Party ─────────────
function requireRep(me: Person): Party {
  const party = db().parties.find((p) => p.rep_ids.includes(me.id));
  if (!party) throw new ApiError(403, 'forbidden', 'This page is for party representatives.');
  return party;
}
type Slate = 'waiting' | 'confirmed' | 'declined';
function effectiveSlate(a: Application): Slate {
  if (getExt<Record<ID, boolean>>('candidacy.slate_decided', {})[a.id]) return a.slate_status as Slate;
  if (['filed', 'under_review'].includes(a.status)) return 'waiting';
  return a.slate_status === 'not_applicable' ? 'waiting' : (a.slate_status as Slate);
}

export async function getMyParty() {
  return handle(() => {
    const me = requireStudent();
    const d = db();
    const party = d.parties.find((p) => p.rep_ids.includes(me.id)) ?? null;
    if (!party) {
      if (!me.capabilities?.includes('party_rep')) throw new ApiError(403, 'forbidden', 'This page is for party representatives.');
      return { party: null, reps: [], watchers: [], slate: [], decisions_open: false, filing_closes: milestone(SSC, 'filing_closes'), reasons: {} as Record<ID, string> };
    }
    const el = d.elections.find((e) => e.id === SSC)!;
    const reasons = getExt<Record<ID, string>>('candidacy.slate_reasons', {});
    const members = d.applications.filter((a) => a.party_id === party.id && a.election_id === SSC && !['draft', 'withdrawn', 'denied'].includes(a.status)).map((a) => ({
      application_id: a.id, person: d.people.find((p) => p.id === a.person_id)!, position_id: a.position_id,
      position: d.positions.find((p) => p.id === a.position_id)?.name ?? '', status: a.status, slate: effectiveSlate(a), reason: reasons[a.id],
    }));
    const slate = d.positions.filter((p) => p.election_id === SSC && p.kind === 'race' && !p.college_id).map((p) => ({ position: p, members: members.filter((m) => m.position_id === p.id) }));
    return {
      party, reps: d.people.filter((p) => party.rep_ids.includes(p.id)), watchers: d.people.filter((p) => party.watcher_ids.includes(p.id)), slate,
      decisions_open: el.phase === 'preparation' || el.phase === 'screening', filing_closes: milestone(SSC, 'filing_closes'), reasons,
    };
  }, { fast: true });
}

export async function registerParty(input: { name: string; acronym: string; color_key: Party['color_key']; officers: string[]; platform: string }) {
  return handle(() => {
    const me = requireStudent();
    const d = db();
    const mine = d.parties.find((p) => p.rep_ids.includes(me.id));
    if (mine && mine.status !== 'rejected') throw new ApiError(409, 'has_party', 'You already represent a party.');
    const fields: Record<string, string> = {};
    const name = input.name.trim(); const acr = input.acronym.trim().toUpperCase();
    if (!name) fields.name = 'Enter the party name.';
    else if (d.parties.some((p) => p.name.toLowerCase() === name.toLowerCase() && p.id !== mine?.id)) fields.name = 'A party with this name already exists.';
    if (!acr) fields.acronym = 'Enter an acronym.';
    else if (d.parties.some((p) => p.acronym === acr && p.id !== mine?.id)) fields.acronym = 'This acronym is already taken.';
    const officers = input.officers.map((o) => o.trim()).filter(Boolean);
    if (officers.length < 3) fields.officers = 'List at least 3 officers.';
    if (Object.keys(fields).length) throw new ApiError(422, 'invalid', 'Please check the highlighted fields.', fields);
    const party: Party = { id: mine?.id ?? nextId('pty'), name, acronym: acr, color_key: input.color_key, status: 'pending', rep_ids: [me.id], watcher_ids: [], platform: input.platform.trim() };
    mutateDb((x) => {
      x.parties = mine ? x.parties.map((p) => (p.id === mine.id ? party : p)) : [...x.parties, party];
      x.people = x.people.map((p) => (p.id === me.id ? { ...p, party_id: party.id } : p));
    });
    setExt(`candidacy.officers.${party.id}`, officers);
    audit('candidacy', `${me.short_name} registered ${name} for approval`, SSC);
    return party;
  });
}

export async function decideSlateMember(input: { application_id: ID; decision: 'confirm' | 'decline'; reason?: string }) {
  return handle(() => {
    const me = requireStudent();
    const party = requireRep(me);
    const a = db().applications.find((x) => x.id === input.application_id);
    if (!a || a.party_id !== party.id) throw new ApiError(404, 'not_found', 'We could not find this candidate in your slate.');
    const el = db().elections.find((e) => e.id === a.election_id)!;
    if (el.phase !== 'preparation' && el.phase !== 'screening') throw new ApiError(409, 'closed', 'Slate decisions closed when filing closed.');
    if (input.decision === 'decline' && !input.reason?.trim()) throw new ApiError(422, 'reason_required', 'Give a reason so the candidate knows what to do.', { reason: 'Give a reason.' });
    const slate = input.decision === 'confirm' ? 'confirmed' : 'declined';
    mutateDb((d) => { d.applications = d.applications.map((x) => (x.id === a.id ? { ...x, slate_status: slate } : x)); });
    setExt('candidacy.slate_decided', { ...getExt<Record<ID, boolean>>('candidacy.slate_decided', {}), [a.id]: true });
    if (input.decision === 'decline') setExt('candidacy.slate_reasons', { ...getExt<Record<ID, string>>('candidacy.slate_reasons', {}), [a.id]: input.reason!.trim() });
    const person = db().people.find((p) => p.id === a.person_id);
    audit('candidacy', `${me.short_name} ${slate} ${person?.short_name ?? 'a candidate'} on the ${party.name} slate`, a.election_id);
    sendEmail(person?.email_masked ?? 'candidate', input.decision === 'confirm' ? `${party.name} confirmed your slate spot` : `${party.name} declined your slate spot`,
      input.decision === 'confirm' ? 'Your party confirmed you.' : `Reason: ${input.reason}. You can switch to Independent until filing closes.`);
    return { application_id: a.id, slate };
  });
}

export async function nameWatcher(input: { person_id?: ID; name?: string }) {
  return handle(() => {
    const me = requireStudent();
    const party = requireRep(me);
    if (party.watcher_ids.length >= 3) throw new ApiError(409, 'max_watchers', 'A party can name up to 3 watchers.');
    let person = input.person_id ? db().people.find((p) => p.id === input.person_id) : undefined;
    if (input.person_id && !person) throw new ApiError(404, 'not_found', 'We could not find this person.');
    if (person && (person.kind !== 'student' || person.role_ids?.some((r) => r !== 'role-watcher'))) throw new ApiError(422, 'not_allowed', 'Staff and officers cannot be party watchers.');
    if (person && party.watcher_ids.includes(person.id)) throw new ApiError(409, 'duplicate', 'This person is already a watcher.');
    if (!person) {
      const name = (input.name ?? '').trim();
      if (!name) throw new ApiError(422, 'name_required', 'Enter the watcher’s name.', { name: 'Enter a name.' });
      const parts = name.split(/\s+/);
      person = { id: nextId('p-w'), display_name: name, short_name: parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : name, initials: parts.map((x) => x[0]).slice(0, 2).join('').toUpperCase(), kind: 'student' };
      const created = person;
      mutateDb((d) => { d.people = [...d.people, created]; });
    }
    const pid = person.id;
    mutateDb((d) => {
      d.people = d.people.map((p) => (p.id === pid ? { ...p, role_ids: ['role-watcher'], party_id: party.id, title: `${party.name} watcher` } : p));
      d.parties = d.parties.map((p) => (p.id === party.id ? { ...p, watcher_ids: [...p.watcher_ids, pid] } : p));
    });
    audit('candidacy', `${me.short_name} named ${person.display_name} as a ${party.name} watcher`, SSC);
    return { person_id: pid };
  });
}


/** BR-37: a candidate declined by their party may switch to Independent until filing closes. */
export async function switchToIndependent() {
  return handle(() => {
    const me = requireStudent();
    const a = myApp(me);
    if (!a || a.slate_status !== 'declined') throw new ApiError(409, 'not_declined', 'You can only switch after your party declines you.');
    if (!filingInfo(a.election_id).filing_open) throw new ApiError(409, 'filing_closed', 'Filing is closed, so you can no longer switch.');
    patchApp(a.id, (x) => ({ ...x, party_id: null, slate_status: 'not_applicable' }));
    audit('candidacy', `${me.short_name} switched to Independent (${a.reference})`, a.election_id);
    return { party_id: null };
  });
}

// mock/api/student.ts: endpoints owned by the "student" area (sign-in, registration, ballots, notices, cases).
// Codes are 6 digits and go to the Demo inbox. Ballot choices are validated but NEVER stored (BR-61).
import { handle, ApiError, db, mutateDb, requireStudent, currentUser, audit, sendEmail, now, nowIso, getExt, setExt, scenario, nextId } from '../core';
import { ballotsFor, STUDENT_ID_RE, maskStudentId } from '../rules';
import { setActor } from './shared';
import type { ActivationRequest, Candidate, Case, Correction, Election, ID, Participation, Party, Person, Position } from '@/data/types';

// ───────────── helpers ─────────────
const sixDigits = () => String(Math.floor(100000 + Math.random() * 900000));
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rnd = (n: number) => Array.from({ length: n }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
const newReference = () => `${rnd(3)}-${rnd(3)}-${rnd(2)}`;
const LEA_REFS: Record<string, string> = { 'el-ssc-2027': '7KQ-4P2-XM', 'el-colc-2027': '3HD-9WT-LP' };
const normId = (s: string) => s.trim();
const personByStudentId = (sid: string): Person | undefined => db().people.find((p) => p.student_id === sid);
const fmtCountdown = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function checkId(id: string) {
  if (!STUDENT_ID_RE.test(id)) throw new ApiError(422, 'bad_id', 'Use the format 21-1-04834.', { student_id: 'Use the format 21-1-04834.' });
}

interface CodeEntry { code: string; email: string; expires: number; tries: number; locked_until: number; sent_at: number; sent_count: number; sent_hour_start: number }
type CodeBook = Record<string, CodeEntry>;
function issueCode(key: string, email: string, subject: string, to: string): void {
  const book = getExt<CodeBook>('student.codes', {});
  const prev = book[key];
  const t = Date.now();
  if (prev && t - prev.sent_at < 60_000 && prev.email === email && prev.expires > t) {
    throw new ApiError(429, 'resend_wait', `You can ask for a new code in ${Math.ceil((60_000 - (t - prev.sent_at)) / 1000)} seconds.`);
  }
  const hourStart = prev && t - prev.sent_hour_start < 3_600_000 ? prev.sent_hour_start : t;
  const count = prev && hourStart === prev.sent_hour_start ? prev.sent_count : 0;
  if (count >= 5) throw new ApiError(429, 'too_many_codes', 'You have asked for too many codes. Try again in an hour or visit your college desk.');
  const code = sixDigits();
  setExt('student.codes', { ...book, [key]: { code, email, expires: t + 10 * 60_000, tries: 0, locked_until: 0, sent_at: t, sent_count: count + 1, sent_hour_start: hourStart } });
  if (!scenario('email_down')) sendEmail(to, subject, `Your code is ${code.slice(0, 3)} ${code.slice(3)}. It works for 10 minutes. If this wasn't you, ignore this email.`, code);
}
function checkCode(key: string, raw: string): void {
  const book = getExt<CodeBook>('student.codes', {});
  const e = book[key];
  const code = raw.replace(/\s/g, '');
  const t = Date.now();
  if (!e) throw new ApiError(422, 'code_none', 'Ask for a code first.', { code: 'Ask for a code first.' });
  if (e.locked_until > t) throw new ApiError(429, 'locked', `Too many tries. Try again in ${fmtCountdown(e.locked_until - t)}.`, { code: 'Too many tries.' });
  if (t > e.expires) throw new ApiError(422, 'code_expired', 'This code has expired. Send a new one.', { code: 'This code has expired. Send a new one.' });
  if (e.code !== code) {
    const tries = e.tries + 1;
    const locked = tries >= 5;
    setExt('student.codes', { ...book, [key]: { ...e, tries: locked ? 0 : tries, locked_until: locked ? t + 15 * 60_000 : 0 } });
    if (locked) throw new ApiError(429, 'locked', 'Too many tries. Try again in 15:00.', { code: 'Too many tries.' });
    throw new ApiError(422, 'code_wrong', `That code doesn't match. ${5 - tries} ${5 - tries === 1 ? 'try' : 'tries'} left. Check the Demo inbox.`, { code: "That code doesn't match." });
  }
  setExt('student.codes', { ...book, [key]: { ...e, expires: 0 } });
}

// ───────────── Sign-in (PUB-23) ─────────────
export async function requestStudentCode(input: { student_id: string }) {
  return handle(() => {
    const sid = normId(input.student_id); checkId(sid);
    const p = personByStudentId(sid);
    if (!p || !p.email_masked) throw new ApiError(404, 'not_registered', "We can't find a registered account for this ID. Register first, it takes about 1 minute.", { student_id: "This ID isn't registered yet." });
    issueCode(`signin:${sid}`, p.email_masked, 'Your eHalalan sign-in code', p.email_masked);
    return { sent_to: p.email_masked, email_delayed: scenario('email_down') };
  }, { fast: true });
}
export async function verifyStudentCode(input: { student_id: string; code: string }) {
  return handle(() => {
    const sid = normId(input.student_id);
    checkCode(`signin:${sid}`, input.code);
    const p = personByStudentId(sid);
    if (!p) throw new ApiError(404, 'not_registered', "We can't find this account.");
    setActor(p.id);
    audit('auth', `${p.short_name} signed in`);
    return { person: p };
  }, { fast: true });
}

// ───────────── Registration (STU-01, STU-02) ─────────────
export async function startActivation(input: { student_id: string; email: string }) {
  return handle(() => {
    const sid = normId(input.student_id); checkId(sid);
    const email = input.email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new ApiError(422, 'bad_email', 'Enter a valid email address.', { email: 'Enter a valid email address.' });
    const sSnap = db().elections.find((e) => e.id === 'el-ssc-2027')!;
    if (['voting', 'counting', 'results', 'archived'].includes(sSnap.phase)) throw new ApiError(409, 'registration_closed', 'Registration is closed. You can vote on-site at your college polling place on election day.');
    const voter = db().voters.find((v) => v.student_id === sid);
    if (!voter) throw new ApiError(404, 'not_on_list', "We can't find this ID on the voter list. Visit your college desk to fix it.", { student_id: "We can't find this ID on the voter list." });
    if (voter.activation_status === 'approved') throw new ApiError(409, 'already_activated', "This student ID is already activated. If this wasn't you, visit your college desk.", { student_id: 'This student ID is already activated.' });
    const mask = `${email[0]}•••@${email.split('@')[1]}`;
    const inUse = db().people.find((p) => p.student_id !== sid && p.email_masked === mask);
    if (inUse) throw new ApiError(409, 'email_in_use', 'This email is already used by another student. Use your own email.', { email: 'This email is already used by another student.' });
    issueCode(`reg:${sid}`, email, 'Confirm your email for eHalalan', mask);
    setExt('student.pending_reg', { student_id: sid, email });
    return { sent_to: mask, email_delayed: scenario('email_down') };
  }, { fast: true });
}
export async function changeActivationEmail(input: { student_id: string; email: string }) {
  // Free to change before approval; same checks as the first time and a new code.
  const res = await startActivation(input);
  return res;
}
export async function resendCode(input: { purpose: 'signin' | 'register'; student_id: string; email?: string }) {
  return handle(() => {
    const sid = normId(input.student_id);
    if (input.purpose === 'signin') {
      const p = personByStudentId(sid);
      if (!p?.email_masked) throw new ApiError(404, 'not_registered', "We can't find a registered account for this ID.");
      const book = getExt<CodeBook>('student.codes', {});
      delete book[`signin:${sid}`];
      issueCode(`signin:${sid}`, p.email_masked, 'Your eHalalan sign-in code', p.email_masked);
      return { sent_to: p.email_masked };
    }
    const pend = getExt<{ student_id: string; email: string } | null>('student.pending_reg', null);
    const email = (input.email ?? pend?.email ?? '').toLowerCase();
    if (!email) throw new ApiError(422, 'bad_email', 'Enter your email first.');
    const mask = `${email[0]}•••@${email.split('@')[1]}`;
    issueCode(`reg:${sid}`, email, 'Confirm your email for eHalalan', mask);
    return { sent_to: mask };
  }, { fast: true });
}
export async function verifyActivationCode(input: { student_id: string; code: string }) {
  return handle(() => {
    const sid = normId(input.student_id);
    checkCode(`reg:${sid}`, input.code);
    const pend = getExt<{ student_id: string; email: string } | null>('student.pending_reg', null);
    const email = pend?.email ?? 'student@example.com';
    const mask = `${email[0]}•••@${email.split('@')[1]}`;
    const voter = db().voters.find((v) => v.student_id === sid);
    if (!voter) throw new ApiError(404, 'not_on_list', "We can't find this ID on the voter list. Visit your college desk to fix it.");
    const t = now();
    const req: ActivationRequest = {
      id: nextId('act'), student_id: sid, email_masked: mask, status: 'pending',
      short_code: sid === '21-1-04834' ? 'K7Q-4PX' : `${rnd(3)}-${rnd(3)}`,
      created_at: nowIso(), expires_at: new Date(t.getTime() + 7 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, '+08:00'),
      delivery: 'delivered', other_pending_count: 0,
    };
    mutateDb((d) => {
      d.activation_requests = [req, ...d.activation_requests.filter((r) => !(r.student_id === sid && r.status === 'pending'))];
      d.voters = d.voters.map((v) => (v.student_id === sid ? { ...v, activation_status: 'waiting' as const } : v));
      d.people = d.people.map((p) => (p.student_id === sid ? { ...p, email_masked: mask } : p));
    });
    setExt('student.pending_reg', null);
    const p = voter.person_id ? db().people.find((x) => x.id === voter.person_id) : undefined;
    if (p) setActor(p.id);
    audit('registry', `${p?.short_name ?? maskStudentId(sid)} asked to register (waiting for the desk check)`);
    return { request: req, signed_in: !!p };
  }, { fast: true });
}

/** QR screen data. The token rotates every 10 minutes; the client draws it. */
export async function getMyQr() {
  return handle(() => {
    const me = requireStudent();
    const d = db();
    const voter = d.voters.find((v) => v.student_id === me.student_id);
    const reqs = d.activation_requests.filter((r) => r.student_id === me.student_id).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const req = reqs.find((r) => r.status === 'pending') ?? reqs[0] ?? null;
    const college = d.colleges.find((c) => c.id === me.college_id);
    return {
      status: voter?.activation_status ?? 'not_started',
      attention_reason: voter?.attention_reason,
      short_code: req?.short_code ?? 'K7Q-4PX',
      token: `${me.student_id}:${req?.id ?? 'none'}`,
      email_masked: req?.email_masked ?? me.email_masked ?? null,
      expires_at: req?.expires_at ?? null,
      college_name: college?.name ?? 'your college', desk_hours: college?.desk_hours ?? '8 AM – 5 PM', desk_place: college?.polling_place ?? 'your college desk',
      registration_closes_at: d.elections.find((e) => e.id === 'el-ssc-2027')?.milestones.find((m) => m.key === 'registration_closes')?.at ?? null,
      phase: d.elections.find((e) => e.id === 'el-ssc-2027')!.phase,
    };
  }, { fast: true });
}

// ───────────── Corrections (STU-04) ─────────────
export async function getMyCorrection() {
  return handle((): Correction | null => {
    const me = requireStudent();
    return db().corrections.filter((c) => c.student_id === me.student_id).sort((a, b) => b.created_at.localeCompare(a.created_at))
      .find((c) => ['submitted', 'reviewed', 'second_approval'].includes(c.status)) ?? null;
  });
}
export async function submitCorrection(input: { type: Correction['type']; details: string }) {
  return handle(() => {
    const me = requireStudent();
    if (input.details.trim().length < 10) throw new ApiError(422, 'details_short', 'Tell us a bit more (at least 10 characters).', { details: 'Tell us a bit more (at least 10 characters).' });
    const open = db().corrections.find((c) => c.student_id === me.student_id && ['submitted', 'reviewed', 'second_approval'].includes(c.status));
    if (open) throw new ApiError(409, 'open_correction', 'You already have an open request. Wait for the desk to answer it.');
    const c: Correction = { id: nextId('cor'), student_id: me.student_id!, type: input.type, details: input.details.trim(), status: 'submitted', created_at: nowIso() };
    mutateDb((d) => { d.corrections = [c, ...d.corrections]; });
    audit('registry', `${me.short_name} reported a problem with their info`);
    return c;
  });
}

// ───────────── Ballots ─────────────
export interface BallotCandidate { id: ID; name: string; surname: string; initials: string; party_id: ID | null; party_name: string; platform_points: string[]; bio: string; status_notice?: Candidate['status_notice']; college_label?: string }
export interface BallotPositionEntry { position: Position; candidates: BallotCandidate[] }
export interface BallotContent { election: Pick<Election, 'id' | 'name' | 'short_name' | 'mode'>; positions: BallotPositionEntry[]; practice?: boolean }

function buildContent(electionId: ID, collegeId: ID | undefined): BallotContent {
  const d = db();
  const e = d.elections.find((x) => x.id === electionId);
  if (!e) throw new ApiError(404, 'not_found', 'We could not find this ballot.');
  const college = collegeId ?? currentUser()?.college_id ?? 'col-c';
  const positions = d.positions.filter((p) => p.election_id === electionId && (p.college_id === null || p.college_id === college || e.scope_college_id !== null))
    .sort((a, b) => a.order - b.order);
  const parties = d.parties;
  return {
    election: { id: e.id, name: e.name, short_name: e.short_name, mode: e.mode },
    positions: positions.map((position) => ({
      position,
      candidates: d.candidates.filter((c) => c.position_id === position.id).sort((a, b) => a.surname.localeCompare(b.surname))
        .map((c) => ({ id: c.id, name: c.name, surname: c.surname, initials: c.initials, party_id: c.party_id, party_name: c.party_id ? (parties.find((p: Party) => p.id === c.party_id)?.name ?? 'Party') : 'Independent', platform_points: c.platform_points, bio: c.bio, status_notice: c.status_notice })),
    })),
  };
}
/** Positions + candidates (surname order). No sign-in needed so practice and the kiosk can use it. */
export async function getBallotContent(electionId: ID, collegeId?: ID) {
  return handle(() => buildContent(electionId, collegeId), { fast: true });
}
/** Sample ballot for PUB-22. Reads and writes nothing in the store. */
export async function practiceBallot() {
  return handle((): BallotContent => {
    const mk = (id: string, name: string, initials: string, party: string): BallotCandidate => ({ id, name, surname: name.split(' ').pop()!, initials, party_id: null, party_name: party, platform_points: ['Sample platform point one', 'Sample platform point two'], bio: 'A sample candidate for the practice ballot.' });
    const pos = (id: string, name: string, order: number, seats: number): Position => ({ id, election_id: 'practice', name, order, seats, college_id: null, kind: 'race' });
    return {
      election: { id: 'practice', name: 'Practice ballot', short_name: 'Practice', mode: 'electronic' }, practice: true,
      positions: [
        { position: pos('pr-1', 'President', 1, 1), candidates: [mk('pr-a', 'Ana Sample', 'AS', 'Party Alpha'), mk('pr-b', 'Ben Sample', 'BS', 'Party Beta'), mk('pr-c', 'Cora Sample', 'CS', 'Independent')] },
        { position: pos('pr-2', 'Vice-President', 2, 1), candidates: [mk('pr-d', 'Dan Sample', 'DS', 'Party Alpha'), mk('pr-e', 'Eli Sample', 'ES', 'Party Beta')] },
        { position: pos('pr-3', 'Representatives', 3, 2), candidates: [mk('pr-f', 'Fe Sample', 'FS', 'Party Alpha'), mk('pr-g', 'Gil Sample', 'GS', 'Party Beta'), mk('pr-h', 'Hana Sample', 'HS', 'Independent'), mk('pr-i', 'Ian Sample', 'IS', 'Party Alpha')] },
      ],
    };
  }, { fast: true });
}

export interface MyBallotRow { election: Election; status: 'voted' | 'not_voted'; reference?: string; recorded_at?: string; locked_by_prerequisite: boolean; positions_count: number }
export interface MyBallots {
  signed_in_college: ID | undefined;
  registered: boolean;
  activation: 'not_started' | 'waiting' | 'approved' | 'needs_attention';
  voting: 'not_open' | 'open' | 'closed';
  opens_at: string; closes_at: string; grace_minutes: number; voting_date: string;
  prerequisite_first: boolean;
  ballots: MyBallotRow[];
  paper: boolean;
  /** voting is paused for everyone right now */
  paused: boolean;
}
type StoreDb = ReturnType<typeof db>;
function isPausedForAll(d: StoreDb, t: number): boolean {
  return d.window_events.some((p) => p.type === 'paused' && p.scope === 'all' && Date.parse(p.at) <= t
    && !d.window_events.some((r) => r.type === 'resumed' && r.scope === 'all' && Date.parse(r.at) > Date.parse(p.at) && Date.parse(r.at) <= t));
}
export async function getMyBallots() {
  return handle((): MyBallots => {
    const me = requireStudent();
    const d = db();
    const ev = d.event;
    const ssc = d.elections.find((e) => e.id === 'el-ssc-2027')!;
    const voter = d.voters.find((v) => v.student_id === me.student_id);
    const act = voter?.activation_status ?? 'not_started';
    const t = now().getTime();
    const ph = ssc.phase;
    const voting: MyBallots['voting'] = ph === 'voting' ? (t >= Date.parse(ev.opens_at) ? (t < Date.parse(ev.closes_at) ? 'open' : 'closed') : 'not_open')
      : (['counting', 'results', 'archived'].includes(ph) ? 'closed' : 'not_open');
    const mine = d.participations.filter((p) => p.student_id === me.student_id);
    const list = ballotsFor(d, me.college_id);
    const rows: MyBallotRow[] = list.map((e, i) => {
      const part = mine.find((p) => p.election_id === e.id);
      const prevVoted = i === 0 || !!mine.find((p) => p.election_id === list[0].id);
      return { election: e, status: part ? 'voted' : 'not_voted', reference: part?.reference, recorded_at: part?.recorded_at,
        locked_by_prerequisite: ev.prerequisite_first && i > 0 && !prevVoted, positions_count: buildContent(e.id, me.college_id).positions.length };
    });
    return { signed_in_college: me.college_id, registered: act === 'approved', activation: act, voting, opens_at: ev.opens_at, closes_at: ev.closes_at, grace_minutes: ev.grace_minutes,
      voting_date: ev.voting_date, prerequisite_first: ev.prerequisite_first, ballots: rows, paper: list.some((e) => e.mode === 'paper'),
      paused: voting === 'open' && isPausedForAll(d, t) };
  });
}

function assertCanVote(electionId: ID, forSubmit: boolean): Person {
  const me = requireStudent();
  const d = db();
  const e = d.elections.find((x) => x.id === electionId);
  if (!e) throw new ApiError(404, 'not_found', 'We could not find this ballot.');
  if (e.mode === 'paper') throw new ApiError(409, 'paper', 'Voting is held on paper at your college polling place.');
  const voter = d.voters.find((v) => v.student_id === me.student_id);
  if (voter?.activation_status !== 'approved') throw new ApiError(403, 'not_registered', "You haven't finished registering, so you can't vote online. Go to your college polling place with your CMU ID. It takes about 2 minutes.");
  if (!ballotsFor(d, me.college_id).some((b) => b.id === electionId)) throw new ApiError(403, 'not_eligible', "This ballot isn't for your college.");
  const ssc = d.elections.find((x) => x.id === 'el-ssc-2027')!;
  if (ssc.phase !== 'voting') throw new ApiError(409, 'not_open', ssc.phase === 'counting' || ssc.phase === 'results' || ssc.phase === 'archived' ? 'Voting has closed.' : 'Voting is not open yet. Voting day is Apr 29, 8:00 AM to 5:00 PM.');
  const t = now().getTime();
  if (isPausedForAll(d, t)) throw new ApiError(409, 'paused', 'Voting is paused for everyone right now. Nothing was recorded. Try again when it resumes.');
  if (t < Date.parse(d.event.opens_at)) throw new ApiError(409, 'not_open', 'Voting is not open yet. Voting day is Apr 29, 8:00 AM to 5:00 PM.');
  const limit = Date.parse(d.event.closes_at) + (forSubmit ? d.event.grace_minutes * 60_000 : 0);
  if (t >= limit) throw new ApiError(409, 'closed', forSubmit ? 'Voting has closed.' : 'Voting closed at 5:00 PM. New ballots can no longer be opened.');
  if (d.participations.some((p) => p.student_id === me.student_id && p.election_id === electionId)) throw new ApiError(409, 'already_voted', 'You already voted in this election.');
  return me;
}

/** Called when the first position screen loads. A ballot counts as opened before 5:00 PM. */
export async function openBallot(input: { election_id: ID }) {
  return handle(() => {
    const me = assertCanVote(input.election_id, false);
    const d = db();
    const list = ballotsFor(d, me.college_id);
    const idx = list.findIndex((b) => b.id === input.election_id);
    if (d.event.prerequisite_first && idx > 0 && !d.participations.some((p) => p.student_id === me.student_id && p.election_id === list[0].id)) {
      throw new ApiError(409, 'prerequisite', `Opens after ballot 1. Finish the ${list[0].short_name} ballot first.`);
    }
    setExt('student.opened', { ...getExt<Record<string, boolean>>('student.opened', {}), [`${me.id}:${input.election_id}`]: true });
    return { opened: true as const };
  }, { fast: true });
}

interface Submission { id: string; key: string; person_id: ID; election_id: ID; started: number; state: 'pending' | 'recorded' | 'not_recorded'; reference?: string; recorded_at?: string }
type Subs = Record<string, Submission>;

/** selections are validated against seats, then dropped. They are never stored. */
export async function submitBallot(input: { election_id: ID; selections: Record<string, string[]>; idempotency_key: string }) {
  return handle(() => {
    const me = assertCanVote(input.election_id, true);
    const subs = getExt<Subs>('student.subs', {});
    const existing = Object.values(subs).find((s) => s.key === input.idempotency_key);
    if (existing && existing.state !== 'not_recorded') return { submission_id: existing.id };
    const content = buildContent(input.election_id, me.college_id);
    for (const { position } of content.positions) {
      const v = (input.selections[position.id] ?? []).filter((x) => x !== 'blank');
      if (v.length > position.seats) throw new ApiError(422, 'too_many', `Too many choices for ${position.name}.`);
    }
    const sub: Submission = { id: existing?.id ?? nextId('sub'), key: input.idempotency_key, person_id: me.id, election_id: input.election_id, started: Date.now(), state: scenario('not_recorded') ? 'not_recorded' : 'pending' };
    setExt('student.subs', { ...subs, [sub.id]: sub });
    return { submission_id: sub.id };
  });
}

export async function getSubmissionStatus(submissionId: string) {
  return handle((): { state: 'checking' | 'recorded' | 'not_recorded'; reference?: string; recorded_at?: string } => {
    const subs = getExt<Subs>('student.subs', {});
    const s = subs[submissionId];
    if (!s) throw new ApiError(404, 'not_found', 'We could not find this submission.');
    if (s.state === 'recorded') return { state: 'recorded', reference: s.reference, recorded_at: s.recorded_at };
    if (s.state === 'not_recorded' || scenario('not_recorded')) return { state: 'not_recorded' };
    if (scenario('confirm_timeout')) return { state: 'checking' };
    const wait = scenario('lost_response') ? 8000 : 1200;
    if (Date.now() - s.started < wait) return { state: 'checking' };
    // Record the participation (once). The ballot itself is stored apart from who voted, so nothing here links to choices.
    const d = db();
    const person = d.people.find((p) => p.id === s.person_id)!;
    const already = d.participations.find((p) => p.student_id === person.student_id && p.election_id === s.election_id);
    const reference = already?.reference ?? (person.id === 'p-lea' ? LEA_REFS[s.election_id] : undefined) ?? newReference();
    const recorded_at = already?.recorded_at ?? nowIso();
    if (!already) {
      const part: Participation = { student_id: person.student_id!, election_id: s.election_id, channel: 'online', reference, recorded_at, assisted: false };
      mutateDb((x) => { x.participations = [...x.participations, part]; });
      const el = d.elections.find((e) => e.id === s.election_id)!;
      audit('voting', `A participation was recorded for ${el.short_name} (online)`, s.election_id);
      if (person.email_masked) sendEmail(person.email_masked, `Your ${el.short_name} vote was recorded`, `Your vote was recorded. Reference ${reference}. Your choices are secret and are not shown.`);
    }
    setExt('student.subs', { ...getExt<Subs>('student.subs', {}), [s.id]: { ...s, state: 'recorded', reference, recorded_at } });
    return { state: 'recorded', reference, recorded_at };
  }, { fast: true });
}

// ───────────── Notices (STU-10) ─────────────
export interface MyNotice { id: ID; at: string; subject: string; body: string; read: boolean }
export async function listMyNotices() {
  return handle((): MyNotice[] => {
    const me = requireStudent();
    if (scenario('empty_lists')) return [];
    const read = getExt<string[]>('student.read_notices', []);
    return db().demo_emails.filter((m) => m.to === me.email_masked && !m.code).map((m) => ({ id: m.id, at: m.at, subject: m.subject, body: m.body, read: read.includes(m.id) }))
      .sort((a, b) => b.at.localeCompare(a.at));
  }, { fast: true });
}
export async function markMyNoticeRead(input: { id: ID | 'all' }) {
  return handle(() => {
    const me = requireStudent();
    const ids = input.id === 'all' ? db().demo_emails.filter((m) => m.to === me.email_masked).map((m) => m.id) : [input.id];
    setExt('student.read_notices', Array.from(new Set([...getExt<string[]>('student.read_notices', []), ...ids])));
    return true;
  }, { fast: true });
}

// ───────────── Cases (STU-12, STU-13) ─────────────
export interface MyCase extends Case { election_name: string; position_name?: string }
export async function listMyCases() {
  return handle((): MyCase[] => {
    const me = requireStudent();
    if (scenario('empty_lists')) return [];
    const d = db();
    return d.cases.filter((c) => c.filed_by === me.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((c) => ({ ...c, election_name: d.elections.find((e) => e.id === c.election_id)?.short_name ?? '', position_name: d.positions.find((p) => p.id === c.position_id)?.name }));
  });
}
export async function submitMyCase(input: { type: 'complaint' | 'recount'; election_id: ID; position_id?: ID; description: string }) {
  return handle(() => {
    const me = requireStudent();
    if (input.description.trim().length < 20) throw new ApiError(422, 'details_short', 'Please tell us what happened (at least 20 characters).', { description: 'Please tell us what happened (at least 20 characters).' });
    const n = db().cases.length + 5;
    const c: Case = { id: nextId('case'), reference: `CASE-2027-${String(n).padStart(3, '0')}`, type: input.type, election_id: input.election_id, position_id: input.position_id || undefined,
      filed_by: me.id, step: 'received', description: input.description.trim(), created_at: nowIso() };
    mutateDb((d) => { d.cases = [c, ...d.cases]; });
    audit('records', `${me.short_name} filed a ${input.type === 'recount' ? 'recount request' : 'complaint'} (${c.reference})`, input.election_id);
    if (me.email_masked) sendEmail(me.email_masked, `We received your ${input.type === 'recount' ? 'recount request' : 'complaint'}`, `Reference ${c.reference}. ELECOM will send a notice with the next step.`);
    return c;
  });
}

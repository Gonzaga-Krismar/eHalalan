// mock/api/admin.ts: users, roles (7 safety rules), grants, watchers, system, settings. See docs/mock-api.md §3.
import { handle, ApiError, db, mutateDb, requirePerm, currentUser, audit, actorLabel, now, nowIso, getExt, setExt, nextId, scenario } from '../core';
import type { Role, Module, Level, Person, GrantRequest, Settings, ID } from '@/data/types';

type Sensitive = Role['sensitive'][number];
export const SENSITIVE_LABEL: Record<Sensitive, string> = {
  control_voting: 'Control voting', certify: 'Certify results', publish: 'Publish results', approve_activations: 'Approve activations',
  manage_roles: 'Manage roles', export_voters: 'Export voter data',
};
export const SENSITIVE_HELP: Record<Sensitive, string> = {
  control_voting: 'Open, pause, extend and close voting.',
  certify: 'Sign off the official count. Two different people must certify.',
  publish: 'Make certified results public.',
  approve_activations: "Approve students' requests to vote online.",
  manage_roles: 'Change who can do what in this system.',
  export_voters: 'Download voter data.',
};
const SENSITIVE_MODULE: Record<Sensitive, Module> = {
  control_voting: 'voting', certify: 'tally', publish: 'tally', approve_activations: 'registry', manage_roles: 'admin', export_voters: 'registry',
};
const TERM_END = '2027-05-31T23:59:00+08:00';
const nameOf = (id?: ID | null) => (id ? db().people.find((p) => p.id === id)?.display_name ?? id : '');
const shortOf = (id?: ID | null) => (id ? db().people.find((p) => p.id === id)?.short_name ?? id : '');

/** The people who may decide a sensitive request: the ELECOM head who also passes the approvals page. */
function deciders(exclude: Array<ID | null | undefined>): string[] {
  const d = db();
  const may = new Set(d.roles.filter((r) => r.grants.records?.includes('approve')).flatMap((r) => r.holder_ids));
  return d.people.filter((p) => p.role_ids?.includes('role-ssc-head') && may.has(p.id) && !exclude.includes(p.id)).map((p) => p.display_name);
}
function scopeText(scope: Role['scope']): string {
  if (scope.type === 'university') return 'Whole university';
  if (scope.type === 'college') return `${db().colleges.find((c) => c.id === scope.college_id)?.name ?? 'One college'} only`;
  return `${db().elections.find((e) => e.id === scope.election_id)?.name ?? 'One election'} only`;
}

// ───────────── Users ─────────────
export interface UserRow {
  id: ID; name: string; email: string; roles: string[]; college: string | null; status: 'active' | 'invited'; kind: Person['kind'];
}
export async function listUsers() {
  return handle((): UserRow[] => {
    requirePerm('admin', 'view');
    const invited = getExt<ID[]>('admin.invited', []);
    const d = db();
    return d.people.filter((p) => p.kind === 'staff' || p.role_ids?.length)
      .map((p) => ({
        id: p.id, name: p.display_name, kind: p.kind, email: p.email_masked ?? `${p.short_name[0].toLowerCase()}•••@cmu.edu.ph`,
        roles: (p.role_ids ?? []).map((r) => d.roles.find((x) => x.id === r)?.name ?? r),
        college: p.college_id ? d.colleges.find((c) => c.id === p.college_id)?.name ?? null : null,
        status: invited.includes(p.id) ? 'invited' as const : 'active' as const,
      }));
  });
}
export async function inviteUser(input: { name: string; email: string; role_id: ID }) {
  return handle(() => {
    const me = requirePerm('admin', 'manage');
    const errors: Record<string, string> = {};
    if (!input.name.trim()) errors.name = 'Enter a name.';
    if (!/^\S+@\S+\.\S+$/.test(input.email)) errors.email = 'Enter an email like name@example.com.';
    if (!input.role_id) errors.role_id = 'Choose a role.';
    if (Object.keys(errors).length) throw new ApiError(422, 'validation', 'Please fix the highlighted fields.', errors);
    const role = db().roles.find((r) => r.id === input.role_id);
    if (!role) throw new ApiError(404, 'not_found', 'We could not find this role.');
    if (role.sensitive.length) throw new ApiError(422, 'needs_approval', 'This role has sensitive permissions. Add people to it from the role editor, where an ELECOM head approves.', { role_id: 'Pick a role without sensitive permissions.' });
    const id = nextId('p-inv');
    const person: Person = {
      id, display_name: input.name.trim(), short_name: input.name.trim().split(' ')[0] + ' ' + (input.name.trim().split(' ').slice(-1)[0][0] ?? '') + '.', initials: input.name.trim().split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase(),
      kind: 'staff', email_masked: `${input.email[0]}•••@${input.email.split('@')[1]}`, role_ids: [role.id], title: role.name,
    };
    mutateDb((d) => { d.people = [...d.people, person]; d.roles = d.roles.map((r) => r.id === role.id ? { ...r, holder_ids: [...r.holder_ids, id] } : r); });
    setExt('admin.invited', [...getExt<ID[]>('admin.invited', []), id]);
    audit('admin', `${actorLabel(me)} invited ${person.display_name} as ${role.name}`);
    return person;
  });
}
export async function resetBackupCodes(input: { id: ID }) {
  return handle(() => {
    const me = requirePerm('admin', 'manage');
    const p = db().people.find((x) => x.id === input.id);
    if (!p) throw new ApiError(404, 'not_found', 'We could not find this person.');
    const part = () => String(Math.floor(1000 + Math.random() * 9000));
    audit('admin', `${actorLabel(me)} reset the backup codes of ${p.display_name}`);
    return { codes: Array.from({ length: 6 }, () => `${part()}-${part()}`) };
  });
}
export async function signOutAllDevices(input: { id: ID }) {
  return handle(() => {
    const me = requirePerm('admin', 'manage');
    const p = db().people.find((x) => x.id === input.id);
    if (!p) throw new ApiError(404, 'not_found', 'We could not find this person.');
    audit('admin', `${actorLabel(me)} signed ${p.display_name} out of all devices`);
    return true;
  });
}

// ───────────── Roles ─────────────
export interface RoleRow extends Role { holder_count: number; holder_names: string[]; pending: number; expired: boolean; holds: boolean }
export async function listRoles() {
  return handle((): RoleRow[] => {
    const me = requirePerm('admin', 'view');
    const pend = db().grant_requests.filter((g) => g.status === 'pending');
    return db().roles.map((r) => ({
      ...r, holder_count: r.holder_ids.length, holder_names: r.holder_ids.map(shortOf), pending: pend.filter((g) => g.role_id === r.id).length,
      expired: Date.parse(r.expires_at) < now().getTime(), holds: !!me.role_ids?.includes(r.id),
    }));
  });
}

export interface HolderInfo { id: ID; name: string; short: string; initials: string; college: string | null; capabilities: string[] }
export interface RoleDetail {
  role: Role; holders: HolderInfo[]; pending: Array<GrantRequest & { person_name: string; permission_label: string }>;
  history: Array<{ at: string; sentence: string }>; candidates: HolderInfo[]; actor_holds: boolean; can_edit: boolean; certify_holders: number;
  colleges: Array<{ id: ID; name: string }>; actor_id: ID;
  /** who can approve a sensitive permission that you ask for */
  approvers: string[];
}
const holderInfo = (p: Person): HolderInfo => ({
  id: p.id, name: p.display_name, short: p.short_name, initials: p.initials, capabilities: p.capabilities ?? [],
  college: p.college_id ? db().colleges.find((c) => c.id === p.college_id)?.name ?? null : null,
});
function certifyHolderIds(roles: Role[]): Set<ID> {
  const s = new Set<ID>();
  for (const r of roles) if (r.sensitive.includes('certify')) r.holder_ids.forEach((h) => s.add(h));
  return s;
}
export async function getRole(id: ID) {
  return handle((): RoleDetail => {
    const me = requirePerm('admin', 'view');
    const d = db();
    const role: Role | undefined = id === 'new'
      ? { id: 'new', name: '', description: '', base: 'custom', locked: false, scope: { type: 'college', college_id: 'col-c' }, grants: {}, sensitive: [], expires_at: TERM_END, holder_ids: [] }
      : d.roles.find((r) => r.id === id);
    if (!role) throw new ApiError(404, 'not_found', 'We could not find this role.');
    const people = (ids: ID[]) => ids.map((i) => d.people.find((p) => p.id === i)).filter((p): p is Person => !!p).map(holderInfo);
    return {
      role, holders: people(role.holder_ids), actor_id: me.id, approvers: deciders([me.id]),
      pending: d.grant_requests.filter((g) => g.role_id === id && g.status === 'pending').map((g) => ({ ...g, person_name: nameOf(g.person_id), permission_label: SENSITIVE_LABEL[g.permission] })),
      history: d.audit.filter((a) => a.module === 'admin' && a.sentence.includes(role.name)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6).map((a) => ({ at: a.at, sentence: a.sentence })),
      candidates: d.people.filter((p) => p.kind === 'staff' || p.capabilities?.length).map(holderInfo),
      actor_holds: !!me.role_ids?.includes(id), can_edit: true, certify_holders: certifyHolderIds(d.roles).size,
      colleges: d.colleges.map((c) => ({ id: c.id, name: c.name })),
    };
  });
}

export interface RoleDraft {
  id?: ID; name: string; description: string; scope: Role['scope'];
  grants: Partial<Record<Module, Level[]>>; sensitive: Sensitive[]; holder_ids: ID[];
}
export interface RuleBreak { rule: 1 | 3 | 4 | 5; message: string }
export interface Validation { broken: RuleBreak[]; added_sensitive: Sensitive[]; needs_approval: boolean; name_error: string | null }

function validate(draft: RoleDraft): Validation {
  const me = currentUser();
  const d = db();
  const old = draft.id ? d.roles.find((r) => r.id === draft.id) : undefined;
  const broken: RuleBreak[] = [];
  // 1 · nobody edits their own roles
  const editsOwn = !!me && (!!draft.id && !!me.role_ids?.includes(draft.id));
  const addsSelf = !!me && draft.holder_ids.includes(me.id) && !old?.holder_ids.includes(me.id);
  if (editsOwn || addsSelf) broken.push({ rule: 1, message: "You can't change your own access." });
  // 3 · System Administrator never holds electoral 🔒
  const electoral = draft.sensitive.filter((s) => s !== 'manage_roles');
  const holdsAdmin = old?.base === 'system_admin' || draft.holder_ids.some((h) => d.people.find((p) => p.id === h)?.role_ids?.includes('role-system-admin'));
  if (holdsAdmin && electoral.length) broken.push({ rule: 3, message: `A System Administrator can't hold election permissions like ${SENSITIVE_LABEL[electoral[0]]}.` });
  // 4 · candidates and party reps never hold staff roles
  const blocked = draft.holder_ids.map((h) => d.people.find((p) => p.id === h)).filter((p) => p?.capabilities?.length);
  if (blocked.length) broken.push({ rule: 4, message: `${blocked[0]!.display_name} is a ${blocked[0]!.capabilities!.includes('candidate') ? 'candidate' : 'party representative'} and can't hold a staff role.` });
  // 5 · at least two people hold Certify
  const next = d.roles.map((r) => r.id === draft.id ? { ...r, sensitive: draft.sensitive, holder_ids: draft.holder_ids } : r);
  if (!draft.id) next.push({ ...({} as Role), sensitive: draft.sensitive, holder_ids: draft.holder_ids });
  const before = certifyHolderIds(d.roles).size;
  const after = certifyHolderIds(next).size;
  if (after < 2 && after < before) broken.push({ rule: 5, message: 'At least two people must hold Certify.' });
  const added = draft.sensitive.filter((s) => !old?.sensitive.includes(s));
  const name_error = draft.name.trim() ? null : 'Give the role a name.';
  return { broken, added_sensitive: added, needs_approval: added.length > 0, name_error };
}
export async function validateRole(draft: RoleDraft) {
  return handle(() => { requirePerm('admin', 'view'); return validate(draft); }, { fast: true });
}

export async function saveRole(draft: RoleDraft) {
  return handle(() => {
    const me = requirePerm('admin', 'approve', { sensitive: 'manage_roles' });
    const d = db();
    const old = draft.id ? d.roles.find((r) => r.id === draft.id) : undefined;
    if (draft.id && !old) throw new ApiError(404, 'not_found', 'We could not find this role.');
    const v = validate(draft);
    if (v.name_error) throw new ApiError(422, 'validation', v.name_error, { name: v.name_error });
    if (v.broken.length) throw new ApiError(422, `rule_${v.broken[0].rule}`, v.broken[0].message);
    if (old?.locked && (JSON.stringify(old.grants) !== JSON.stringify(draft.grants) || [...old.sensitive].sort().join() !== [...draft.sensitive].sort().join()))
      throw new ApiError(422, 'locked_role', "This built-in role's permissions can't be changed.");

    const id = old?.id ?? nextId('role');
    // New 🔒 permissions stay inactive until an ELECOM head approves (rule 2): the module Approve level waits with them.
    const grants: Role['grants'] = JSON.parse(JSON.stringify(draft.grants));
    const held = new Set<ID>([...(old?.holder_ids ?? []), ...draft.holder_ids]);
    const requests: GrantRequest[] = [];
    const extra: Record<string, { module: Module; level: Level }> = getExt('admin.grant_extra', {});
    for (const perm of v.added_sensitive) {
      const m = SENSITIVE_MODULE[perm];
      const hadApprove = old?.grants[m]?.includes('approve');
      if (!hadApprove && grants[m]?.includes('approve')) {
        grants[m] = grants[m]!.filter((l) => l !== 'approve');
      }
      const people = draft.holder_ids.length ? draft.holder_ids : [me.id];
      for (const person of people) {
        const gr: GrantRequest = { id: nextId('gr'), role_id: id, person_id: person, permission: perm, requested_by: me.id, status: 'pending', created_at: nowIso() };
        requests.push(gr);
        if (!hadApprove) extra[gr.id] = { module: m, level: 'approve' };
      }
    }
    const role: Role = {
      id, name: old?.locked ? old.name : draft.name.trim(), description: draft.description.trim(), base: old?.base ?? 'custom', locked: old?.locked ?? false, scope: old?.locked ? old.scope : draft.scope, grants,
      sensitive: draft.sensitive.filter((s) => old?.sensitive.includes(s)), expires_at: old?.expires_at ?? TERM_END, holder_ids: draft.holder_ids,
    };
    mutateDb((x) => {
      x.roles = old ? x.roles.map((r) => r.id === id ? role : r) : [...x.roles, role];
      x.people = x.people.map((p) => {
        const has = p.role_ids?.includes(id);
        if (draft.holder_ids.includes(p.id) && !has) return { ...p, role_ids: [...(p.role_ids ?? []), id] };
        if (!draft.holder_ids.includes(p.id) && has) return { ...p, role_ids: p.role_ids!.filter((r) => r !== id) };
        return p;
      });
      // Asking again for something already waiting replaces the earlier request: one decision per change.
      const again = (g: GrantRequest) => g.status === 'pending' && requests.some((r) => r.role_id === g.role_id && r.permission === g.permission && r.person_id === g.person_id);
      x.grant_requests = [...requests, ...x.grant_requests.filter((g) => !again(g))];
    });
    setExt('admin.grant_extra', extra);
    const who = [...held].slice(0, 1).map(shortOf)[0];
    audit('admin', `${actorLabel(me)} ${old ? 'changed' : 'created'} the role ${role.name}${draft.holder_ids.length ? ` · ${draft.holder_ids.map(shortOf).join(', ')}` : ''}`);
    for (const r of requests.filter((q, i, a) => a.findIndex((z) => z.permission === q.permission && z.role_id === q.role_id) === i)) {
      audit('admin', `${actorLabel(me)} requested ${SENSITIVE_LABEL[r.permission]} for ${role.name}${who ? ` (${nameOf(r.person_id)})` : ''} · waiting for an ELECOM head`);
    }
    return { role, pending: requests.length };
  });
}

// ───────────── Grant approvals (ELECOM heads) ─────────────
export interface GrantRow {
  id: ID; kind: 'grant' | 'setting'; title: string; role_name: string | null; person_name: string | null; requested_by: ID; requested_by_name: string;
  created_at: string; status: GrantRequest['status']; own: boolean;
  /** plain words: what the permission or setting allows, and where */
  effect: string; scope: string | null; deciders: string[]; decided_by_name: string | null; decided_at: string | null;
}
const decisions = () => getExt<Record<ID, { by: ID; at: string }>>('admin.decisions', {});
const decidedBy = (id: ID) => { const x = decisions()[id]; return { decided_by_name: x ? nameOf(x.by) : null, decided_at: x?.at ?? null }; };
const SETTING_EFFECT: Partial<Record<keyof Settings, string>> = {
  cmu_email_shortcut: 'Students could register with their CMU email instead of visiting the college desk.',
  any_desk_can_approve: "Any college desk could approve a registration, not only the student's own.",
};
function isHead(p: Person | null): boolean { return !!p?.role_ids?.some((id) => db().roles.find((r) => r.id === id)?.name.includes('ELECOM head')); }

interface SettingReq { id: ID; key: keyof Settings; value: boolean; requested_by: ID; status: GrantRequest['status']; created_at: string }
const SETTING_LABEL: Partial<Record<keyof Settings, string>> = { cmu_email_shortcut: 'Turn on the CMU email shortcut', any_desk_can_approve: 'Let any desk approve registrations' };

export async function listGrantRequests() {
  return handle((): GrantRow[] => {
    const me = requirePerm('records', 'approve');
    if (!isHead(me)) throw new ApiError(403, 'forbidden', 'Only ELECOM heads can see sensitive approvals.');
    const d = db();
    const grants: GrantRow[] = d.grant_requests.map((g) => ({
      id: g.id, kind: 'grant', title: `${SENSITIVE_LABEL[g.permission]} for ${nameOf(g.person_id)}`, role_name: d.roles.find((r) => r.id === g.role_id)?.name ?? null,
      person_name: nameOf(g.person_id), requested_by: g.requested_by, requested_by_name: nameOf(g.requested_by), created_at: g.created_at, status: g.status,
      own: g.requested_by === me.id || g.person_id === me.id,
      effect: SENSITIVE_HELP[g.permission], scope: (() => { const r = d.roles.find((x) => x.id === g.role_id); return r ? scopeText(r.scope) : null; })(),
      deciders: deciders([g.requested_by, g.person_id]), ...decidedBy(g.id),
    }));
    const settings: GrantRow[] = getExt<SettingReq[]>('admin.setting_requests', []).map((s) => ({
      id: s.id, kind: 'setting', title: SETTING_LABEL[s.key] ?? String(s.key), role_name: null, person_name: null, requested_by: s.requested_by,
      requested_by_name: nameOf(s.requested_by), created_at: s.created_at, status: s.status, own: s.requested_by === me.id,
      effect: SETTING_EFFECT[s.key] ?? '', scope: 'Whole university', deciders: deciders([s.requested_by]), ...decidedBy(s.id),
    }));
    return [...grants, ...settings].sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || b.created_at.localeCompare(a.created_at));
  });
}
export async function decideGrant(input: { id: ID; decision: 'approve' | 'reject' }) {
  return handle(() => {
    const me = requirePerm('records', 'approve');
    if (!isHead(me)) throw new ApiError(403, 'forbidden', 'Only ELECOM heads can decide this.');
    const status = input.decision === 'approve' ? 'approved' as const : 'rejected' as const;
    const record = (id: ID) => setExt('admin.decisions', { ...decisions(), [id]: { by: me.id, at: nowIso() } });
    const sreqs = getExt<SettingReq[]>('admin.setting_requests', []);
    const s = sreqs.find((x) => x.id === input.id);
    if (s) {
      if (s.status !== 'pending') throw new ApiError(409, 'already_decided', 'This request was already decided.');
      setExt('admin.setting_requests', sreqs.map((x) => x.id === s.id ? { ...x, status } : x));
      if (status === 'approved') mutateDb((d) => { d.settings = { ...d.settings, [s.key]: s.value }; });
      record(s.id);
      audit('admin', `${actorLabel(me)} ${status} the request: ${SETTING_LABEL[s.key]}`);
      return { id: s.id, status };
    }
    const g = db().grant_requests.find((x) => x.id === input.id);
    if (!g) throw new ApiError(404, 'not_found', 'We could not find this request.');
    if (g.status !== 'pending') throw new ApiError(409, 'already_decided', 'This request was already decided.');
    if (g.requested_by === me.id || g.person_id === me.id) throw new ApiError(403, 'own_request', "You can't decide your own request.");
    const extra = getExt<Record<string, { module: Module; level: Level }>>('admin.grant_extra', {})[g.id];
    mutateDb((d) => {
      d.grant_requests = d.grant_requests.map((x) => x.id === g.id ? { ...x, status } : x);
      if (status === 'approved') {
        d.roles = d.roles.map((r) => {
          if (r.id !== g.role_id) return r;
          const grants = { ...r.grants };
          const m = extra?.module ?? SENSITIVE_MODULE[g.permission];
          const levels = new Set<Level>([...(grants[m] ?? []), 'view', ...(extra ? [extra.level] : ['approve' as Level])]);
          grants[m] = (['view', 'manage', 'approve'] as Level[]).filter((l) => levels.has(l));
          return { ...r, grants, sensitive: r.sensitive.includes(g.permission) ? r.sensitive : [...r.sensitive, g.permission] };
        });
      }
    });
    record(g.id);
    audit('admin', `${actorLabel(me)} ${status} ${SENSITIVE_LABEL[g.permission]} for ${nameOf(g.person_id)}`);
    return { id: g.id, status };
  });
}

// ───────────── Party watchers ─────────────
export interface WatcherRow { id: ID; name: string; initials: string; party_id: ID | null; party_name: string | null; college: string | null }
export async function listWatchers() {
  return handle((): WatcherRow[] => {
    requirePerm('admin', 'view');
    if (scenario('empty_lists')) return [];
    const d = db();
    return d.people.filter((p) => p.role_ids?.includes('role-watcher')).map((p) => ({
      id: p.id, name: p.display_name, initials: p.initials, party_id: p.party_id ?? null,
      party_name: d.parties.find((x) => x.id === p.party_id)?.name ?? null, college: d.colleges.find((c) => c.id === p.college_id)?.name ?? null,
    }));
  });
}
export async function assignWatcher(input: { name: string; party_id: ID }) {
  return handle(() => {
    const me = requirePerm('admin', 'manage');
    if (!input.name.trim()) throw new ApiError(422, 'validation', 'Enter the watcher’s name.', { name: 'Enter the watcher’s name.' });
    const party = db().parties.find((p) => p.id === input.party_id);
    if (!party) throw new ApiError(422, 'validation', 'Choose a party.', { party_id: 'Choose a party.' });
    const id = nextId('p-watch');
    const n = input.name.trim();
    const person: Person = { id, display_name: n, short_name: `${n.split(' ')[0]} ${n.split(' ').slice(-1)[0][0]}.`, initials: n.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase(), kind: 'student', role_ids: ['role-watcher'], party_id: party.id };
    mutateDb((d) => { d.people = [...d.people, person]; d.roles = d.roles.map((r) => r.id === 'role-watcher' ? { ...r, holder_ids: [...r.holder_ids, id] } : r); });
    audit('admin', `${actorLabel(me)} assigned ${n} as a watcher for ${party.name}`);
    return person;
  });
}
export async function revokeWatcher(input: { id: ID }) {
  return handle(() => {
    const me = requirePerm('admin', 'manage');
    const p = db().people.find((x) => x.id === input.id);
    if (!p) throw new ApiError(404, 'not_found', 'We could not find this person.');
    mutateDb((d) => {
      d.people = d.people.map((x) => x.id === p.id ? { ...x, role_ids: (x.role_ids ?? []).filter((r) => r !== 'role-watcher') } : x);
      d.roles = d.roles.map((r) => r.id === 'role-watcher' ? { ...r, holder_ids: r.holder_ids.filter((h) => h !== p.id) } : r);
    });
    audit('admin', `${actorLabel(me)} revoked watcher access for ${p.display_name}`);
    return true;
  });
}

// ───────────── System ─────────────
export interface HealthTile { key: string; label: string; status: 'ready' | 'waiting' | 'problem'; word: string; note: string }
export interface Backup { id: string; at: string; kind: string; verified: boolean }
export interface Drill { id: string; started_at: string; finished_at: string; seconds: number; by: ID }
export async function getSystemHealth() {
  return handle(() => {
    requirePerm('admin', 'view');
    const n = now();
    const at = (daysAgo: number, h: number) => { const x = new Date(n); x.setDate(x.getDate() - daysAgo); x.setHours(h, 0, 0, 0); return x.toISOString(); };
    const emailDown = scenario('email_down');
    const tiles: HealthTile[] = [
      { key: 'app', label: 'Web app', status: scenario('server_down') ? 'problem' : 'ready', word: scenario('server_down') ? 'Down' : 'Running', note: 'Voting and staff pages' },
      { key: 'db', label: 'Database', status: 'ready', word: 'Running', note: 'Writes are being recorded' },
      { key: 'email', label: 'Email', status: emailDown ? 'problem' : 'ready', word: emailDown ? 'Delayed' : 'Sending', note: emailDown ? 'Codes are not reaching students' : 'Codes arrive in seconds' },
      { key: 'backup', label: 'Backups', status: 'ready', word: 'On schedule', note: 'Nightly at 2:00 AM' },
    ];
    const backups: Backup[] = [0, 1, 2, 3, 4].map((i) => ({ id: `bk-${i}`, at: at(i + 1, 2), kind: 'Nightly', verified: true }));
    const extra = getExt<Backup[]>('admin.backups', []);
    return {
      tiles, backups: [...extra, ...backups], recovery_mode: scenario('recovery_mode'),
      last_drill: getExt<Drill | null>('admin.last_drill', null),
    };
  });
}
/** Timed restore drill: takes a few seconds, is logged, and shows how long it took. */
export async function startRestoreDrill() {
  return handle(async () => {
    const me = requirePerm('admin', 'approve');
    const t0 = Date.now(); const started = nowIso();
    await new Promise((r) => setTimeout(r, 3000));
    const drill: Drill = { id: nextId('drill'), started_at: started, finished_at: nowIso(), seconds: Math.max(1, Math.round((Date.now() - t0) / 1000)), by: me.id };
    setExt('admin.last_drill', drill);
    audit('admin', `${actorLabel(me)} ran a restore drill · restored in ${drill.seconds} s · nothing was changed`);
    return drill;
  });
}

// ───────────── Settings ─────────────
export async function getSettings() {
  return handle(() => {
    requirePerm('admin', 'view');
    const pending = getExt<SettingReq[]>('admin.setting_requests', []).filter((s) => s.status === 'pending').map((s) => s.key);
    return { settings: db().settings, pending, approvers: deciders([currentUser()?.id]) };
  });
}
export async function updateSettings(input: Partial<Pick<Settings, 'cmu_email_shortcut' | 'any_desk_can_approve'>>) {
  return handle(() => {
    const me = requirePerm('admin', 'approve');
    const label = (k: string) => (k === 'cmu_email_shortcut' ? 'the CMU email shortcut' : 'Any desk can approve');
    let requested = false;
    for (const [k, v] of Object.entries(input) as Array<[keyof Settings, boolean]>) {
      if (k === 'cmu_email_shortcut' && v) {
        // Turning this on needs an ELECOM head (rule: sensitive, DEC-20).
        setExt('admin.setting_requests', [...getExt<SettingReq[]>('admin.setting_requests', []), { id: nextId('sr'), key: k, value: v, requested_by: me.id, status: 'pending', created_at: nowIso() }]);
        audit('admin', `${actorLabel(me)} requested ${label(k)} · waiting for an ELECOM head`);
        requested = true;
      } else {
        mutateDb((d) => { d.settings = { ...d.settings, [k]: v }; });
        audit('admin', `${actorLabel(me)} turned ${v ? 'on' : 'off'} ${label(k)}`);
      }
    }
    return { requested_approval: requested };
  });
}

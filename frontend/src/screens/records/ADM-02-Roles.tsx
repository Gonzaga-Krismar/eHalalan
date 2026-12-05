// ADM-02 · Roles and role editor · /console/admin/roles and /console/admin/roles/:id · P1
// Purpose: flexible roles that cannot be abused (DEC-19). Validates the 7 safety rules live.
// Permission: Admin · approve (route guard); saving is 🔒 Manage roles. API: listRoles, getRole, validateRole, saveRole, listElections.
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Lock, Plus } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button, TextField, SelectField, Checkbox, Callout, Avatar, ListRow, ListGroup, SkeletonTile } from '@/components/ui';
import { ScreenState, ConfirmDialog, EmptyState, useToast } from '@/components/patterns';
import { AdminTabs } from '@/components/patterns/records/AreaTabs';
import { Disclosure, Facts, orList } from '@/components/patterns/records/bits';
import { useApi } from '@/lib/useApi';
import { Link, navigate } from '@/lib/router';
import { cn, fmtDay } from '@/lib/format';
import { listRoles, getRole, validateRole, saveRole, listElections, SENSITIVE_LABEL, SENSITIVE_HELP } from '@/mock/api';
import type { RoleDetail, RoleDraft, Validation, RoleRow } from '@/mock/api';
import type { Level, Module, Role } from '@/data/types';
import type { ScreenProps } from '@/screenRegistry';

type Sensitive = Role['sensitive'][number];
const MODULES: Array<{ key: Module; label: string; about: string; sensitive: Sensitive[] }> = [
  { key: 'info', label: 'Information', about: 'Elections, schedule, news', sensitive: [] },
  { key: 'candidacy', label: 'Candidacy', about: 'Applications and screening', sensitive: [] },
  { key: 'registry', label: 'Voter registry', about: 'Voter list and registration', sensitive: ['approve_activations', 'export_voters'] },
  { key: 'voting', label: 'Voting', about: 'Voting day', sensitive: ['control_voting'] },
  { key: 'tally', label: 'Tally', about: 'Counting and results', sensitive: ['certify', 'publish'] },
  { key: 'records', label: 'Records', about: 'Cases, audit log, archive', sensitive: [] },
  { key: 'admin', label: 'Administration', about: 'Users, roles, system', sensitive: ['manage_roles'] },
];
const LEVELS: Level[] = ['view', 'manage', 'approve'];
const LEVEL_OPTION: Record<'' | Level, string> = { '': 'No access', view: 'View', manage: 'View and manage', approve: 'View, manage and approve' };
const topLevel = (g: Level[] | undefined): '' | Level => [...LEVELS].reverse().find((l) => g?.includes(l)) ?? '';
const RULES = [
  'Nobody can edit their own roles',
  'Granting a sensitive permission needs an ELECOM head',
  "System Admins can't hold election permissions",
  "Candidates and party reps can't hold staff roles",
  'At least two people must hold Certify',
  'Roles end with the ELECOM term',
  'Every change is logged',
];

function Rules() {
  return (
    <Tile pad="sm" className="px-5 md:px-6">
      <Disclosure summary="The 7 safety rules that are always on">
        <ol className="list-decimal space-y-1.5 py-1 pl-6 text-[14px] text-ink-2">{RULES.map((r) => <li key={r}>{r}</li>)}</ol>
      </Disclosure>
    </Tile>
  );
}

const roleSub = (r: RoleRow) => {
  const who = r.holder_count === 0 ? 'Nobody yet' : r.holder_count <= 3 ? r.holder_names.join(', ') : `${r.holder_count} people`;
  return `${who}${r.expired ? ' · expired' : ''}`;
};
const roleValue = (r: RoleRow) => (r.pending > 0 ? <span className="text-[13px] font-bold text-wait-fg">Waiting for approval</span> : undefined);

function RoleIndex({ roles }: { roles: RoleRow[] }) {
  const custom = roles.filter((r) => !r.locked), base = roles.filter((r) => r.locked);
  const rows = (list: RoleRow[]) => <ListGroup>{list.map((r) => <ListRow key={r.id} to={`/console/admin/roles/${r.id}`} label={<span className="font-bold text-ink">{r.name}</span>} sub={roleSub(r)} value={roleValue(r)} />)}</ListGroup>;
  return (
    <div className="grid max-w-5xl items-start gap-3 md:gap-4 lg:grid-cols-2">
      <Tile><TileHeader title="Roles you can change" className="mb-1" />{rows(custom)}</Tile>
      <div className="grid gap-3 md:gap-4">
        <Tile><TileHeader title="Built-in roles" sub="Their permissions are locked" className="mb-1" />{rows(base)}</Tile>
        <Rules />
      </div>
    </div>
  );
}

function SideList({ roles, activeId }: { roles: RoleRow[]; activeId: string }) {
  const group = (title: string, list: RoleRow[]) => (
    <div className="mt-3 first:mt-0">
      <h2 className="mb-1 px-3 text-[13px] font-semibold text-ink-3">{title}</h2>
      <ul>{list.map((r) => (
        <li key={r.id}>
          <Link to={`/console/admin/roles/${r.id}`} aria-current={r.id === activeId ? 'page' : undefined}
            className={cn('press flex min-h-11 items-center rounded-xl px-3 py-1.5 text-[15px]', r.id === activeId ? 'bg-green-light font-bold text-green-dark' : 'font-medium text-ink-2 hover:bg-field')}>
            {r.name}
          </Link>
        </li>
      ))}</ul>
    </div>
  );
  return (
    <nav aria-label="Roles" className="hidden rounded-tile bg-tile p-3 lg:block">
      {group('Roles you can change', roles.filter((r) => !r.locked))}
      {group('Built-in roles', roles.filter((r) => r.locked))}
      <Button variant="text" className="mt-2 px-3" icon={<Plus className="size-4" />} to="/console/admin/roles/new">New role</Button>
    </nav>
  );
}

function Editor({ detail }: { detail: RoleDetail }) {
  const { role } = detail;
  const isNew = role.id === 'new';
  const own = detail.actor_holds;
  const lockedAccess = role.locked || own;
  const toast = useToast();
  const elections = useApi(() => listElections(), []);
  const initial = useMemo<RoleDraft>(() => ({
    id: isNew ? undefined : role.id, name: role.name, description: role.description, scope: role.scope,
    grants: JSON.parse(JSON.stringify(role.grants)), sensitive: [...role.sensitive], holder_ids: [...role.holder_ids],
  }), [role, isNew]);
  const [draft, setDraft] = useState<RoleDraft>(initial);
  const [v, setV] = useState<Validation | null>(null);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => { setDraft(initial); }, [initial]);
  useEffect(() => {
    let live = true; setV(null);
    const t = setTimeout(() => { validateRole(draft).then((r) => { if (live && r.ok) setV(r.data); }); }, 150);
    return () => { live = false; clearTimeout(t); };
  }, [draft]);

  const set = (patch: Partial<RoleDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const setLevel = (m: Module, top: '' | Level) => set({ grants: { ...draft.grants, [m]: top ? LEVELS.slice(0, LEVELS.indexOf(top) + 1) : [] } });
  const toggleSensitive = (s: Sensitive, m: Module, on: boolean) => {
    if (!on) set({ sensitive: draft.sensitive.filter((x) => x !== s) });
    else set({ sensitive: [...draft.sensitive, s], grants: { ...draft.grants, [m]: LEVELS } });
  };

  const person = (id: string) => detail.candidates.find((c) => c.id === id) ?? detail.holders.find((c) => c.id === id);
  const holders = draft.holder_ids.map(person).filter((x): x is NonNullable<typeof x> => !!x);
  const added = draft.holder_ids.filter((id) => !initial.holder_ids.includes(id)).map((id) => person(id)?.name ?? id);
  const removed = initial.holder_ids.filter((id) => !draft.holder_ids.includes(id)).map((id) => person(id)?.name ?? id);
  const levelChanges = MODULES.filter((m) => topLevel(draft.grants[m.key]) !== topLevel(initial.grants[m.key]))
    .map((m) => `${m.label}: ${LEVEL_OPTION[topLevel(initial.grants[m.key])]} → ${LEVEL_OPTION[topLevel(draft.grants[m.key])]}`);
  const dropped = initial.sensitive.filter((s) => !draft.sensitive.includes(s)).map((s) => SENSITIVE_LABEL[s]);
  const asking = (v?.added_sensitive ?? []).map((s) => SENSITIVE_LABEL[s]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const approval = !!v?.needs_approval;
  const broken = v?.broken ?? [];
  const nameMissing = !!v?.name_error && (dirty || !isNew);
  const canSave = !!v && broken.length === 0 && !v.name_error && dirty;
  const approvers = detail.approvers.length ? orList(detail.approvers) : 'an ELECOM head';
  const gained = role.sensitive.filter((s) => draft.sensitive.includes(s)).map((s) => SENSITIVE_LABEL[s]);

  const doSave = async () => {
    const r = await saveRole(draft);
    if (!r.ok) return r.error.message;
    if (isNew) navigate(`/console/admin/roles/${r.data.role.id}`, { replace: true });
    toast(r.data.pending ? { title: 'Request sent for approval', body: `The new permission works after ${approvers} approves it.`, tone: 'success' } : { title: 'Role saved', body: 'The change is in the audit log.', tone: 'success' });
    return true;
  };

  const holdersTile = (
    <Tile data-section="holders">
      <TileHeader title="Who has this role" className="mb-1" />
      {holders.length === 0 ? <p className="py-2 text-[15px] text-ink-3">Nobody has this role yet.</p> : (
        <ul className="divide-y divide-hairline">
          {holders.map((h) => (
            <li key={h.id} className="flex items-center gap-3 py-2.5">
              <Avatar initials={h.initials} size={36} />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold text-ink">{h.name}</p>
                <p className="text-[13px] text-ink-3">{!initial.holder_ids.includes(h.id) ? 'Added · not saved yet' : h.college ?? 'University'}</p>
              </div>
              {!own && <Button variant="text" aria-label={`Remove ${h.name}`} onClick={() => set({ holder_ids: draft.holder_ids.filter((x) => x !== h.id) })}>Remove</Button>}
            </li>
          ))}
        </ul>
      )}
      {removed.length > 0 && <p className="mt-1 text-[14px] font-semibold text-wait-fg">Removing {removed.join(', ')} when you save.</p>}
      {!own && (
        <SelectField label="Add a person" wrapClassName="mt-3 max-w-sm" value="" onChange={(e) => e.target.value && set({ holder_ids: [...draft.holder_ids, e.target.value] })}>
          <option value="">Choose a person</option>
          {detail.candidates.filter((c) => !draft.holder_ids.includes(c.id)).map((c) => <option key={c.id} value={c.id}>{c.name}{c.capabilities.length ? ` (${c.capabilities.includes('candidate') ? 'candidate' : 'party representative'})` : ''}</option>)}
        </SelectField>
      )}
    </Tile>
  );

  const accessTile = (
    <Tile data-section="access">
      <TileHeader title="What this role can do" sub={lockedAccess ? undefined : 'View means look. Manage means change. Approve means sign off.'} className="mb-1" />
      {lockedAccess ? (
        <>
          {MODULES.some((m) => topLevel(draft.grants[m.key])) ? (
            <Facts items={MODULES.filter((m) => topLevel(draft.grants[m.key])).map((m): [string, React.ReactNode] => [m.label, (
              <span className="block text-right">{LEVEL_OPTION[topLevel(draft.grants[m.key])]}
                {m.sensitive.filter((s) => draft.sensitive.includes(s)).map((s) => <span key={s} className="block text-[13px] text-ink-3"><Lock className="mr-1 inline size-3.5" aria-hidden />{SENSITIVE_LABEL[s]}</span>)}
              </span>
            )])} />
          ) : <p className="py-2 text-[15px] text-ink-3">No staff permissions.</p>}
        </>
      ) : (
        <ul className="divide-y divide-hairline">
          {MODULES.map((m) => (
            <li key={m.key} data-module={m.key} className="py-3">
              <div className="grid gap-1.5 sm:grid-cols-[minmax(0,1fr)_290px] sm:items-center sm:gap-4">
                <div><p className="text-[16px] font-extrabold text-ink">{m.label}</p><p className="text-[13px] text-ink-3">{m.about}</p></div>
                <SelectField label={<span className="sr-only">{m.label} access</span>} wrapClassName="gap-0" value={topLevel(draft.grants[m.key])} onChange={(e) => setLevel(m.key, e.target.value as '' | Level)}>
                  {(['', ...LEVELS] as const).map((l) => <option key={l} value={l}>{LEVEL_OPTION[l]}</option>)}
                </SelectField>
              </div>
              {m.sensitive.length > 0 && (
                <div className="mt-2 grid gap-1 sm:pl-4">
                  {m.sensitive.map((s) => {
                    const on = draft.sensitive.includes(s);
                    const waiting = detail.pending.filter((p) => p.permission === s);
                    const isAdded = on && !initial.sensitive.includes(s);
                    return (
                      <Checkbox key={s} checked={on} onChange={(x) => toggleSensitive(s, m.key, x)} label={<><Lock className="mr-1.5 inline size-4 text-green" aria-hidden />{SENSITIVE_LABEL[s]}</>}
                        description={<>
                          {SENSITIVE_HELP[s]}
                          {isAdded && <span className="block font-semibold text-wait-fg">Will not work until {approvers} approves.</span>}
                          {!on && waiting.length > 0 && <span className="block font-semibold text-wait-fg">Already asked for {waiting.map((w) => w.person_name).join(', ')}. Waiting for {approvers}.</span>}
                        </>} />
                    );
                  })}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );

  const aboutFields = (
    <div className="grid gap-3 py-1 md:grid-cols-2">
      <TextField label="Role name" value={draft.name} onChange={(e) => set({ name: e.target.value })} readOnly={lockedAccess} error={nameMissing ? v?.name_error : null} />
      <TextField label="Description" value={draft.description} onChange={(e) => set({ description: e.target.value })} readOnly={own} />
      <SelectField label="Where it applies" value={draft.scope.type} disabled={lockedAccess}
        onChange={(e) => { const t = e.target.value; set({ scope: t === 'university' ? { type: 'university' } : t === 'college' ? { type: 'college', college_id: detail.colleges[2]?.id ?? 'col-c' } : { type: 'election', election_id: 'el-ssc-2027' } }); }}>
        <option value="university">Whole university</option><option value="college">One college</option><option value="election">One election</option>
      </SelectField>
      {draft.scope.type === 'college' && (
        <SelectField label="College" value={draft.scope.college_id} disabled={lockedAccess} onChange={(e) => set({ scope: { type: 'college', college_id: e.target.value } })}>
          {detail.colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </SelectField>
      )}
      {draft.scope.type === 'election' && (
        <SelectField label="Election" value={draft.scope.election_id} disabled={lockedAccess} onChange={(e) => set({ scope: { type: 'election', election_id: e.target.value } })}>
          {(elections.data ?? []).map((el) => <option key={el.id} value={el.id}>{el.name}</option>)}
        </SelectField>
      )}
      <p className="text-[14px] text-ink-3 md:col-span-2">Access ends with the term: {fmtDay(role.expires_at)}, 2027.</p>
    </div>
  );

  return (
    <>
      <PageHeader eyebrow="Admin · Role" title={isNew ? 'New role' : role.name} sub={isNew ? 'Name it, choose what it can do, then add people.' : role.description} />
      <div className="grid gap-3 md:gap-4">
        {own && <Callout tone="warning" title="You hold this role, so you can only look">Another System Administrator has to change it.</Callout>}
        {!own && role.locked && <Callout tone="info" title="Built-in role">Its permissions are locked. You can change who has it.</Callout>}
        {detail.pending.length > 0 && (
          <Callout tone="warning" title="Waiting for approval">
            {detail.pending.map((p) => <span key={p.id} className="block">{p.permission_label} for {p.person_name}</span>)}
            <span className="block">It does not work until {approvers} approves.</span>
          </Callout>
        )}
        {isNew ? <><Tile><TileHeader title="About this role" className="mb-2" />{aboutFields}</Tile>{accessTile}{holdersTile}</> : <>
          {holdersTile}{accessTile}
          <Tile pad="sm" className="px-5 md:px-6"><Disclosure summary="Name, description and where it applies">{aboutFields}</Disclosure></Tile>
        </>}
        {detail.history.length > 0 && (
          <Tile pad="sm" className="px-5 md:px-6">
            <Disclosure summary={`History (${detail.history.length})`}>
              <ul className="divide-y divide-hairline text-[14px] text-ink-2">{detail.history.map((h, i) => <li key={i} className="py-2"><span className="tabular block text-ink-3">{fmtDay(h.at)}</span>{h.sentence}</li>)}</ul>
            </Disclosure>
          </Tile>
        )}
        <Rules />

        <div data-region="save" className={cn('rounded-tile bg-tile p-4 md:px-6', (dirty || broken.length > 0) && !own && 'sticky bottom-3 z-20 shadow-[0_8px_30px_rgb(0_0_0/.18)]')}>
          <div aria-live="polite" className="text-[14px]">
            {broken.length > 0 ? (
              <ul className="space-y-1">{broken.map((b) => <li key={b.rule} className="font-semibold text-danger-fg"><b>Safety rule {b.rule}: </b>{b.message}</li>)}</ul>
            ) : nameMissing || (dirty && v?.name_error) ? <p className="font-semibold text-danger-fg">{v?.name_error}</p>
              : approval ? <p className="text-ink-2"><b className="text-ink">{asking.join(', ')}</b> needs a second person: {approvers}.</p>
              : <p className="text-ink-2">{dirty ? 'You have changes that are not saved.' : 'No changes yet.'}</p>}
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <Button className="w-full sm:w-auto" onClick={() => setConfirming(true)} disabled={!canSave} icon={<Lock className="size-[18px]" />}>{approval ? 'Save and request approval' : 'Save role'}</Button>
            {dirty && <Button variant="text" onClick={() => setDraft(initial)}>Undo changes</Button>}
          </div>
        </div>
      </div>

      <ConfirmDialog open={confirming} onClose={() => setConfirming(false)} sensitive title={isNew ? `Create the role ${draft.name.trim()}?` : `Change ${role.name}?`}
        body={approval ? `${asking.join(', ')} will wait until ${approvers} approves. Everything else changes now.` : 'These changes take effect now and are logged.'}
        confirmLabel={approval ? 'Save and request approval' : 'Save role'} confirmingLabel="Saving" onConfirm={doSave}>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-[14px]">
          {added.length > 0 && <li><b>Gets this role:</b> {added.join(', ')}{gained.length > 0 && ` (with ${gained.join(', ')})`}</li>}
          {removed.length > 0 && <li><b>Loses this role:</b> {removed.join(', ')}</li>}
          {asking.length > 0 && <li><b>Waiting for approval:</b> {asking.join(', ')} for {holders.map((h) => h.name).join(', ') || 'you'}</li>}
          {dropped.length > 0 && <li><b>Turned off:</b> {dropped.join(', ')}</li>}
          {!approval && levelChanges.map((c) => <li key={c}>{c}</li>)}
          {added.length + removed.length + asking.length + dropped.length + (approval ? 0 : levelChanges.length) === 0 && <li>Name, description or where it applies</li>}
        </ul>
      </ConfirmDialog>
    </>
  );
}

function EditorLoader({ id }: { id: string }) {
  const q = useApi(() => getRole(id), [id]);
  if (q.status === 'error' && !q.data && q.error.status === 404) {
    return <><PageHeader eyebrow="Admin" title="Role not found" /><Tile><EmptyState title="We could not find this role" action={<Button variant="tonal" to="/console/admin/roles">See all roles</Button>} /></Tile></>;
  }
  return <ScreenState q={q} loading={<><PageHeader eyebrow="Admin · Role" title="Role" /><SkeletonTile lines={5} /></>}>{(d) => <Editor key={d.role.id} detail={d} />}</ScreenState>;
}

export default function Roles({ params }: ScreenProps) {
  const id = params.id;
  const q = useApi(() => listRoles(), []);
  return (
    <div data-screen="ADM-02">
      <AdminTabs active="roles" />
      {id ? (
        <div className="grid items-start gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
          {q.data ? <SideList roles={q.data} activeId={id} /> : <div className="hidden lg:block" />}
          <div className="min-w-0 max-w-3xl">
            <Link to="/console/admin/roles" className="mb-1 inline-flex min-h-11 items-center gap-1 text-[15px] font-bold text-green lg:hidden"><ChevronLeft className="size-4" aria-hidden />All roles</Link>
            <EditorLoader id={id} />
          </div>
        </div>
      ) : (
        <>
          <PageHeader eyebrow="Admin" title="Roles and access" sub="A role says what a person can do. Choose one to see or change it."
            actions={<Button icon={<Plus className="size-[18px]" />} to="/console/admin/roles/new">New role</Button>} />
          <ScreenState q={q}>{(roles) => <RoleIndex roles={roles} />}</ScreenState>
        </>
      )}
    </div>
  );
}

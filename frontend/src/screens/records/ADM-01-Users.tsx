// ADM-01 · Users · /console/admin/users · P2
// Purpose: staff accounts: invite, sign out all devices, reset backup codes (shown once).
// Permission: Admin · view (changes: manage). API: listUsers, inviteUser, listRoles, resetBackupCodes, signOutAllDevices.
import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { PageHeader, Tile, Button, Pill, TextField, SelectField, Callout } from '@/components/ui';
import { ScreenState, DataTable, Dialog, ConfirmDialog, useToast, type Column } from '@/components/patterns';
import { AdminTabs } from '@/components/patterns/records/AreaTabs';
import { Facts } from '@/components/patterns/records/bits';
import { useApi } from '@/lib/useApi';
import { listUsers, inviteUser, listRoles, resetBackupCodes, signOutAllDevices, useSession } from '@/mock/api';
import type { UserRow } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

const place = (u: UserRow) => u.college ?? 'University';

export default function Users(_: ScreenProps) {
  const q = useApi(() => listUsers(), []);
  const roles = useApi(() => listRoles(), []);
  const s = useSession();
  const canManage = !!s.perms.grants.admin?.includes('manage');
  const toast = useToast();
  const [inv, setInv] = useState(false);
  const [f, setF] = useState({ name: '', email: '', role_id: '' });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<UserRow | null>(null);
  const [act, setAct] = useState<null | 'signout' | 'reset'>(null);
  const [codes, setCodes] = useState<string[] | null>(null);

  const invite = async () => {
    setBusy(true); setErrs({});
    const r = await inviteUser(f);
    setBusy(false);
    if (!r.ok) { setErrs(r.error.fields ?? { name: r.error.message }); return; }
    setInv(false); setF({ name: '', email: '', role_id: '' });
    toast({ title: 'Invitation sent', body: `${r.data.display_name} will get an email to set up their account.`, tone: 'success' });
    q.reload();
  };
  const reset = async () => {
    const r = await resetBackupCodes({ id: sel!.id });
    if (!r.ok) return r.error.message;
    setCodes(r.data.codes); return true;
  };
  const signOut = async () => {
    const r = await signOutAllDevices({ id: sel!.id });
    if (!r.ok) return r.error.message;
    toast({ title: 'Signed out everywhere', body: `${sel!.name} must sign in again.`, tone: 'success' });
    setSel(null); return true;
  };
  const closeAll = () => { setSel(null); setAct(null); setCodes(null); };

  const invited = <Pill tone="waiting">Invited</Pill>;
  const cols: Column<UserRow>[] = [
    { key: 'name', header: 'Name', cell: (u) => <span className="inline-flex flex-wrap items-center gap-2 font-bold text-ink">{u.name}{u.status === 'invited' && invited}</span>, sort: (u) => u.name },
    { key: 'roles', header: 'Role', cell: (u) => u.roles.join(', ') || 'No role', sort: (u) => u.roles.join(', ') },
    { key: 'college', header: 'College', cell: place, sort: place },
  ];
  const offered = (roles.data ?? []).filter((r) => r.id !== 'role-student' && r.sensitive.length === 0);

  return (
    <div data-screen="ADM-01">
      <AdminTabs active="users" />
      <PageHeader eyebrow="Admin" title="Users" sub="Staff and watchers who can sign in. Choose a person to help with their account."
        actions={canManage ? <Button icon={<UserPlus className="size-[18px]" />} onClick={() => setInv(true)}>Invite a user</Button> : undefined} />
      <Tile>
        <ScreenState q={q}>{(rows) => (
          <DataTable rows={rows} columns={cols} rowKey={(u) => u.id} onRowClick={setSel} searchText={(u) => `${u.name} ${u.roles.join(' ')} ${place(u)}`} searchPlaceholder="Search by name, role or college"
            countLabel={(n) => `${n} ${n === 1 ? 'user' : 'users'}`} caption="Users"
            phoneRow={(u) => (
              <span className="block">
                <span className="flex flex-wrap items-center gap-2 text-[15px] font-bold text-ink">{u.name}{u.status === 'invited' && invited}</span>
                <span className="block text-[13px] text-ink-3">{u.roles.join(', ') || 'No role'} · {place(u)}</span>
              </span>
            )} />
        )}</ScreenState>
      </Tile>

      {inv && (
        <Dialog open onClose={() => setInv(false)} title="Invite a user"
          footer={<><Button variant="secondary" className="bg-field" onClick={() => setInv(false)}>Cancel</Button><Button onClick={invite} loading={busy} loadingText="Sending…">Send invitation</Button></>}>
          <div className="flex flex-col gap-3">
            <TextField label="Full name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} error={errs.name} />
            <TextField label="Email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} error={errs.email} />
            <SelectField label="Role" value={f.role_id} onChange={(e) => setF({ ...f, role_id: e.target.value })} error={errs.role_id}
              helper="Roles with sensitive permissions are not listed. Add people to those in Roles, where an ELECOM head approves.">
              <option value="">Choose a role</option>
              {offered.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </SelectField>
          </div>
        </Dialog>
      )}

      <Dialog open={!!sel && !act && !codes} onClose={closeAll} title={sel?.name}>
        {sel && (
          <>
            <Facts items={[['Role', sel.roles.join(', ') || 'No role'], ['College', place(sel)], ['Email', sel.email], ['Account', sel.status === 'invited' ? 'Invited, not set up yet' : 'Active']]} />
            {canManage ? (
              <div className="mt-4 grid gap-4 border-t border-hairline pt-4">
                <div><Button variant="tonal" full onClick={() => setAct('signout')}>Sign out all devices</Button><p className="mt-1.5 text-[13px] text-ink-3">For a lost phone or a shared computer.</p></div>
                <div><Button variant="tonal" full onClick={() => setAct('reset')}>Reset backup codes</Button><p className="mt-1.5 text-[13px] text-ink-3">For someone who lost their codes.</p></div>
              </div>
            ) : <p className="mt-4 text-[14px] text-ink-3">The System Admin makes account changes.</p>}
          </>
        )}
      </Dialog>

      <ConfirmDialog open={act === 'signout'} onClose={() => setAct(null)} title={`Sign out ${sel?.name} everywhere?`} body="They will need to sign in again on every device." confirmLabel="Sign out" onConfirm={signOut} />
      <ConfirmDialog open={act === 'reset' && !codes} onClose={() => setAct(null)} tone="destructive" title={`Reset backup codes for ${sel?.name}?`} body="Their old codes stop working right away. Six new codes are shown to you once." confirmLabel="Reset codes" onConfirm={reset} />
      {codes && (
        <Dialog open onClose={closeAll} title={`New backup codes for ${sel?.name}`} footer={<Button onClick={closeAll}>I saved them</Button>}>
          <Callout tone="warning">These codes are shown once. Give them to {sel?.name} safely.</Callout>
          <ul className="tabular mt-3 grid grid-cols-2 gap-2 text-[16px] font-bold text-ink">{codes.map((c) => <li key={c} className="rounded-input bg-field px-3 py-2">{c}</li>)}</ul>
        </Dialog>
      )}
    </div>
  );
}

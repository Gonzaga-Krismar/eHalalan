// ADM-04 · Party watchers · /console/admin/watchers · P3
// Purpose: who may watch the count for each party. Read-only access, revocable.
// Permission: Admin · manage. API: listWatchers, assignWatcher, revokeWatcher, listParties.
import { useState } from 'react';
import { Eye, UserPlus } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button, Avatar, TextField, SelectField } from '@/components/ui';
import { ScreenState, Dialog, ConfirmDialog, EmptyState, useToast } from '@/components/patterns';
import { AdminTabs } from '@/components/patterns/records/AreaTabs';
import { useApi } from '@/lib/useApi';
import { listWatchers, assignWatcher, revokeWatcher, listParties } from '@/mock/api';
import type { WatcherRow } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

export default function Watchers(_: ScreenProps) {
  const q = useApi(() => listWatchers(), []);
  const parties = useApi(() => listParties(), []);
  const toast = useToast();
  const [add, setAdd] = useState(false);
  const [f, setF] = useState({ name: '', party_id: '' });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [rev, setRev] = useState<WatcherRow | null>(null);

  const submit = async () => {
    setBusy(true); setErrs({});
    const r = await assignWatcher(f);
    setBusy(false);
    if (!r.ok) { setErrs(r.error.fields ?? { name: r.error.message }); return; }
    setAdd(false); setF({ name: '', party_id: '' });
    toast({ title: 'Watcher assigned', body: `${r.data.display_name} can watch turnout and witness certification.`, tone: 'success' });
    q.reload();
  };

  return (
    <div data-screen="ADM-04">
      <AdminTabs active="watchers" />
      <PageHeader eyebrow="Admin" title="Party watchers" sub="Watchers can see turnout and witness certification. They cannot see voters or ballots, or change anything."
        actions={<Button icon={<UserPlus className="size-[18px]" />} onClick={() => setAdd(true)}>Assign a watcher</Button>} />
      <div className="max-w-3xl">
        <ScreenState q={q} empty={(d) => d.length === 0} emptyView={<Tile><EmptyState icon={<Eye />} title="No watchers yet" body="Assign at least one watcher for each party." /></Tile>}>
          {(rows) => {
            const groups = [...new Set(rows.map((w) => w.party_name ?? 'No party'))];
            return (
              <Tile>
                {groups.map((party) => {
                  const list = rows.filter((w) => (w.party_name ?? 'No party') === party);
                  return (
                    <div key={party} className="mt-5 first:mt-0">
                      <TileHeader title={party} sub={`${list.length} ${list.length === 1 ? 'watcher' : 'watchers'}`} className="mb-1" />
                      <ul className="divide-y divide-hairline">
                        {list.map((w) => (
                          <li key={w.id} className="flex items-center gap-3 py-3">
                            <Avatar initials={w.initials} size={40} />
                            <div className="min-w-0 flex-1"><p className="text-[16px] font-bold text-ink">{w.name}</p>{w.college && <p className="text-[14px] text-ink-3">{w.college}</p>}</div>
                            <Button variant="text" aria-label={`Revoke access for ${w.name}`} onClick={() => setRev(w)}>Revoke</Button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </Tile>
            );
          }}
        </ScreenState>
      </div>
      {add && (
        <Dialog open onClose={() => setAdd(false)} title="Assign a watcher"
          footer={<><Button variant="secondary" className="bg-field" onClick={() => setAdd(false)}>Cancel</Button><Button onClick={submit} loading={busy} loadingText="Assigning…">Assign</Button></>}>
          <div className="flex flex-col gap-3">
            <p className="text-[14px] text-ink-3">They get read-only access to turnout and certification.</p>
            <TextField label="Full name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} error={errs.name} />
            <SelectField label="Party" value={f.party_id} onChange={(e) => setF({ ...f, party_id: e.target.value })} error={errs.party_id}>
              <option value="">Choose a party</option>{(parties.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </SelectField>
          </div>
        </Dialog>
      )}
      <ConfirmDialog open={!!rev} onClose={() => setRev(null)} tone="destructive" title={`Revoke access for ${rev?.name}?`} body="They can no longer see turnout or witness certification. This is logged." confirmLabel="Revoke access" cancelLabel="Keep access"
        onConfirm={async () => { const r = await revokeWatcher({ id: rev!.id }); if (!r.ok) return r.error.message; toast({ title: 'Access revoked', tone: 'success' }); q.reload(); return true; }} />
    </div>
  );
}

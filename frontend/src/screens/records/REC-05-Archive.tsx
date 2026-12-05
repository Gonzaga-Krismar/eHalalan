// REC-05 · Archive and retention · /console/records/archive · P3
// Purpose: how long each kind of data is kept, and two-person deletion. Blocked while a case is open.
// Permission: Records · approve. API: getRetention, requestDeletion, approveDeletion.
import { useState } from 'react';
import { PageHeader, Tile, TileHeader, Button, Pill } from '@/components/ui';
import { ScreenState, ConfirmDialog, useToast } from '@/components/patterns';
import { RecordsTabs } from '@/components/patterns/records/AreaTabs';
import { SignOff, orList } from '@/components/patterns/records/bits';
import { useApi } from '@/lib/useApi';
import { cn, fmtDateTime } from '@/lib/format';
import { getRetention, requestDeletion, approveDeletion, useSession } from '@/mock/api';
import { Link } from '@/lib/router';
import type { RetentionRow } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

type Mode = 'request' | 'approve' | 'cancel';
const protectedRow = (r: RetentionRow) => r.key === 'results' || r.key === 'audit';

function Waiting({ r, mine, canRoles, act }: { r: RetentionRow; mine: boolean; canRoles: boolean; act: (m: Mode) => void }) {
  const d = r.deletion!;
  const nobody = r.second_approvers.length === 0;
  return (
    <Tile data-deletion={r.key} aria-labelledby={`del-${r.key}`}>
      <h2 id={`del-${r.key}`} className="text-[20px] leading-6 font-extrabold tracking-[-0.02em] text-ink">Delete {r.label.toLowerCase()}? Approved by 1 of 2</h2>
      <p className="mt-1 text-[15px] text-ink-2">Nothing has been deleted. The second approval deletes this data for good.</p>
      <SignOff label="Approvals" className="my-3 border-y border-hairline" slots={[
        { done: true, title: `${d.requested_by_name} asked for deletion`, note: fmtDateTime(d.at) },
        {
          done: false, title: 'Second approval: waiting',
          note: nobody
            ? <>Nobody else can approve yet. Someone else needs the Records · Approve permission{canRoles ? <>. <Link to="/console/admin/roles" className="font-bold text-green underline">Give it in Roles</Link></> : '. Ask the System Admin to give it in Roles.'}</>
            : mine ? `${orList(r.second_approvers)} must approve. You asked, so you cannot.` : 'You can approve or leave it for someone else.',
        },
      ]} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        {!mine && <Button variant="destructive" onClick={() => act('approve')}>Approve and delete</Button>}
        <Button variant="tonal" onClick={() => act('cancel')}>Cancel the request</Button>
      </div>
    </Tile>
  );
}

export default function Archive(_: ScreenProps) {
  const q = useApi(() => getRetention(), []);
  const s = useSession();
  const canRoles = !!s.perms.grants.admin?.includes('approve');
  const toast = useToast();
  const [t, setT] = useState<{ row: RetentionRow; mode: Mode } | null>(null);
  const run = async () => {
    if (!t) return false;
    const r = t.mode === 'request' ? await requestDeletion({ key: t.row.key }) : await approveDeletion({ key: t.row.key, cancel: t.mode === 'cancel' });
    if (!r.ok) return r.error.message;
    toast({ title: t.mode === 'request' ? 'Deletion requested' : t.mode === 'approve' ? 'Deletion approved' : 'Request cancelled', body: t.mode === 'request' ? 'Nothing is deleted until a second person approves.' : 'It is in the audit log.', tone: 'success' });
    q.reload(); return true;
  };
  const name = t?.row.label.toLowerCase() ?? '';
  return (
    <div data-screen="REC-05">
      <RecordsTabs active="archive" />
      <PageHeader eyebrow="Records" title="Archive and retention" sub="How long each kind of data is kept. Deleting early needs two different people." />
      <ScreenState q={q}>{(rows) => {
        const waiting = rows.filter((r) => r.deletion?.status === 'waiting');
        return (
          <div className="grid max-w-5xl gap-3 md:gap-4">
            {waiting.map((r) => <Waiting key={r.key} r={r} mine={r.deletion!.requested_by === s.user?.id} canRoles={canRoles} act={(mode) => setT({ row: r, mode })} />)}
            <Tile>
              <TileHeader title="What is kept, and until when" sub="Demo periods. ELECOM and the Data Protection Officer set the real ones." className="mb-2" />
              <div aria-hidden className="hidden grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,2fr)_minmax(0,4fr)] gap-4 border-b border-hairline pb-2 text-[13px] font-semibold text-ink-3 lg:grid">
                <span>Data</span><span>Kept</span><span>Delete on</span><span>Deleting early</span>
              </div>
              <ul className="divide-y divide-hairline">
                {rows.map((r) => (
                  <li key={r.key} data-row={r.key} className="grid gap-x-4 gap-y-1 py-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,2fr)_minmax(0,4fr)] lg:items-center">
                    <h3 className="text-[16px] font-bold text-ink">{r.label}</h3>
                    <p className="text-[14px] text-ink-2"><span className="text-ink-3 lg:hidden">Kept: </span>{r.keep}</p>
                    <p className="tabular text-[14px] text-ink-2"><span className="text-ink-3 lg:hidden">Delete on: </span>{r.delete_on === 'Never' ? 'Never' : r.delete_on}</p>
                    <div>
                      {r.deletion?.status === 'approved' ? <><Pill tone="ready">Deletion approved</Pill><p className="mt-1 text-[13px] text-ink-3">2 of 2: {r.deletion.requested_by_name} and {r.deletion.approved_by_name}</p></>
                        : r.deletion ? <p className="text-[14px] font-semibold text-wait-fg">Waiting for a second approval (above)</p>
                        : protectedRow(r) ? <p className="text-[14px] text-ink-3">Not allowed</p>
                        : (
                          <>
                            <Button variant="text" className={cn(!r.blocked_by && 'text-danger-fg')} disabled={!!r.blocked_by} aria-describedby={r.blocked_by ? `why-${r.key}` : undefined} onClick={() => setT({ row: r, mode: 'request' })}>Request deletion</Button>
                            {r.blocked_by && <p id={`why-${r.key}`} className="text-[13px] text-ink-3">Not possible while a case is open ({r.blocked_by}).</p>}
                          </>
                        )}
                    </div>
                  </li>
                ))}
              </ul>
            </Tile>
          </div>
        );
      }}</ScreenState>
      <ConfirmDialog open={!!t} onClose={() => setT(null)} onConfirm={run} tone={t?.mode === 'cancel' ? 'primary' : 'destructive'}
        title={t?.mode === 'request' ? `Ask to delete ${name}?` : t?.mode === 'approve' ? `Delete ${name} for good?` : 'Cancel the request?'}
        body={t?.mode === 'request'
          ? (t.row.second_approvers.length ? `Nothing is deleted yet. ${orList(t.row.second_approvers)} must also approve.` : 'Nothing is deleted yet. A second person must approve, and right now nobody else has that permission.')
          : t?.mode === 'approve' ? `You give the second approval. All ${name} are deleted now and cannot be recovered.` : 'Nothing will be deleted.'}
        confirmLabel={t?.mode === 'request' ? 'Request deletion' : t?.mode === 'approve' ? 'Delete for good' : 'Cancel request'}
        cancelLabel={t?.mode === 'cancel' ? 'Keep it' : 'Cancel'} />
    </div>
  );
}

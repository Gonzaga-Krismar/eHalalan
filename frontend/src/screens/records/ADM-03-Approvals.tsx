// ADM-03 · Sensitive grant approvals · /console/admin/approvals · P2
// Purpose: an ELECOM head approves or rejects pending sensitive permissions (rule 2). Never your own request.
// Permission: ELECOM heads (Records · approve). API: listGrantRequests, decideGrant.
import { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button } from '@/components/ui';
import { ScreenState, ConfirmDialog, EmptyState, useToast } from '@/components/patterns';
import { RecordsTabs } from '@/components/patterns/records/AreaTabs';
import { Facts, Disclosure, orList } from '@/components/patterns/records/bits';
import { useApi } from '@/lib/useApi';
import { fmtDateTime } from '@/lib/format';
import { listGrantRequests, decideGrant } from '@/mock/api';
import type { GrantRow } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

function Request({ r, main, act }: { r: GrantRow; main: boolean; act: (d: 'approve' | 'reject') => void }) {
  return (
    <Tile data-request={r.id} aria-labelledby={`req-${r.id}`}>
      <h3 id={`req-${r.id}`} className="text-[20px] leading-6 font-extrabold tracking-[-0.02em] text-ink">{r.title}</h3>
      <p className="mt-1 text-[15px] text-ink-2">{r.effect}</p>
      <Facts className="mt-2 border-t border-hairline" items={[
        r.role_name ? ['Role', r.role_name] : null,
        r.scope ? ['Where it applies', r.scope] : null,
        ['Asked by', `${r.requested_by_name}, ${fmtDateTime(r.created_at)}`],
        ['Second person', r.own ? `Waiting for ${orList(r.deciders) || 'nobody yet'}` : 'You'],
      ]} />
      {r.own ? (
        <p className="border-t border-hairline pt-3 text-[14px] font-semibold text-wait-fg">
          You can't decide your own request. {r.deciders.length ? `${orList(r.deciders)} must decide it.` : 'No other ELECOM head can decide it yet.'}
        </p>
      ) : (
        <div className="border-t border-hairline pt-4">
          <p className="mb-3 text-[14px] text-ink-2">If you approve, it works right away. If you reject, it stays off.</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <Button size="lg" variant={main ? 'primary' : 'tonal'} icon={<Lock className="size-[18px]" />} onClick={() => act('approve')}>Approve</Button>
            <Button variant="text" className="justify-center text-danger-fg" onClick={() => act('reject')}>Reject</Button>
          </div>
        </div>
      )}
    </Tile>
  );
}

export default function Approvals(_: ScreenProps) {
  const q = useApi(() => listGrantRequests(), []);
  const toast = useToast();
  const [target, setTarget] = useState<{ row: GrantRow; decision: 'approve' | 'reject' } | null>(null);

  const run = async () => {
    if (!target) return false;
    const r = await decideGrant({ id: target.row.id, decision: target.decision });
    if (!r.ok) return r.error.message;
    toast(target.decision === 'approve'
      ? { title: 'Approved', body: `${target.row.title} is now active.`, tone: 'success' }
      : { title: 'Rejected', body: 'The request is closed. Nothing changed.', tone: 'info' });
    q.reload();
    return true;
  };

  return (
    <div data-screen="ADM-03">
      <RecordsTabs active="approvals" />
      <PageHeader eyebrow="Admin" title="Approvals" sub="Sensitive permissions work only after a second person, an ELECOM head, agrees." />
      <ScreenState q={q} empty={(d) => d.length === 0} emptyView={<Tile><EmptyState icon={<ShieldCheck />} title="Nothing to approve" body="New requests from the role editor show up here." /></Tile>}>
        {(rows) => {
          const pending = rows.filter((r) => r.status === 'pending');
          const forMe = pending.filter((r) => !r.own), mine = pending.filter((r) => r.own);
          const done = rows.filter((r) => r.status !== 'pending');
          return (
            <div className="grid max-w-3xl gap-3 md:gap-4">
              <h2 className="text-[18px] font-extrabold text-ink">Needs your decision: <span className="tabular">{forMe.length}</span></h2>
              {forMe.length === 0 && <Tile><p className="text-[15px] text-ink-3">Nothing is waiting for you.</p></Tile>}
              {forMe.map((r, i) => <Request key={r.id} r={r} main={i === 0} act={(decision) => setTarget({ row: r, decision })} />)}
              {mine.length > 0 && <><h2 className="mt-2 text-[18px] font-extrabold text-ink">Waiting for someone else</h2>{mine.map((r) => <Request key={r.id} r={r} main={false} act={() => {}} />)}</>}
              {done.length > 0 && (
                <Tile>
                  <TileHeader title="Already decided" className="mb-1" />
                  <ul className="divide-y divide-hairline">
                    {done.slice(0, 3).map((r) => <Decided key={r.id} r={r} />)}
                  </ul>
                  {done.length > 3 && <Disclosure summary={`Show ${done.length - 3} more`}><ul className="divide-y divide-hairline">{done.slice(3).map((r) => <Decided key={r.id} r={r} />)}</ul></Disclosure>}
                </Tile>
              )}
            </div>
          );
        }}
      </ScreenState>
      <ConfirmDialog open={!!target} onClose={() => setTarget(null)} onConfirm={run}
        sensitive={target?.decision === 'approve'}
        title={target?.decision === 'approve' ? 'Approve this permission?' : 'Reject this request?'}
        body={target?.decision === 'approve' ? `${target.row.title}${target.row.scope ? ` (${target.row.scope})` : ''}. It works right away and is logged.` : 'The permission stays off and the person who asked is told.'}
        confirmLabel={target?.decision === 'approve' ? 'Approve' : 'Reject'} tone={target?.decision === 'approve' ? 'primary' : 'destructive'} />
    </div>
  );
}

function Decided({ r }: { r: GrantRow }) {
  return (
    <li className="py-3">
      <p className="text-[15px] font-semibold text-ink">{r.title}</p>
      <p className="text-[13px] text-ink-3">
        <b className={r.status === 'approved' ? 'text-green' : 'text-ink-2'}>{r.status === 'approved' ? 'Approved' : 'Rejected'}</b>
        {r.decided_by_name ? ` by ${r.decided_by_name}` : ''}{r.decided_at ? `, ${fmtDateTime(r.decided_at)}` : ''} · asked by {r.requested_by_name}
      </p>
    </li>
  );
}

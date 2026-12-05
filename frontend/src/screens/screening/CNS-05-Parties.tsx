// CNS-05 · Parties · /console/candidacy/parties · P2
// Purpose: decide party registrations that are waiting; look up the others. Approve, or reject with a reason the party sees.
// Permission: Candidacy·Manage. API: listStaffParties, decideParty.
import { useState } from 'react';
import { PageHeader, Tile, Pill, Button, PARTY_PILL, PartyTag, partyKey, Callout, ListRow, ListGroup } from '@/components/ui';
import { ScreenState, Dialog, ConfirmDialog, EmptyState, useToast } from '@/components/patterns';
import { ReasonDialog } from '@/components/patterns/screening';
import { useApi } from '@/lib/useApi';
import { listStaffParties, decideParty } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

type Row = NonNullable<Extract<Awaited<ReturnType<typeof listStaffParties>>, { ok: true }>['data']>[number];
const candidates = (n: number) => `${n} candidate${n === 1 ? '' : 's'}`;

export default function Parties(_: ScreenProps) {
  const toast = useToast();
  const q = useApi(() => listStaffParties(), []);
  const [sel, setSel] = useState<string | null>(null);
  const [act, setAct] = useState<{ id: string; kind: 'approve' | 'reject' } | null>(null);

  return (
    <div data-screen="CNS-05">
      <PageHeader eyebrow="Candidacy" title="Parties" sub="A party must be approved before it can take candidates." />
      <ScreenState q={q} empty={(d) => d.length === 0} emptyView={<Tile><EmptyState title="No parties yet" body="Party registrations show up here when students file them." /></Tile>}>{(rows) => {
        const waiting = rows.filter((r) => r.status === 'pending');
        const others = rows.filter((r) => r.status !== 'pending');
        const detail = rows.find((r) => r.id === sel) ?? null;
        const target = rows.find((r) => r.id === act?.id) ?? null;
        return (
          <div className="flex max-w-3xl flex-col gap-4">
            <Tile aria-labelledby="wait-h">
              <h2 id="wait-h" className="text-[18px] font-extrabold tracking-[-0.02em] text-ink">Waiting for your decision</h2>
              {waiting.length === 0 ? <p className="mt-1 text-[15px] text-ink-3">No party is waiting.</p> : (
                <ul className="mt-1 divide-y divide-hairline">
                  {waiting.map((p, i) => (
                    <li key={p.id} className="py-4 last:pb-0">
                      <PartyTag party={partyKey(p.id)} name={p.name} className="text-[18px] font-extrabold text-ink" />
                      <p className="mt-1 text-[14px] text-ink-3">{candidates(p.slate_count)} · Representatives: {p.reps.join(', ') || 'none yet'}</p>
                      <p className="mt-2 max-w-[68ch] text-[15px] text-ink-2">{p.platform}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button variant={i === 0 ? 'primary' : 'tonal'} className="w-full md:w-auto" onClick={() => setAct({ id: p.id, kind: 'approve' })} aria-label={`Approve ${p.name}`}>Approve</Button>
                        <Button variant="secondary" className="w-full bg-field md:w-auto" onClick={() => setAct({ id: p.id, kind: 'reject' })} aria-label={`Reject ${p.name}`}>Reject</Button>
                        <Button variant="text" onClick={() => setSel(p.id)}>All details<span className="sr-only"> of {p.name}</span></Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Tile>
            {others.length > 0 && (
              <Tile aria-labelledby="done-h">
                <h2 id="done-h" className="text-[18px] font-extrabold tracking-[-0.02em] text-ink">Already decided</h2>
                <ListGroup className="mt-1">
                  {others.map((p) => <ListRow className="rounded-none!" key={p.id} onClick={() => setSel(p.id)} label={<PartyTag party={partyKey(p.id)} name={p.name} />} sub={candidates(p.slate_count)} value={<span className={p.status === 'rejected' ? 'text-danger-fg' : 'text-ink-2'}>{PARTY_PILL[p.status].label}</span>} />)}
                </ListGroup>
              </Tile>
            )}

            <Dialog open={!!detail} onClose={() => setSel(null)} title={detail?.name ?? ''} footer={<Button variant="secondary" className="bg-field" onClick={() => setSel(null)}>Close</Button>}>
              {detail && <Details p={detail} />}
            </Dialog>
            <ConfirmDialog open={act?.kind === 'approve'} onClose={() => setAct(null)} title={`Approve ${target?.name}?`} confirmLabel="Approve party" confirmingLabel="Approving…"
              body="The party can then confirm candidates on its slate."
              onConfirm={async () => {
                const res = await decideParty({ party_id: target!.id, decision: 'approve' });
                if (!res.ok) return res.error.message;
                toast({ tone: 'success', title: `${target!.name} approved`, body: 'Its representatives were emailed.' }); return true;
              }} />
            <ReasonDialog open={act?.kind === 'reject'} onClose={() => setAct(null)} title={`Reject ${target?.name}?`} confirmLabel="Reject party" label="Reason the party will see"
              body="The representatives will see this reason."
              onSubmit={async (reason) => {
                const res = await decideParty({ party_id: target!.id, decision: 'reject', reason });
                if (!res.ok) return res.error.message;
                toast({ tone: 'success', title: `${target!.name} rejected`, body: 'Its representatives were emailed the reason.' }); return null;
              }} />
          </div>
        );
      }}</ScreenState>
    </div>
  );
}

function Details({ p }: { p: Row }) {
  return (
    <div className="flex flex-col gap-3">
      <div><Pill tone={PARTY_PILL[p.status].tone}>{PARTY_PILL[p.status].label}</Pill></div>
      {p.status === 'rejected' && p.decision_reason && <Callout tone="error" title="Reason">{p.decision_reason}</Callout>}
      <p><span className="font-bold text-ink">Platform. </span>{p.platform}</p>
      <p><span className="font-bold text-ink">Representatives. </span>{p.reps.join(', ') || 'None yet'}</p>
      <p><span className="font-bold text-ink">Watchers. </span>{p.watchers.length ? p.watchers.join(', ') : 'None named'}</p>
      <p><span className="font-bold text-ink">Candidates on the slate. </span><span className="tabular">{p.slate_count}</span></p>
    </div>
  );
}

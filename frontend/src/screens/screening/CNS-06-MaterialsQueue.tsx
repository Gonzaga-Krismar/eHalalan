// CNS-06 · Campaign materials queue · /console/candidacy/materials · P3
// Purpose: Ocular Committee approves or rejects campaign materials, oldest first. Waiting first; decided on a second tab.
// Permission: Candidacy·Approve. API: listMaterials, decideMaterial.
import { useState } from 'react';
import { PageHeader, Tile, Button } from '@/components/ui';
import { ScreenState, EmptyState, Tabs, useToast } from '@/components/patterns';
import { ReasonDialog } from '@/components/patterns/screening';
import { useApi } from '@/lib/useApi';
import { listMaterials, decideMaterial } from '@/mock/api';
import { cn, fmtDateTime } from '@/lib/format';
import type { ScreenProps } from '@/screenRegistry';

export default function MaterialsQueue(_: ScreenProps) {
  const toast = useToast();
  const q = useApi(() => listMaterials(), []);
  const [tab, setTab] = useState<'waiting' | 'decided'>('waiting');
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const approve = async (id: string) => {
    setBusy(id);
    const res = await decideMaterial({ material_id: id, decision: 'approve' });
    setBusy(null);
    toast(res.ok ? { tone: 'success', title: 'Material approved', body: 'The candidate was emailed.' } : { tone: 'error', title: "That didn't work", body: res.error.message });
  };

  return (
    <div data-screen="CNS-06">
      <PageHeader eyebrow="Candidacy" title="Campaign materials" sub="Check posters, flyers and videos before they appear on a candidate's profile. Oldest first." />
      <ScreenState q={q} empty={(d) => d.length === 0} emptyView={<Tile><EmptyState title="No materials to review." body="Submitted materials show up here." /></Tile>}>{(rows) => {
        const waiting = rows.filter((m) => m.status === 'pending');
        const decided = rows.filter((m) => m.status !== 'pending');
        const shown = tab === 'waiting' ? waiting : decided;
        return (
          <div className="max-w-3xl">
            <Tabs label="Materials" value={tab} onChange={setTab} tabs={[{ value: 'waiting', label: `Waiting (${waiting.length})` }, { value: 'decided', label: `Decided (${decided.length})` }]} />
            {shown.length === 0 ? (
              <Tile><EmptyState title={tab === 'waiting' ? 'Nothing is waiting' : 'Nothing decided yet'} body={tab === 'waiting' ? 'You have reviewed everything.' : 'Approved and rejected materials are listed here.'} /></Tile>
            ) : (
              <ul className="flex flex-col gap-3">
                {shown.map((m, i) => (
                  <li key={m.id} className="rounded-card bg-tile p-4 md:p-5">
                    <h2 className="text-[17px] leading-6 font-extrabold text-ink">{m.caption}</h2>
                    <p className="text-[14px] text-ink-2">{m.name} · {m.position}</p>
                    <p className="tabular text-[13px] text-ink-3">{m.kind === 'video' ? 'Video link' : 'Image'} · sent {fmtDateTime(m.submitted_at)} · {m.reference}</p>
                    <p className="mt-1 text-[13px] break-all text-ink-3">{m.url}</p>
                    {m.status === 'pending' ? (
                      <div className="mt-3 flex flex-col gap-2 md:flex-row">
                        <Button variant={i === 0 ? 'primary' : 'tonal'} loading={busy === m.id} loadingText="Saving…" onClick={() => approve(m.id)} aria-label={`Approve ${m.caption}`}>Approve</Button>
                        <Button variant="secondary" className="bg-field" onClick={() => setRejecting(m.id)} aria-label={`Reject ${m.caption}`}>Reject</Button>
                      </div>
                    ) : (
                      <p className={cn('mt-2 text-[14px] font-semibold', m.status === 'rejected' ? 'text-danger-fg' : 'text-green')}>{m.status === 'rejected' ? `Rejected${m.reason ? `: ${m.reason}` : ''}` : 'Approved'}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <ReasonDialog open={!!rejecting} onClose={() => setRejecting(null)} title="Reject this material?" confirmLabel="Reject material" label="Reason the candidate will see"
              body="The candidate will see this reason and can submit a new version."
              onSubmit={async (reason) => {
                const res = await decideMaterial({ material_id: rejecting!, decision: 'reject', reason });
                if (!res.ok) return res.error.message;
                toast({ tone: 'success', title: 'Material rejected', body: 'The candidate was emailed the reason.' }); return null;
              }} />
          </div>
        );
      }}</ScreenState>
    </div>
  );
}

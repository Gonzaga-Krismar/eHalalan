// REG-07 · Corrections · /console/registry/corrections · P2
// Purpose: review students' correction requests. After the list freeze, applying needs a second approval from an ELECOM head.
// Permission: Registry · Manage. API: listCorrections, decideCorrection.
import { useState } from 'react';
import { ChevronDown, Inbox } from 'lucide-react';
import { PageHeader, Tile, Button, TextArea, Checkbox, Pill, Callout } from '@/components/ui';
import type { PillTone } from '@/components/ui';
import { ScreenState, Dialog, EmptyState, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { fmtDateTime } from '@/lib/format';
import { listCorrections, decideCorrection } from '@/mock/api';
import type { Correction } from '@/data/types';
import type { ScreenProps } from '@/screenRegistry';

const STATUS: Record<Correction['status'], { tone: PillTone; label: string }> = {
  submitted: { tone: 'review', label: 'Submitted' },
  reviewed: { tone: 'review', label: 'Reviewed at desk' },
  second_approval: { tone: 'waiting', label: 'Waiting for second approval' },
  applied: { tone: 'ready', label: 'Applied' },
  rejected: { tone: 'closed', label: 'Rejected' },
};

export default function Corrections(_props: ScreenProps) {
  const q = useApi(() => listCorrections(), []);
  const toast = useToast();
  const [id, setId] = useState<string | null>(null);
  const [mode, setMode] = useState<'apply' | 'reject'>('apply');
  const [checked, setChecked] = useState(false);
  const [reason, setReason] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const start = (cid: string, m: 'apply' | 'reject') => { setId(cid); setMode(m); setChecked(false); setReason(''); setErrs({}); };
  const submit = async (decision: 'apply' | 'reject' | 'second_approve', cid = id!) => {
    setBusy(true);
    const r = await decideCorrection({ id: cid, decision, coc_checked: checked, reason });
    setBusy(false);
    if (!r.ok) { if (r.error.fields) setErrs(r.error.fields); else toast({ title: "Couldn't save", body: r.error.message, tone: 'error' }); return; }
    setId(null);
    toast({ title: { applied: 'Correction applied', rejected: 'Correction rejected', second_approval: 'Waiting for second approval' }[r.data.status], body: r.data.status === 'second_approval' ? 'The voter list is frozen, so an ELECOM head must approve too.' : 'The student gets a notice.' });
  };

  return (
    <div data-screen="REG-07">
      <PageHeader eyebrow="Voter Registry" title="Corrections" sub="Students reporting a mistake in their record. Check their COR, then apply or reject." />
      <ScreenState q={q} empty={(d) => d.rows.length === 0} emptyView={<Tile><EmptyState icon={<Inbox />} title="No corrections" body="When a student reports a mistake it shows up here." /></Tile>}>{(d) => {
        const waiting = d.rows.filter((c) => c.status !== 'applied' && c.status !== 'rejected');
        const done = d.rows.filter((c) => c.status === 'applied' || c.status === 'rejected');
        const actionable = (c: Correction) => c.status === 'submitted' || c.status === 'reviewed' || (c.status === 'second_approval' && d.can_second_approve);
        const firstId = waiting.find(actionable)?.id;
        const row = (c: (typeof d.rows)[number]) => {
          const s = STATUS[c.status];
          const main = c.id === firstId ? 'primary' as const : 'tonal' as const;
          return (
            <li key={c.id} className="flex flex-col gap-2 py-4 md:flex-row md:items-start md:gap-4">
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-ink">{c.type_label}{c.name ? `: ${c.name}` : ''}</h3>
                <p className="tabular text-[13px] text-ink-3">{c.masked_id} · {c.college_name} · {fmtDateTime(c.created_at)}</p>
                <p className="mt-1 max-w-[68ch] text-[15px] text-ink-2">{c.details}</p>
                {c.reason && <p className="mt-1 text-[13px] text-ink-3">Reason: {c.reason}</p>}
                <div className="mt-2"><Pill tone={s.tone}>{s.label}</Pill></div>
                {c.status === 'second_approval' && <p className="mt-1 text-[13px] text-ink-3">{c.started_by === 'p-ana' ? 'Started by Ana P.' : 'Started by a college representative.'} {d.can_second_approve ? '' : 'An ELECOM head must give the second approval.'}</p>}
              </div>
              {actionable(c) && (
                <div className="flex flex-col gap-2 md:flex-row">
                  {c.status === 'second_approval'
                    ? <Button variant={main} loading={busy} loadingText="Saving…" onClick={() => void submit('second_approve', c.id)}>Give second approval</Button>
                    : <><Button variant={main} onClick={() => start(c.id, 'apply')} aria-label={`Apply the correction for ${c.name ?? 'student'}`}>Apply</Button><Button variant="destructive" onClick={() => start(c.id, 'reject')} aria-label={`Reject the correction for ${c.name ?? 'student'}`}>Reject</Button></>}
                </div>
              )}
            </li>
          );
        };
        return (
          <div className="flex max-w-3xl flex-col gap-4">
            {d.frozen && <Callout tone="info" title="The voter list is frozen">Applying a correction now needs a second approval from an ELECOM head.</Callout>}
            <Tile aria-labelledby="cor-wait">
              <h2 id="cor-wait" className="text-[18px] font-extrabold tracking-[-0.02em] text-ink">Waiting ({waiting.length})</h2>
              {waiting.length === 0 ? <p className="mt-1 text-[15px] text-ink-3">Nothing is waiting.</p> : <ul className="divide-y divide-hairline">{waiting.map(row)}</ul>}
            </Tile>
            {done.length > 0 && (
              <Tile pad="sm" className="md:px-6">
                <details className="group px-1">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-extrabold text-ink [&::-webkit-details-marker]:hidden">Finished ({done.length})<ChevronDown className="size-4 text-green group-open:rotate-180" aria-hidden /></summary>
                  <ul className="divide-y divide-hairline">{done.map(row)}</ul>
                </details>
              </Tile>
            )}
          </div>
        );
      }}</ScreenState>
      <Dialog open={!!id} onClose={() => setId(null)} title={mode === 'apply' ? 'Apply this correction?' : 'Reject this correction'}
        footer={<><Button variant="secondary" className="bg-field" onClick={() => setId(null)}>Cancel</Button>{mode === 'apply'
          ? <Button loading={busy} loadingText="Saving…" onClick={() => void submit('apply')}>Apply correction</Button>
          : <Button variant="destructive" loading={busy} loadingText="Saving…" onClick={() => void submit('reject')}>Reject correction</Button>}</>}>
        {mode === 'apply' ? (
          <div className="flex flex-col gap-3">
            <p className="text-[14px] text-ink-3">The voter list changes for this student. The change is logged.</p>
            <Checkbox checked={checked} onChange={setChecked} label="I checked their COR" description="Certificate of registration shows the correct college, program and year." />
            {errs.coc_checked && <p role="alert" className="text-[13px] font-semibold text-danger-fg">{errs.coc_checked}</p>}
          </div>
        ) : <TextArea label="Reason the student will see" value={reason} onChange={(e) => setReason(e.target.value)} error={errs.reason} rows={3} />}
      </Dialog>
    </div>
  );
}

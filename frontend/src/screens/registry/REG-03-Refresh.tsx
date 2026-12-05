// REG-03 · Refresh "what changed" · /console/registry/refresh · P2
// Purpose: compare a new masterlist file with the current list. Students missing from the file are flagged, never deleted (BR-11).
// Permission: Registry · Manage. API: previewRefresh, commitRefresh.
import { useState, type ReactNode } from 'react';
import { ChevronDown, Lock } from 'lucide-react';
import { PageHeader, Tile, Button, Callout } from '@/components/ui';
import { ScreenState, ConfirmDialog, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { Link } from '@/lib/router';
import { fmtNumber, fmtDateTime } from '@/lib/format';
import { previewRefresh, commitRefresh } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

export default function Refresh(_props: ScreenProps) {
  const q = useApi(() => previewRefresh(), []);
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);

  return (
    <div data-screen="REG-03">
      <PageHeader eyebrow="Voter Registry · List updates" title="Refresh the voter list" sub="See what changed in the new file before anything is saved." />
      <ScreenState q={q}>{(d) => (
        <div className="flex max-w-3xl flex-col gap-4">
          {d.committed && <Callout tone="success" title="Refresh saved">{d.missing_count} students are no longer in the file. They are flagged “Not in latest list” and still on the voter list.</Callout>}
          <Tile aria-labelledby="sum-h">
            <h2 id="sum-h" className="text-[18px] font-extrabold tracking-[-0.02em] text-ink">What would change</h2>
            <dl className="mt-1 divide-y divide-hairline text-[15px]">
              {([['New students', `+${fmtNumber(d.new_count)}`, 'Added to the list'], ['Changed records', fmtNumber(d.changed_count), 'Program, year or status'], ['No longer in the file', fmtNumber(d.missing_count), 'Flagged, never deleted']] as const).map(([l, v, note]) => (
                <div key={l} className="flex items-center justify-between gap-3 py-2.5"><dt className="text-ink-2">{l}<span className="block text-[13px] text-ink-3">{note}</span></dt><dd className="tabular text-[20px] font-extrabold text-ink">{v}</dd></div>
              ))}
            </dl>
            <Button className="mt-4 w-full md:w-auto" disabled={d.frozen || d.committed} aria-describedby="save-why" onClick={() => setConfirm(true)}>Save these changes</Button>
            <p id="save-why" className="mt-2 flex items-start gap-1.5 text-[14px] text-ink-3">
              {d.frozen ? <><Lock className="mt-0.5 size-4 shrink-0" aria-hidden /><span>The voter list is frozen, so you can look but not save. To change one student, use <Link to="/console/registry/corrections" className="font-bold text-green underline underline-offset-4">Corrections</Link>.</span></>
                : d.committed ? <span>Saved{d.committed_at ? ` ${fmtDateTime(d.committed_at)}` : ''}.</span> : <span>Nothing changes until you save. Nobody is deleted.</span>}
            </p>
          </Tile>
          <Tile pad="sm" className="divide-y divide-hairline md:px-6">
            <Fold title={`No longer in the file (${d.missing.length})`} open>
              <p className="mb-1 text-[14px] text-ink-3">They stay on the voter list with a flag. A person decides what to do next.</p>
              <ul className="divide-y divide-hairline">
                {d.missing.map((m) => (
                  <li key={m.student_id} className="py-2.5"><p className="font-semibold text-ink">{m.name}</p><p className="tabular text-[13px] text-ink-3">{m.masked_id} · {m.college_name} · {m.flagged ? 'Not in latest list' : 'Will be flagged'}</p></li>
                ))}
              </ul>
            </Fold>
            <Fold title="Examples of new students"><Rows rows={d.new_samples} /></Fold>
            <Fold title="Examples of changed records"><Rows rows={d.changed_samples} /></Fold>
          </Tile>
          <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title="Save these changes?" body={`${d.new_count} students are added, ${d.changed_count} updated and ${d.missing_count} flagged. Nobody is deleted.`} confirmLabel="Save changes" confirmingLabel="Saving…"
            onConfirm={async () => { const r = await commitRefresh(); if (!r.ok) return r.error.message; toast({ title: 'Voter list refreshed', body: `${r.data.flagged} students flagged, none deleted.` }); return true; }} />
        </div>
      )}</ScreenState>
    </div>
  );
}

function Fold({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="group px-1" open={open}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-extrabold text-ink [&::-webkit-details-marker]:hidden">{title}<ChevronDown className="size-4 shrink-0 text-green group-open:rotate-180" aria-hidden /></summary>
      <div className="pb-2">{children}</div>
    </details>
  );
}

function Rows({ rows }: { rows: Array<{ student_id: string; name: string; detail: string }> }) {
  return (
    <ul className="divide-y divide-hairline">
      {rows.map((r) => <li key={r.student_id} className="py-2.5"><p className="font-semibold text-ink">{r.name} <span className="tabular font-normal text-ink-3">{r.student_id}</span></p><p className="text-[13px] text-ink-3">{r.detail}</p></li>)}
    </ul>
  );
}

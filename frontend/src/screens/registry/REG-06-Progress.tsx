// REG-06 · Progress and reminders · /console/registry/progress · P2
// Purpose: see registration by college, find colleges that are behind, send reminders.
// Permission: Registry · View (reminders need Manage). API: getProgress, sendReminders.
// One reminder button per college (the dialog asks who), or two clear buttons when there is only one college.
import { useState } from 'react';
import { Download, Send, TriangleAlert } from 'lucide-react';
import { PageHeader, Tile, Button, Callout, RadioGroup } from '@/components/ui';
import { ScreenState, ConfirmDialog, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { fmtNumber, pct, cn } from '@/lib/format';
import { getProgress, sendReminders, useSession } from '@/mock/api';
import { hasPerm } from '@/mock/rules';
import type { ScreenProps } from '@/screenRegistry';

type Group = 'waiting' | 'not_started';
type College = Extract<Awaited<ReturnType<typeof getProgress>>, { ok: true }>['data']['rows'][number];

const PARTS = [['bg-green', 'approved', 'Approved'], ['bg-green-mid', 'waiting', 'Waiting for the desk'], ['bg-[#DCDCE0]', 'not_started', 'Not started'], ['bg-danger', 'needs_attention', 'Need attention']] as const;

function Bar({ r, className }: { r: College; className?: string }) {
  return (
    <div role="img" aria-label={`${r.college_name}: ${r.approved} approved, ${r.waiting} waiting, ${r.not_started} not started, ${r.needs_attention} need attention`} className={cn('flex h-3 overflow-hidden rounded-full bg-field', className)}>
      {PARTS.map(([c, k]) => <span key={k} className={c} style={{ width: `${(r[k] / r.total) * 100}%` }} />)}
    </div>
  );
}

export default function Progress(_props: ScreenProps) {
  const q = useApi(() => getProgress(), []);
  const toast = useToast();
  const { perms } = useSession();
  const canRemind = hasPerm(perms, 'registry', 'manage');
  const [target, setTarget] = useState<{ row: College; group: Group; choose: boolean } | null>(null);
  const n = target ? target.row[target.group] : 0;

  return (
    <div data-screen="REG-06">
      <PageHeader eyebrow="Voter Registry" title="Progress and reminders" sub="How many students have registered to vote online."
        actions={<Button variant="text" icon={<Download className="size-[18px]" aria-hidden />} onClick={() => toast({ title: 'Progress summary saved', body: 'Emails are not included.', tone: 'info' })}>Export summary</Button>} />
      <ScreenState q={q}>{(d) => {
        const one = d.rows.length === 1 ? d.rows[0] : null;
        const t = d.totals;
        return (
          <div className={cn('flex flex-col gap-4', one ? 'max-w-3xl' : 'lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start lg:gap-5')}>
            {d.closed && <Callout tone="info" title="Registration is closed" className="lg:col-span-2">Reminders are off. Students can vote on-site on election day.</Callout>}
            <Tile aria-labelledby="tot-h">
              <h2 id="tot-h" className="text-[14px] font-semibold text-ink-3">{d.scope_college ?? 'All colleges'}</h2>
              <p className="tabular text-ink-2"><span className="text-[32px] font-extrabold tracking-[-0.03em] text-ink">{pct(t.approved, t.total, 0)}</span> approved</p>
              <p className="tabular mb-3 text-[14px] text-ink-3">{fmtNumber(t.approved)} of {fmtNumber(t.total)} voters</p>
              {one && <Bar r={one} className="mb-1" />}
              <dl className="divide-y divide-hairline text-[14px]">
                {PARTS.map(([c, k, l]) => (
                  <div key={k} className="flex items-center justify-between gap-3 py-2"><dt className="flex items-center gap-2 text-ink-2"><span aria-hidden className={cn('size-2.5 rounded-full', c)} />{l}</dt><dd className="tabular font-bold text-ink">{fmtNumber(t[k])}</dd></div>
                ))}
              </dl>
              {one && canRemind && (
                <div className="mt-3 flex flex-col gap-2 md:flex-row">
                  <Button icon={<Send className="size-4" aria-hidden />} disabled={d.closed || one.waiting === 0} onClick={() => setTarget({ row: one, group: 'waiting', choose: false })}>Remind {fmtNumber(one.waiting)} waiting</Button>
                  <Button variant="secondary" className="bg-field" disabled={d.closed || one.not_started === 0} onClick={() => setTarget({ row: one, group: 'not_started', choose: false })}>Remind {fmtNumber(one.not_started)} not started</Button>
                </div>
              )}
            </Tile>

            {!one && (
              <Tile aria-labelledby="col-h">
                <h2 id="col-h" className="text-[18px] font-extrabold tracking-[-0.02em] text-ink">By college</h2>
                <p className="text-[13px] text-ink-3">Colleges that are behind are listed first.</p>
                <ul className="mt-2 divide-y divide-hairline">
                  {[...d.rows].sort((a, b) => Number(d.behind.includes(b.college_id)) - Number(d.behind.includes(a.college_id))).map((r) => (
                    <li key={r.college_id} className="flex items-center gap-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-x-3 text-[15px] font-bold text-ink">{r.college_name}
                          {d.behind.includes(r.college_id) && <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-wait-fg"><TriangleAlert className="size-4" aria-hidden />Behind</span>}</p>
                        <p className="tabular text-[13px] text-ink-3">{pct(r.approved, r.total, 0)} approved · {fmtNumber(r.waiting)} waiting · {fmtNumber(r.not_started)} not started</p>
                        <Bar r={r} className="mt-1.5" />
                      </div>
                      {canRemind && <Button variant="text" className="shrink-0" disabled={d.closed || (r.waiting === 0 && r.not_started === 0)} onClick={() => setTarget({ row: r, group: r.waiting ? 'waiting' : 'not_started', choose: true })}>Remind<span className="sr-only"> students of {r.college_name}</span></Button>}
                    </li>
                  ))}
                </ul>
              </Tile>
            )}
          </div>
        );
      }}</ScreenState>
      <ConfirmDialog open={!!target} onClose={() => setTarget(null)} title={target ? `Remind ${fmtNumber(n)} students?` : ''}
        body={target ? `${target.row.college_name} students get an email. We send at most one reminder a day.` : ''} confirmLabel="Send reminders" confirmingLabel="Sending…"
        onConfirm={async () => {
          if (!target) return true;
          const r = await sendReminders({ group: target.group, college_id: target.row.college_id });
          if (!r.ok) return r.error.message;
          toast({ title: `${fmtNumber(r.data.sent)} reminders sent`, body: 'See the emails in the Demo inbox.' });
          return true;
        }}>
        {target?.choose && (
          <div className="mt-3">
            <RadioGroup<Group> name="remind-group" label="Who should get it?" value={target.group} onChange={(g) => setTarget({ ...target, group: g })}
              options={[{ value: 'waiting', label: `Waiting for the desk (${fmtNumber(target.row.waiting)})` }, { value: 'not_started', label: `Not started (${fmtNumber(target.row.not_started)})` }]} />
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}

// REC-02 · Case detail · /console/records/cases/:id · P2
// Purpose: walk one case through due process: Received, Notice sent, Explanation received, Hearing, Decision, Closed.
// Permission: Records · manage (decision: approve). API: getCase, advanceCase, decideCase.
import { useState } from 'react';
import { Lock, TriangleAlert } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button, Callout, TextArea, TextField, SelectField, SkeletonTile, CASE_STEP_LABEL } from '@/components/ui';
import { ScreenState, Timeline, Dialog, EmptyState, useToast, type TimelineStep } from '@/components/patterns';
import { RecordsTabs } from '@/components/patterns/records/AreaTabs';
import { Facts, Disclosure } from '@/components/patterns/records/bits';
import { useApi } from '@/lib/useApi';
import { Link } from '@/lib/router';
import { cn, fmtDateTime } from '@/lib/format';
import { getCase, advanceCase, decideCase, useSession } from '@/mock/api';
import type { CaseDetail } from '@/mock/api';
import type { CaseStep } from '@/data/types';
import type { ScreenProps } from '@/screenRegistry';

const ORDER: CaseStep[] = ['received', 'notice_sent', 'explanation_received', 'hearing', 'decision', 'closed'];
const ACTION: Partial<Record<CaseStep, { label: string; sub: string }>> = {
  notice_sent: { label: 'Send notice', sub: 'Tell the person named what was filed and when to answer.' },
  explanation_received: { label: 'Record explanation', sub: 'Note that their explanation arrived.' },
  hearing: { label: 'Record hearing', sub: 'Note when and how the hearing took place.' },
  closed: { label: 'Close case', sub: 'The decision has been shared. Close the case.' },
};
const TYPE_WORD = { complaint: 'Complaint', recount: 'Recount request', incident: 'Incident' } as const;

export default function CaseDetailScreen({ params }: ScreenProps) {
  const q = useApi(() => getCase(params.id), [params.id]);
  return (
    <div data-screen="REC-02">
      <RecordsTabs active="cases" />
      {q.status === 'error' && !q.data && q.error.status === 404 ? (
        <>
          <PageHeader eyebrow="Records" title="Case not found" />
          <Tile><EmptyState title="We could not find this case" body="The link may be old." action={<Button variant="tonal" to="/console/records/cases">Back to all cases</Button>} /></Tile>
        </>
      ) : (
        <ScreenState q={q} loading={<><PageHeader eyebrow="Records" title="Case" /><SkeletonTile lines={4} /></>}>{(c) => <Body c={c} reload={q.reload} />}</ScreenState>
      )}
    </div>
  );
}

function Body({ c, reload }: { c: CaseDetail; reload: () => void }) {
  const toast = useToast();
  const s = useSession();
  const canManage = !!s.perms.grants.records?.includes('manage');
  const mayDecide = !!s.perms.grants.records?.includes('approve');
  const mayTally = !!s.perms.grants.tally?.includes('manage');
  const [dlg, setDlg] = useState<null | 'advance' | 'due' | 'decide'>(null);
  const [text, setText] = useState('');
  const [due, setDue] = useState('');
  const [offense, setOffense] = useState<'none' | 'minor'>('none');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const idx = ORDER.indexOf(c.step);
  const next = c.next_step;
  const decisionOpen = next === 'decision' || (c.type !== 'complaint' && idx < 4);
  const act = next && next !== 'decision' ? ACTION[next] : undefined;
  const timed = !!c.step_due && c.step !== 'decision' && c.step !== 'closed';

  const steps: TimelineStep[] = ORDER.map((st, i) => ({
    title: CASE_STEP_LABEL[st],
    date: c.step_dates[st] ? fmtDateTime(c.step_dates[st]!) : undefined,
    state: i < idx ? 'done' : i === idx ? (c.overdue ? 'warn' : st === 'closed' ? 'done' : 'current') : 'todo',
  }));

  const open = (d: 'advance' | 'due' | 'decide') => { setDlg(d); setText(''); setErr(null); setDue(c.step_due?.slice(0, 10) ?? ''); setOffense('none'); };
  const submit = async () => {
    setBusy(true); setErr(null);
    let r;
    if (dlg === 'advance') r = await advanceCase({ id: c.id, to: next!, note: text });
    else if (dlg === 'due') r = await advanceCase({ id: c.id, due: `${due}T17:00:00+08:00`, reason: text });
    else r = await decideCase({ id: c.id, decision: text, offense: c.respondent_id ? offense : undefined });
    setBusy(false);
    if (!r.ok) { setErr(r.error.fields?.decision ?? r.error.fields?.reason ?? r.error.message); return; }
    setDlg(null);
    toast({ title: dlg === 'due' ? 'Deadline changed' : dlg === 'decide' ? 'Decision recorded' : `${CASE_STEP_LABEL[next!]} recorded`, body: 'It is in the audit log.', tone: 'success' });
    reload();
  };
  const dialogLabel = dlg === 'due' ? 'Change deadline' : dlg === 'decide' ? 'Record decision' : act?.label ?? 'Save';

  return (
    <>
      <PageHeader eyebrow={`${TYPE_WORD[c.type]} · ${c.election_name}`} title={c.reference} sub={c.position_name ?? undefined} />
      <div className="grid items-start gap-3 md:gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid gap-3 md:gap-4">
          <Tile aria-labelledby="case-now">
            <p className="text-[13px] font-semibold text-ink-3">Step {idx + 1} of {ORDER.length}</p>
            <h2 id="case-now" className="text-[22px] leading-7 font-extrabold tracking-[-0.03em] text-ink">{CASE_STEP_LABEL[c.step]}</h2>
            {timed && (
              <div className="flex flex-wrap items-center gap-x-4">
                <p className={cn('tabular flex items-center gap-2 text-[15px]', c.overdue ? 'font-bold text-danger-fg' : 'text-ink-2')}>
                  {c.overdue && <TriangleAlert className="size-4" aria-hidden />}{c.overdue ? `Overdue: was due ${fmtDateTime(c.step_due!)}` : `Due ${fmtDateTime(c.step_due!)}`}
                </p>
                {canManage && <Button variant="text" onClick={() => open('due')}>Change deadline</Button>}
              </div>
            )}
            {c.outcome && <p className="mt-2 text-[15px] text-ink-2"><b className="text-ink">Decision: </b>{c.outcome}</p>}
            <div className="mt-3 border-t border-hairline pt-4">
              {c.step === 'closed' ? <p className="text-[15px] text-ink-3">This case is closed. There is nothing more to do.</p> : (
                <>
                  <p className="mb-3 text-[15px] text-ink-2"><b className="text-ink">Next: </b>{act ? act.sub : mayDecide ? 'Write the decision and its reason.' : 'The ELECOM head records the decision.'}</p>
                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                    {act && canManage && <Button size="lg" onClick={() => open('advance')}>{act.label}</Button>}
                    {decisionOpen && mayDecide && <Button size="lg" variant={act ? 'tonal' : 'primary'} onClick={() => open('decide')}>Record decision</Button>}
                  </div>
                </>
              )}
              {c.recount_link && (mayTally
                ? <p className="mt-1"><Link to={`/console/tally/recount/${c.id}`} className="inline-flex min-h-11 items-center text-[15px] font-bold text-green underline underline-offset-4">Open the recount in Tally</Link></p>
                : <p className="mt-3 text-[14px] text-ink-3">The canvassing board runs the recount in Tally.</p>)}
            </div>
          </Tile>

          {c.offenses !== null && c.threshold_reached && (
            <Callout tone="warning" icon={<TriangleAlert />} title="Disqualification threshold reached — ELECOM decision needed">
              The candidate's status does not change by itself.
            </Callout>
          )}

          <Tile>
            <TileHeader title="What was filed" className="mb-2" />
            <p className="text-[15px] leading-6 text-ink-2">{c.description}</p>
            <Facts className="mt-3 border-t border-hairline" items={[
              ['Filed by', c.filed_by_name],
              c.respondent_name ? ['Filed against', c.respondent_name] : null,
              ['Filed on', fmtDateTime(c.created_at)],
              c.offenses !== null ? [`Minor offenses against ${c.respondent_name}`, `${c.offenses} of 3`] : null,
            ]} />
            {c.log.length > 0 && (
              <Disclosure className="mt-1 border-t border-hairline pt-1" summary={`Notes (${c.log.length})`} defaultOpen>
                <ul className="divide-y divide-hairline text-[14px] text-ink-2">{c.log.map((l, i) => <li key={i} className="py-2"><span className="tabular block text-ink-3">{fmtDateTime(l.at)}</span>{l.text}</li>)}</ul>
              </Disclosure>
            )}
          </Tile>
        </div>
        <Tile>
          <TileHeader title="Due-process steps" sub="Always in this order" />
          <Timeline steps={steps} />
        </Tile>
      </div>

      <Dialog open={!!dlg} onClose={() => setDlg(null)} title={dlg === 'due' ? 'Change the deadline' : dlg === 'decide' ? `Decide ${c.reference}` : act?.label}
        footer={<><Button variant="secondary" className="bg-field" onClick={() => setDlg(null)}>Cancel</Button><Button onClick={submit} loading={busy} loadingText="Saving…">{dialogLabel}</Button></>}>
        <div className="flex flex-col gap-3">
          {dlg === 'decide' && <Callout tone="warning" icon={<Lock />}>A decision cannot be edited after you record it. The people in this case can read it.</Callout>}
          {dlg === 'due' && <TextField label="New deadline" type="date" value={due} onChange={(e) => setDue(e.target.value)} />}
          <TextArea label={dlg === 'due' ? 'Reason for the change' : dlg === 'decide' ? 'Decision and reason' : 'Note'} optional={dlg === 'advance'} value={text} onChange={(e) => setText(e.target.value)} error={err} />
          {dlg === 'decide' && c.respondent_id && (
            <SelectField label={`Offense for ${c.respondent_name}`} value={offense} onChange={(e) => setOffense(e.target.value as 'none' | 'minor')}
              helper={offense === 'minor' ? `This makes ${(c.offenses ?? 0) + 1} of 3 minor offenses.` : undefined}>
              <option value="none">No offense recorded</option><option value="minor">Record a minor offense</option></SelectField>
          )}
        </div>
      </Dialog>
    </>
  );
}

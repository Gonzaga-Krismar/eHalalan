// REC-04 · Breach checklist · /console/records/incidents/:id · P3
// Purpose: handle a data incident inside the 72-hour window: contain, assess, notify DPO, NPC notice, notify students, close.
// Permission: Records · manage. API: getBreach, updateBreachStep.
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button, Callout, SkeletonTile } from '@/components/ui';
import { ScreenState, Timeline, ConfirmDialog, EmptyState, useToast, type TimelineStep } from '@/components/patterns';
import { RecordsTabs } from '@/components/patterns/records/AreaTabs';
import { Disclosure } from '@/components/patterns/records/bits';
import { useApi } from '@/lib/useApi';
import { getBreach, updateBreachStep, useNow } from '@/mock/api';
import { fmtDateTime } from '@/lib/format';
import type { BreachView } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

type Key = BreachView['steps'][number]['key'];
const STEPS: Record<Key, { title: string; sub: string; template?: { name: string; text: string } }> = {
  contain: { title: 'Contain it', sub: 'Stop the exposure: sign out, lock the account, remove access.' },
  assess: { title: 'Assess what was exposed', sub: 'Find out who could see what, and for how long.' },
  notify_dpo: { title: 'Tell the Data Protection Officer', sub: 'The officer decides whether it must be reported.' },
  npc_notice: {
    title: 'Send the notice to the National Privacy Commission', sub: 'Within 72 hours if personal data was exposed.',
    template: { name: 'Notice to the National Privacy Commission', text: 'To the National Privacy Commission: On the date below, a possible personal data incident happened in the CMU eHalalan election system. We contained it, assessed what was exposed, and informed our Data Protection Officer. We will send the full report within the time allowed.' },
  },
  notify_students: {
    title: 'Tell the students affected', sub: 'In plain words: what happened, what it means, what to do.',
    template: { name: 'Message to affected students', text: 'Hello. A staff laptop at your college desk stayed signed in for a short time. We have checked, and no ballot or vote was seen. We closed the access and are sorry for the worry. You do not need to do anything.' },
  },
  close: { title: 'Close the incident', sub: 'Write down what changed so it does not happen again.' },
};

function span(ms: number) {
  const h = Math.floor(Math.abs(ms) / 3600_000);
  if (h >= 48) return `${Math.floor(h / 24)} days`;
  return `${h} h ${String(Math.floor((Math.abs(ms) % 3600_000) / 60_000)).padStart(2, '0')} min`;
}

function Deadline({ b }: { b: BreachView }) {
  const now = useNow(1000);
  const left = Date.parse(b.deadline) - now.getTime();
  const sent = !!b.steps.find((s) => s.key === 'npc_notice')?.done;
  const dates = `Opened ${fmtDateTime(b.opened_at)}. The 72 hours end ${fmtDateTime(b.deadline)}.`;
  if (b.closed) return <Callout tone="success" title="Incident closed">{dates}</Callout>;
  if (sent) return <Callout tone="success" title="The Privacy Commission has been told">{dates}</Callout>;
  const tone = left < 6 * 3600_000 ? 'error' : left < 24 * 3600_000 ? 'warning' : 'info';
  return <Callout tone={tone} title={<span className="tabular text-[18px]">{left < 0 ? `72-hour deadline passed ${span(left)} ago` : `${span(left)} left to notify`}</span>}>{dates}</Callout>;
}

function Template({ t }: { t: { name: string; text: string } }) {
  const toast = useToast();
  return (
    <div>
      <p className="text-[14px] font-bold text-ink">Ready-made text: {t.name}</p>
      <p className="mt-1.5 max-w-[70ch] rounded-input bg-field p-3.5 text-[14px] leading-[21px] text-ink-2">{t.text}</p>
      <Button variant="text" icon={<Copy className="size-4" />} onClick={() => { void navigator.clipboard?.writeText(t.text); toast({ title: 'Text copied', body: 'Edit it before you send it.', tone: 'success' }); }}>Copy text</Button>
    </div>
  );
}

export default function Breach({ params }: ScreenProps) {
  const q = useApi(() => getBreach(params.id), [params.id]);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [undo, setUndo] = useState<Key | null>(null);
  const set = async (b: BreachView, key: Key, done: boolean): Promise<true | string> => {
    setBusy(true);
    const r = await updateBreachStep({ id: b.id, key, done });
    setBusy(false);
    if (!r.ok) { toast({ title: "Can't change this step", body: r.error.message, tone: 'error' }); return r.error.message; }
    toast({ title: done ? 'Step done' : 'Step reopened', body: 'It is in the audit log.', tone: 'success' }); q.reload();
    return true;
  };

  return (
    <div data-screen="REC-04">
      <RecordsTabs active="cases" />
      {q.status === 'error' && !q.data && q.error.status === 404 ? (
        <>
          <PageHeader eyebrow="Records" title="Incident not found" />
          <Tile><EmptyState title="We could not find this incident" body="The link may be old." action={<Button variant="tonal" to="/console/records/cases">Back to Cases</Button>} /></Tile>
        </>
      ) : (
        <ScreenState q={q} loading={<><PageHeader eyebrow="Records · Data incident" title="Breach checklist" /><SkeletonTile lines={4} /></>}>
          {(b) => {
            const i = b.steps.findIndex((s) => !s.done);
            const cur = i >= 0 ? b.steps[i] : null;
            const info = cur ? STEPS[cur.key] : null;
            const doneCount = b.steps.filter((s) => s.done).length;
            const last = doneCount ? b.steps[doneCount - 1] : null;
            const steps: TimelineStep[] = b.steps.map((s, n) => ({
              title: STEPS[s.key].title,
              sub: s.done ? `Done${s.at ? ` ${fmtDateTime(s.at)}` : ''}${s.by ? ` by ${s.by}` : ''}` : undefined,
              state: s.done ? 'done' : n === i ? 'current' : 'todo',
            }));
            const later = b.steps.filter((s, n) => n > i && !s.done && STEPS[s.key].template);
            return (
              <>
                <PageHeader eyebrow="Records · Data incident" title="Breach checklist" sub={b.summary} />
                <div className="grid items-start gap-3 md:gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                  <div className="grid gap-3 md:gap-4">
                    <Deadline b={b} />
                    <Tile aria-labelledby="now-step">
                      {cur && info ? (
                        <>
                          <p className="text-[13px] font-semibold text-ink-3">Do this now · step {i + 1} of {b.steps.length}</p>
                          <h2 id="now-step" className="mt-0.5 text-[22px] leading-7 font-extrabold tracking-[-0.03em] text-ink">{info.title}</h2>
                          <p className="mt-1 text-[15px] text-ink-2">{info.sub}</p>
                          {info.template && <div className="mt-4"><Template t={info.template} /></div>}
                          <Button size="lg" className="mt-4 w-full sm:w-auto" icon={<Check className="size-[18px]" />} loading={busy} loadingText="Saving…" onClick={() => set(b, cur.key, true)}>Mark step {i + 1} done</Button>
                        </>
                      ) : (
                        <><h2 id="now-step" className="text-[22px] font-extrabold tracking-[-0.03em] text-ink">All {b.steps.length} steps are done</h2><p className="mt-1 text-[15px] text-ink-2">There is nothing more to do.</p></>
                      )}
                    </Tile>
                    {later.length > 0 && (
                      <Tile pad="sm" className="px-5 md:px-6">
                        <Disclosure summary="Texts for later steps">
                          <div className="grid gap-4 py-1">{later.map((s) => <Template key={s.key} t={STEPS[s.key].template!} />)}</div>
                        </Disclosure>
                      </Tile>
                    )}
                  </div>
                  <Tile>
                    <TileHeader title="All steps" sub={`${doneCount} of ${b.steps.length} done`} />
                    <Timeline steps={steps} />
                    {last && <Button className="mt-3" variant="text" onClick={() => setUndo(last.key)}>Undo step {doneCount}</Button>}
                  </Tile>
                </div>
                <ConfirmDialog open={!!undo} onClose={() => setUndo(null)} title={undo ? `Reopen "${STEPS[undo].title}"?` : ''} body="The step goes back to not done. The change is logged."
                  confirmLabel="Reopen the step" cancelLabel="Keep it done" onConfirm={() => set(b, undo!, false)} />
              </>
            );
          }}
        </ScreenState>
      )}
    </div>
  );
}

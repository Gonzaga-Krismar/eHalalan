// TAL-04 · Publish · /console/tally/publish/:electionId · P1
// Purpose: publish certified results now or on a schedule (default 9:00 PM), with a re-confirm step.
// Permission: Tally approve + sensitive "publish". API: getTallyOverview, publish, cancelSchedule.
import { useEffect, useState } from 'react';
import { Lock, Megaphone, Timer } from 'lucide-react';
import { PageHeader, Tile, TileHeader, HeroTile, Button, Callout, Segmented, SelectField } from '@/components/ui';
import { ScreenState, ConfirmDialog, useToast } from '@/components/patterns';
import { StepLine } from '@/components/patterns/tally/TallyBits';
import { TallyTabs } from '@/components/patterns/records/AreaTabs';
import { SignOff, Facts, orList } from '@/components/patterns/records/bits';
import { useApi } from '@/lib/useApi';
import { getTallyOverview, publish, cancelSchedule, useNow } from '@/mock/api';
import { fmtTime, fmtDateTime, fmtCountdown } from '@/lib/format';
import type { ScreenProps } from '@/screenRegistry';

function WhatHappens() {
  return (
    <ul className="list-disc space-y-1 pl-5 text-[15px] text-ink-2">
      <li>Anyone can see the results on the public site.</li>
      <li>A News post announces them.</li>
      <li>A 24-hour protest window opens.</li>
    </ul>
  );
}

export default function Publish({ params }: ScreenProps) {
  const id = params.electionId;
  const q = useApi(() => getTallyOverview(id), [id]);
  const toast = useToast();
  const now = useNow(1000);
  const [mode, setMode] = useState<'now' | 'schedule'>('schedule');
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState(false);
  const [cancel, setCancel] = useState(false);
  const sv = q.data?.version;
  const due = sv?.status === 'scheduled' && !!sv.publish_at && Date.parse(sv.publish_at) <= now.getTime();
  useEffect(() => { if (due) q.reload(); }, [due, q.reload]);

  return (
    <div data-screen="TAL-04">
      <TallyTabs active="publish" electionId={id} />
      <ScreenState q={q}>{(o) => {
        const v = o.version;
        const status = v?.status;
        const base = o.default_publish_at ?? new Date().toISOString();
        const at = new Date(Date.parse(base) + offset * 60_000).toISOString();
        const isPublished = status === 'published', isScheduled = status === 'scheduled', ready = status === 'certified';
        const done = o.approvals.length;
        const certifiers = o.approvals.map((a) => a.name).join(' and ');
        const slots = Array.from({ length: Math.max(o.required, done) }, (_, i) => {
          const a = o.approvals[i];
          if (a) return { done: true, title: `${a.name}${a.title ? ` · ${a.title}` : ''}`, note: `Certified at ${fmtTime(a.at)}` };
          return {
            done: false, title: `Approver ${i + 1}: waiting`,
            note: !o.counting ? 'Certification opens after voting closes' : status === 'checks_failed' ? 'Blocked until the checks pass' : i === done ? `Can certify next: ${orList(o.eligible_next.map((p) => p.name)) || 'nobody yet'}` : 'A different person must give this approval',
          };
        });
        const go = async () => {
          const r = await publish({ election_id: id, at: mode === 'schedule' ? at : undefined });
          if (!r.ok) return r.error.message;
          toast(r.data.status === 'scheduled' ? { title: `Scheduled for ${fmtTime(r.data.at)}`, body: 'You can cancel until then.', tone: 'success' } : { title: 'Results are public', body: 'A News post is up and the 24-hour protest window is open.', tone: 'success' });
          return true;
        };
        const notReady = !ready && !isScheduled && !isPublished;
        return (
          <>
            <PageHeader eyebrow={`Tally · ${o.election.name}`} title="Publish results" />
            <StepLine current={notReady ? (status === 'checks_failed' ? 'checked' : o.counting ? 'certify' : 'closed') : 'publish'} done={isPublished} />

            {notReady && (
              <Tile className="max-w-2xl">
                <h2 className="text-[22px] leading-7 font-extrabold tracking-[-0.03em] text-ink">Not ready to publish · certified by {done} of {o.required}</h2>
                <p className="mt-1 text-[15px] text-ink-2">{o.counting ? `Results can be published after ${o.required} different people certify them.` : 'Counts are sealed until voting closes.'}</p>
                <SignOff label="Approvals" slots={slots} className="my-3 border-y border-hairline" />
                <Button variant="tonal" to={o.counting ? `/console/tally/certify/${id}` : '/console/tally/turnout'}>{o.counting ? 'Go to certification' : 'Watch turnout'}</Button>
              </Tile>
            )}

            {ready && v && (
              <div className="grid items-start gap-3 md:gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                <Tile>
                  <TileHeader title={`Certified by ${done} of ${o.required}`} sub="Final, and still private" className="mb-1" />
                  <SignOff label="Approvals" slots={slots} />
                </Tile>
                <Tile>
                  <TileHeader title="Make the results public" />
                  <WhatHappens />
                  <Callout tone="warning" className="mt-3" title="This cannot be taken back">A mistake can only be fixed by publishing a correction. The earlier version stays on record.</Callout>
                  {o.can_publish ? (
                    <div className="mt-5 border-t border-hairline pt-4">
                      <p className="mb-2 text-[14px] font-bold text-ink">When?</p>
                      <Segmented label="Publish timing" className="w-full sm:w-auto" value={mode} onChange={setMode} options={[{ value: 'schedule', label: 'At a set time' }, { value: 'now', label: 'Right now' }]} />
                      {mode === 'schedule' && (
                        <SelectField wrapClassName="mt-4 max-w-xs" label="Publish at" value={offset} onChange={(e) => setOffset(Number(e.target.value))}>
                          <option value={0}>{fmtTime(base)} (results night)</option>
                          <option value={30}>{fmtTime(new Date(Date.parse(base) + 30 * 60_000))}</option>
                          <option value={60}>{fmtTime(new Date(Date.parse(base) + 60 * 60_000))}</option>
                        </SelectField>
                      )}
                      <Button className="mt-5 w-full sm:w-auto" size="lg" icon={<Lock className="size-[18px]" />} onClick={() => setOpen(true)}>{mode === 'now' ? 'Publish now' : `Schedule for ${fmtTime(at)}`}</Button>
                      <p className="mt-2 text-[13px] text-ink-3">We email you a code to confirm.</p>
                    </div>
                  ) : (
                    <p className="mt-4 border-t border-hairline pt-3 text-[15px] text-ink-2">Your role cannot publish. {orList(o.publishers.map((p) => p.name))} can.</p>
                  )}
                </Tile>
              </div>
            )}

            {(isScheduled || isPublished) && v && (
              <div className="grid items-start gap-3 md:gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                {isScheduled ? (
                  <HeroTile bgIcon={<Timer />}>
                    <h2 className="text-[18px] font-bold">Not public yet. Scheduled for {fmtDateTime(v.publish_at!)}</h2>
                    <p className="tabular mt-2 text-[44px] leading-[48px] font-extrabold tracking-[-0.03em]" aria-live="off">{fmtCountdown(Date.parse(v.publish_at!) - now.getTime())}</p>
                    <p className="mt-2 text-[15px] text-white/90">{o.scheduled_by ? `Scheduled by ${o.scheduled_by}. ` : ''}{o.can_publish ? 'You can cancel until then.' : `${orList(o.publishers.map((p) => p.name))} can cancel until then.`}</p>
                    {o.can_publish && <Button className="mt-5" variant="onHeroGhost" onClick={() => setCancel(true)}>Cancel schedule</Button>}
                  </HeroTile>
                ) : (
                  <HeroTile bgIcon={<Megaphone />}>
                    <h2 className="text-[30px] leading-9 font-extrabold tracking-[-0.03em]">Published {fmtTime(v.published_at!)}</h2>
                    <p className="mt-2 max-w-lg text-[15px] text-white/90">The results are public and a News post is up. A protest can be filed until {o.protest_closes ? fmtDateTime(o.protest_closes) : '24 hours after publishing'}.</p>
                    <Button className="mt-5" variant="onHero" to="/results">Open public results</Button>
                  </HeroTile>
                )}
                <Tile>
                  {isScheduled ? (
                    <><TileHeader title={`What happens at ${fmtTime(v.publish_at!)}`} /><WhatHappens /></>
                  ) : (
                    <><TileHeader title="Record" className="mb-1" /><Facts items={[['Protest window closes', o.protest_closes ? fmtDateTime(o.protest_closes) : '24 hours after publishing'], ['Version', String(v.version)]]} /></>
                  )}
                  <h3 className="mt-4 text-[13px] font-semibold text-ink-3">Certified by</h3>
                  <SignOff label="Approvals" slots={slots} />
                  {isPublished && <Button variant="text" to={`/console/tally/versions/${id}`}>See result versions</Button>}
                </Tile>
              </div>
            )}

            <ConfirmDialog open={open} onClose={() => setOpen(false)} sensitive title={mode === 'now' ? 'Publish results now?' : `Schedule results for ${fmtTime(at)}?`}
              body={mode === 'now'
                ? `The ${o.election.short_name} results, certified by ${certifiers}, become public right away. This cannot be undone; only a correction can follow.`
                : `The ${o.election.short_name} results, certified by ${certifiers}, go public at ${fmtTime(at)} unless someone cancels before then.`}
              confirmLabel={mode === 'now' ? 'Publish' : 'Schedule'} confirmingLabel="Working" onConfirm={go} />
            <ConfirmDialog open={cancel} onClose={() => setCancel(false)} title="Cancel the schedule?" body="The results stay certified and private until someone publishes them." confirmLabel="Cancel schedule" cancelLabel="Keep schedule" tone="destructive"
              onConfirm={async () => { const r = await cancelSchedule(id); if (!r.ok) return r.error.message; toast({ title: 'Schedule cancelled', tone: 'success' }); return true; }} />
          </>
        );
      }}</ScreenState>
    </div>
  );
}

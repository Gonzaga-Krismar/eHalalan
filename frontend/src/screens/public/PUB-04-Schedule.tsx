// PUB-04 · Schedule · /schedule · P2. Milestones (past, current, next), countdown. Times Asia/Manila.
// API: getSchedule, getSiteState. "For you" lines only on the dates where a student has to act.
import { useState } from 'react';
import { ListGroup, ListRow, PageHeader, Segmented, Tile } from '@/components/ui';
import { ScreenState, Timeline, type TimelineStep } from '@/components/patterns';
import { GroupTitle, inWords } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { getSchedule, getSiteState, useNow } from '@/mock/api';
import { fmtDateTime, fmtTime } from '@/lib/format';
import type { Milestone, VotingEvent } from '@/data/types';

function forYou(key: Milestone['key'], event: VotingEvent, paper: boolean): string | undefined {
  if (key === 'registration_closes') return 'For you: last day to register to vote online. After this, you can still vote on-site.';
  if (key === 'voting') return `For you: ${paper ? 'vote on paper at your college polling place' : 'vote online or at your college polling place'}, ${fmtTime(event.opens_at)} to ${fmtTime(event.closes_at)}.`;
  if (key === 'protest_closes') return 'For you: protests about the results must be filed before this time.';
  return undefined;
}

export default function Schedule() {
  const q = useApi(() => getSchedule(), []);
  const site = useApi(() => getSiteState(), []);
  const now = useNow(1000);
  const [view, setView] = useState<'timeline' | 'list'>('timeline');
  return (
    <div data-screen="PUB-04">
      <PageHeader eyebrow="General Elections 2027" title="Schedule" sub="Times are Philippine time."
        actions={<Segmented label="View" value={view} onChange={setView} options={[{ value: 'timeline', label: 'Timeline' }, { value: 'list', label: 'List' }]} />} />
      <ScreenState q={q}>
        {({ milestones, event }) => {
          const paper = !!site.data?.paper_mode;
          const found = milestones.findIndex((m) => Date.parse(m.at) > now.getTime());
          const nextIdx = found === -1 ? milestones.length : found;
          const next = milestones[nextIdx];
          const steps: TimelineStep[] = milestones.map((m, i) => ({
            title: m.label, state: i < nextIdx ? 'done' : i === nextIdx ? 'current' : 'todo',
            sub: <><span className="tabular block">{fmtDateTime(m.at)}{i === nextIdx ? ' · Next' : ''}</span>{i >= nextIdx && forYou(m.key, event, paper) && <span className="mt-0.5 block text-ink">{forYou(m.key, event, paper)}</span>}</>,
          }));
          const rows = (list: Milestone[], upcoming: boolean) => (
            <ListGroup>{list.map((m) => <ListRow key={m.key} label={m.label} sub={<><span className="tabular block">{fmtDateTime(m.at)}</span>{upcoming && forYou(m.key, event, paper) && <span className="mt-0.5 block text-ink">{forYou(m.key, event, paper)}</span>}</>} chevron={false} />)}</ListGroup>
          );
          return (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start lg:gap-4">
              <section aria-label="Next date" className="bg-hero rounded-[28px] p-6 text-white lg:sticky lg:top-4 lg:col-span-4">
                {next ? (
                  <>
                    <p className="text-[14px] font-semibold text-white/85">Next date</p>
                    <p className="mt-1 text-[22px] leading-7 font-extrabold tracking-[-0.02em]">{next.label}</p>
                    <p className="tabular mt-2 text-[34px] leading-10 font-extrabold tracking-[-0.03em]" role="timer">in {inWords(Date.parse(next.at) - now.getTime())}</p>
                    <p className="tabular mt-1 text-[15px] text-white/90">{fmtDateTime(next.at)}</p>
                  </>
                ) : <p className="text-[18px] font-extrabold">All dates for this election have passed.</p>}
              </section>
              <Tile className="lg:col-span-8">
                {view === 'timeline' ? <Timeline steps={steps} /> : (
                  <div className="flex flex-col gap-6">
                    {next && <section><GroupTitle className="mb-1">Coming up</GroupTitle>{rows(milestones.slice(nextIdx), true)}</section>}
                    {nextIdx > 0 && <section><GroupTitle className="mb-1">Already happened</GroupTitle>{rows(milestones.slice(0, nextIdx), false)}</section>}
                  </div>
                )}
              </Tile>
            </div>
          );
        }}
      </ScreenState>
    </div>
  );
}

// PUB-18 · Polling places and help desks · /polling-places · P3. API: listColleges, getSiteState, getTurnout, getMyStatus.
// Order a voter needs: is anything paused → my place → what happens there → every college.
// Shared hours are written once; the steps are the on-site flow of domain-rules §6.
import { Callout, ListGroup, ListRow, PageHeader, Tile } from '@/components/ui';
import { ScreenState } from '@/components/patterns';
import { GroupTitle, activePauses } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { getMyStatus, getSiteState, getTurnout, listColleges, useSession } from '@/mock/api';
import { fmtDay, fmtTime } from '@/lib/format';
import type { College, VotingWindowEvent } from '@/data/types';

export default function PollingPlaces() {
  const q = useApi(() => listColleges(), []);
  const site = useApi(() => getSiteState(), []);
  const turnout = useApi(() => getTurnout(), []);
  const { user, is_student } = useSession();
  const me = useApi(() => getMyStatus(), [user?.id]);
  const s = site.data;
  const paper = !!s?.paper_mode;
  const hours = s ? `${fmtTime(s.event.opens_at)} – ${fmtTime(s.event.closes_at)}` : '8:00 AM – 5:00 PM';
  const pauses = s?.phase === 'voting' ? activePauses(turnout.data?.window_events ?? []) : [];
  const pausedAt = (c: College): VotingWindowEvent | undefined => pauses.find((p) => p.scope === 'all' || p.scope === 'onsite' || p.scope === c.id);
  const steps = paper
    ? ['Bring your CMU ID.', 'Go to your college polling place.', 'Vote on paper there.']
    : ['Bring your CMU ID.', 'The polling officer checks you in and gives you a one-time code. It works for 15 minutes.', 'Vote on the voting screen at the polling place.'];
  return (
    <div data-screen="PUB-18">
      <PageHeader eyebrow={s ? `Voting day · ${fmtDay(s.event.opens_at)}` : 'Voting day'} title="Polling places" sub="Vote in person at your own college. Each lobby also has a help desk." />
      <ScreenState q={q} empty={(d) => d.length === 0}>
        {(cs) => {
          const mine = is_student && me.data ? cs.find((c) => c.id === user?.college_id) : undefined;
          const sameDesk = cs.every((c) => c.desk_hours === cs[0].desk_hours);
          return (
            <>
              {pauses.length > 0 && (
                <Callout tone="warning" className="mb-3" title={pauses.some((p) => p.scope === 'all') ? 'Voting is paused' : 'On-site voting is paused in some places'}>
                  {pauses.some((p) => p.scope === 'all') ? 'Online and on-site voting will resume.' : 'The paused places are marked below. Online voting is not affected.'}
                </Callout>
              )}
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start lg:gap-4">
                <div className="flex flex-col gap-3 lg:col-span-5 lg:gap-4">
                  {mine && (
                    <Tile>
                      <p className="text-[14px] font-semibold text-ink-3">Your polling place</p>
                      <p className="mt-1 text-[22px] leading-7 font-extrabold tracking-[-0.02em] text-ink">{mine.polling_place}</p>
                      <p className="mt-1 text-[15px] text-ink-2">Voting {hours}</p>
                      <p className="text-[15px] text-ink-2">Help desk: {mine.desk_hours}</p>
                      {pausedAt(mine) && <p className="mt-2 text-[15px] font-bold text-wait-fg">On-site voting here is paused.</p>}
                    </Tile>
                  )}
                  <Tile>
                    <GroupTitle className="mb-3">What to do there</GroupTitle>
                    <ol className="flex flex-col gap-3">
                      {steps.map((t, i) => <li key={t} className="flex gap-3 text-[16px] text-ink"><span className="tabular w-4 shrink-0 font-extrabold text-green" aria-hidden>{i + 1}</span>{t}</li>)}
                    </ol>
                  </Tile>
                </div>
                <Tile className="lg:col-span-7">
                  <GroupTitle>All colleges</GroupTitle>
                  <p className="mt-1 text-[15px] text-ink-2"><span className="font-bold">Voting:</span> {hours} on voting day.</p>
                  {sameDesk && <p className="mb-2 text-[15px] text-ink-2"><span className="font-bold">Help desks:</span> {cs[0].desk_hours}.</p>}
                  <ListGroup>
                    {cs.map((c) => (
                      <ListRow key={c.id} label={c.name} chevron={false}
                        sub={<>{!sameDesk && <span className="block">Help desk: {c.desk_hours}</span>}{pausedAt(c) && <span className="block font-bold text-wait-fg">On-site voting paused</span>}{c.id === mine?.id && <span className="block font-bold text-green">Your college</span>}</>}
                        value={c.polling_place} />
                    ))}
                  </ListGroup>
                </Tile>
              </div>
            </>
          );
        }}
      </ScreenState>
    </div>
  );
}

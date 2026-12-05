// PUB-13 · Results reveal (results night) · /results/reveal · P1
// One position at a time: winner and Next in the first screen, every vote below. API: getResults.
// No auto-play (moving content would need pause controls). Reduced motion: the theme disables animations.
import { useState } from 'react';
import { Hourglass, Link2, Trophy } from 'lucide-react';
import { Avatar, Button, ListGroup, ListRow, PageHeader, PartyTag, StepperBar, Tile, partyKey } from '@/components/ui';
import { EmptyState, ScreenState, useToast } from '@/components/patterns';
import { GroupTitle, PositionDetail, candName, outcomeLine } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { getResults } from '@/mock/api';
import { fmtNumber } from '@/lib/format';

export default function ResultsReveal() {
  const q = useApi(() => getResults('el-ssc-2027'), []);
  const [i, setI] = useState(0);
  const toast = useToast();
  const copy = () => {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    toast({ title: 'Link copied', body: 'Anyone can open the published results with it.', tone: 'success' });
  };
  const header = <PageHeader eyebrow="SSC Election 2027" title="Results night" actions={q.data ? <Button variant="text" size="sm" icon={<Link2 className="size-4" />} onClick={copy}>Copy link</Button> : undefined} />;

  if (q.status === 'error' && q.error.status === 404) {
    return (
      <div data-screen="PUB-13">{header}
        <Tile><EmptyState icon={<Hourglass />} title="Results night starts at 9:00 PM" body="Names are revealed here, one position at a time, once ELECOM publishes the certified results." action={<Button to="/status" variant="tonal">See the timeline</Button>} /></Tile></div>
    );
  }
  return (
    <div data-screen="PUB-13">
      {header}
      <ScreenState q={q}>
        {({ result, positions, candidates }) => {
          const list = result.positions.map((pr) => ({ pr, position: positions.find((p) => p.id === pr.position_id)! })).filter((x) => x.position);
          const done = i >= list.length;
          const cur = list[Math.min(i, list.length - 1)];
          const winners = cur.pr.rows.filter((r) => r.winner);
          const only = winners.length === 1 ? winners[0] : undefined;
          const wc = candidates.find((c) => c.id === only?.candidate_id);
          const openTie = !!cur.pr.tie && !cur.pr.tie.resolved;
          const shown = done ? list : list.slice(0, i);
          const revealed = (
            <Tile>
              <GroupTitle className="mb-2">{done ? 'Every position' : 'Revealed so far'}</GroupTitle>
              <ListGroup>{shown.map(({ pr, position }) => <ListRow key={pr.position_id} label={position.name} sub={outcomeLine(pr, candidates)} value={pr.uncontested ? 'Uncontested' : pr.tie ? 'Tie' : pr.rows.filter((r) => r.winner).length === 1 ? `${pr.rows.find((r) => r.winner)?.pct.toFixed(1)}%` : undefined} chevron={false} />)}</ListGroup>
            </Tile>
          );

          if (done) {
            return (
              <div className="mx-auto flex max-w-2xl flex-col gap-3">
                <Tile><EmptyState icon={<Trophy />} title="That's every position" body="Thank you for following results night."
                  action={<div className="flex flex-wrap justify-center gap-2"><Button to="/results" arrow>See full results</Button><Button variant="text" onClick={() => setI(0)}>Start again</Button></div>} /></Tile>
                {revealed}
              </div>
            );
          }
          return (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start lg:gap-4">
              <div className="flex flex-col gap-3 lg:col-span-7">
                <StepperBar step={i + 1} total={list.length} label={`Position ${i + 1} of ${list.length}`} />
                <Tile>
                  <div key={cur.pr.position_id} className="animate-rise" aria-live="polite">
                    <h2 className="text-[15px] font-extrabold text-green">{cur.position.name}</h2>
                    {openTie ? (
                      <>
                        <p className="mt-2 text-[26px] leading-8 font-extrabold tracking-[-0.03em] text-ink">Tie · {fmtNumber(cur.pr.rows[0]?.votes)} votes each</p>
                        <p className="mt-1 text-[15px] text-ink-2">{cur.pr.rows.filter((r) => cur.pr.tie!.candidate_ids.includes(r.candidate_id)).map((r) => candName(candidates, r.candidate_id)).join(' and ')}. ELECOM decides the winner under the Election Code.</p>
                      </>
                    ) : (
                      <div className="mt-3 flex items-center gap-4">
                        {wc && <Avatar initials={wc.initials} party={partyKey(wc.party_id)} size={72} shape="photo" />}
                        <div className="min-w-0">
                          <p className="text-[26px] leading-8 font-extrabold tracking-[-0.03em] text-ink">{outcomeLine(cur.pr, candidates)}</p>
                          {wc && <PartyTag party={partyKey(wc.party_id)} name={wc.party?.name ?? 'Independent'} />}
                          <p className="tabular mt-1 text-[15px] text-ink-2">
                            {cur.pr.uncontested ? `Uncontested · ${fmtNumber(only?.votes)} votes` : only ? `${only.pct.toFixed(1)}%${cur.pr.margin ? ` · won by ${fmtNumber(cur.pr.margin)}` : ''}` : `${winners.length} elected`}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
                    <Button size="lg" arrow onClick={() => setI(i + 1)} className="flex-1 md:flex-none md:min-w-56">{i === list.length - 1 ? 'Finish' : 'Next position'}</Button>
                    {i > 0 && <Button variant="text" onClick={() => setI(i - 1)}>Previous</Button>}
                    <Button variant="text" onClick={() => setI(list.length)}>Show all</Button>
                  </div>
                </Tile>
                <Tile>
                  <GroupTitle className="mb-2">All votes</GroupTitle>
                  <PositionDetail key={cur.pr.position_id} position={cur.position} pr={cur.pr} candidates={candidates} />
                </Tile>
              </div>
              {shown.length > 0 && <div className="lg:col-span-5">{revealed}</div>}
            </div>
          );
        }}
      </ScreenState>
    </div>
  );
}

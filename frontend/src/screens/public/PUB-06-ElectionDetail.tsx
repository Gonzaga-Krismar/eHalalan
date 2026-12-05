// PUB-06 · Election detail · /elections/:id · P2. Positions, who can vote, polling places, key dates.
// API: getElection, listColleges. The common questions (who, how, when, where) come before the position list;
// the ten college councilor seats fold into one row.
import { ChevronDown } from 'lucide-react';
import { Button, ListGroup, ListRow, PageHeader, Tile } from '@/components/ui';
import { BackLink, Fact, GroupTitle, NotFoundView, PageState } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { getElection, listColleges, useSession } from '@/mock/api';
import { fmtDateTime } from '@/lib/format';
import { Link } from '@/lib/router';
import { PHASE_LABEL, type Position } from '@/data/types';
import { modeLabel, whoCanVote } from './PUB-05-Elections';
import type { ScreenProps } from '@/screenRegistry';

const KEY_DATES = ['filing_closes', 'official_list', 'voting', 'results_publish'];

export default function ElectionDetail({ params }: ScreenProps) {
  const q = useApi(() => getElection(params.id), [params.id]);
  const cols = useApi(() => listColleges(), []);
  const { user, is_student } = useSession();
  if (q.status === 'error' && q.error.status === 404) return <div data-screen="PUB-06"><NotFoundView title="We can't find that election" /></div>;
  return (
    <div data-screen="PUB-06">
      <BackLink to="/elections">All elections</BackLink>
      <PageState q={q} title="Election">
        {({ election: e, positions, college }) => {
          const past = e.phase === 'archived';
          const paper = e.mode === 'paper';
          const hasResults = past || e.phase === 'results';
          const all = cols.data ?? [];
          const myCollege = is_student ? all.find((c) => c.id === user?.college_id) : undefined;
          const councilors = positions.filter((p) => !college && p.name.startsWith('College Councilor'));
          const main = positions.filter((p) => !councilors.includes(p));
          const mineC = councilors.find((p) => p.college_id === myCollege?.id);
          const others = councilors.filter((p) => p !== mineC);
          const row = (p: Position, sub?: string) => (
            <ListRow key={p.id} label={p.name} sub={sub ?? (p.kind === 'question' ? p.question_text : undefined)} chevron={false}
              value={p.kind === 'question' ? 'Yes or No' : past ? `${p.seats} ${p.seats === 1 ? 'seat' : 'seats'}` : p.seats > 1 ? `Choose up to ${p.seats}` : 'Choose 1'} />
          );
          return (
            <>
              <PageHeader eyebrow={past ? 'Past election · Archived' : `Now: ${PHASE_LABEL[e.phase]}`} title={e.name}
                actions={<Button to={hasResults ? `/results/${e.id}` : `/candidates?election=${e.id}`} arrow>{hasResults ? 'See results' : 'See candidates'}</Button>} />
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start lg:gap-4">
                <Tile className="lg:col-span-5">
                  <dl className="divide-y divide-hairline">
                    <Fact label="Who can vote">{whoCanVote(e, college?.name)}.</Fact>
                    <Fact label={past ? 'How people voted' : 'How you vote'}>
                      <span className="block font-bold">{modeLabel(e)}</span>
                      {past ? (paper ? 'Voting was held on paper at college polling places.' : 'Voting has ended.')
                        : paper ? 'Voting is held on paper at your college polling place.'
                          : 'You must be on the voter list. Register to vote online, or vote at your college polling place with your CMU ID.'}
                    </Fact>
                    {!past && (
                      <Fact label="Where to vote on-site">
                        {college ? college.polling_place : myCollege ? `Your polling place: ${myCollege.polling_place}` : 'At your college polling place.'}
                        <Link to="/polling-places" className="flex min-h-11 w-fit items-center font-bold text-green">See all polling places</Link>
                      </Fact>
                    )}
                    <Fact label="Key dates">
                      <ul>
                        {e.milestones.filter((m) => KEY_DATES.includes(m.key)).map((m) => (
                          <li key={m.key} className="flex flex-wrap justify-between gap-x-3 py-1"><span>{m.label}</span><span className="tabular font-semibold">{fmtDateTime(m.at)}</span></li>
                        ))}
                      </ul>
                      {!past && <Link to="/schedule" className="flex min-h-11 w-fit items-center font-bold text-green">Full schedule</Link>}
                    </Fact>
                  </dl>
                </Tile>
                <Tile className="lg:col-span-7">
                  <GroupTitle className="mb-1">Positions on the ballot</GroupTitle>
                  <ListGroup>
                    {main.map((p) => row(p))}
                    {mineC && row(mineC, 'Your college')}
                    {others.length > 0 && (
                      <details className="group">
                        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 py-2.5 [&::-webkit-details-marker]:hidden">
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] font-semibold text-ink-2">{mineC ? 'College Councilor, other colleges' : 'College Councilor, one for each college'}</span>
                            <span className="block text-[13px] text-ink-3">{mineC ? `${others.length} colleges` : `${others.length} colleges. You vote only for your own college.`}</span>
                          </span>
                          <ChevronDown className="size-5 shrink-0 text-green transition-transform group-open:rotate-180" aria-hidden />
                        </summary>
                        <ListGroup className="border-t border-hairline pl-3">{others.map((p) => row(p))}</ListGroup>
                      </details>
                    )}
                  </ListGroup>
                </Tile>
              </div>
            </>
          );
        }}
      </PageState>
    </div>
  );
}

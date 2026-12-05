// PUB-14 · Elected officials roster · /officials · P3. From the latest published results (2026 until 2027 is published). API: getResults.
// People look for names: name large, position small; university officers and college councilors apart.
import { Award } from 'lucide-react';
import { Avatar, Button, PageHeader, PartyTag, Tile, partyKey } from '@/components/ui';
import { EmptyState } from '@/components/patterns';
import { GroupTitle, PageState } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { getResults, type CandidateCard } from '@/mock/api';
import { fmtDay } from '@/lib/format';
import { Link } from '@/lib/router';
import type { Position, PositionResult } from '@/data/types';

type Item = { pr: PositionResult; position: Position };

function Person({ position, who, tie }: { position: Position; who?: CandidateCard; tie?: boolean }) {
  const body = (
    <>
      <Avatar initials={who?.initials ?? '?'} party={who ? partyKey(who.party_id) : 'neutral'} size={44} />
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold text-ink-3">{position.name}</span>
        <span className="block text-[17px] leading-6 font-extrabold tracking-[-0.01em] text-ink">{who?.name ?? (tie ? 'Tie · ELECOM will decide' : 'Not decided')}</span>
        {who && <PartyTag party={partyKey(who.party_id)} name={who.party?.name ?? 'Independent'} />}
      </span>
    </>
  );
  const cls = 'flex min-h-16 items-center gap-3 py-2.5';
  return <li>{who ? <Link to={`/candidates/${who.id}`} className={`press rounded-xl ${cls}`}>{body}</Link> : <div className={cls}>{body}</div>}</li>;
}

export default function Officials() {
  const q = useApi(async () => {
    const r = await getResults('el-ssc-2027');
    return r.ok ? r : getResults('el-ssc-2026');
  }, []);
  return (
    <div data-screen="PUB-14">
      <PageState q={q} title="Elected officials">
        {({ result, election, positions, candidates }) => {
          const items: Item[] = result.positions.map((pr) => ({ pr, position: positions.find((p) => p.id === pr.position_id)! }))
            .filter((x) => x.position && x.position.kind === 'race');
          const university = items.filter((x) => !x.position.college_id);
          const councilors = items.filter((x) => x.position.college_id);
          const groups = [
            { title: councilors.length ? 'University officers' : 'Officers', rows: university },
            { title: 'College councilors', rows: councilors },
          ].filter((g) => g.rows.length);
          return (
            <>
              <PageHeader eyebrow={`From ${election.name}${result.published_at ? ` · published ${fmtDay(result.published_at)}` : ''}`} title="Elected officials"
                actions={<Button to={`/results/${election.id}`} variant="text">See full results</Button>} />
              {!groups.length ? <Tile><EmptyState icon={<Award />} title="No officials yet" body="Elected officials appear after results are published." /></Tile> : (
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:items-start lg:gap-4">
                  {groups.map((g) => (
                    <Tile key={g.title}>
                      <GroupTitle className="mb-1">{g.title}</GroupTitle>
                      <ul className="divide-y divide-hairline">
                        {g.rows.flatMap(({ pr, position }) => {
                          const openTie = !!pr.tie && !pr.tie.resolved;
                          const wins = openTie ? [] : pr.rows.filter((r) => r.winner).map((r) => candidates.find((c) => c.id === r.candidate_id)).filter((c): c is CandidateCard => !!c);
                          return wins.length ? wins.map((c) => <Person key={c.id} position={position} who={c} />) : [<Person key={pr.position_id} position={position} tie={openTie} />];
                        })}
                      </ul>
                    </Tile>
                  ))}
                </div>
              )}
            </>
          );
        }}
      </PageState>
    </div>
  );
}

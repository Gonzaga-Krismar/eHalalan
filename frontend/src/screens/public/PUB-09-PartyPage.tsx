// PUB-09 · Party page · /parties/:id · P2. Only approved parties are public. API: getParty.
// The slate is grouped by election: this year's first, past elections folded away.
import { ChevronDown } from 'lucide-react';
import { Avatar, ListGroup, ListRow, PageHeader, PartyTag, Tile, partyKey } from '@/components/ui';
import { BackLink, GroupTitle, NotFoundView, PageState } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { getParty, type CandidateCard } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

function groups(candidates: CandidateCard[]) {
  const m = new Map<string, CandidateCard[]>();
  for (const c of candidates) m.set(c.election_id, [...(m.get(c.election_id) ?? []), c]);
  return [...m.values()].map((list) => ({
    election: list[0].election,
    list: [...list].sort((a, b) => a.position.order - b.position.order || a.position.name.localeCompare(b.position.name) || a.surname.localeCompare(b.surname)),
  })).sort((a, b) => Number(!!a.election.scope_college_id) - Number(!!b.election.scope_college_id) || a.election.name.localeCompare(b.election.name)); // university-wide first
}

function Slate({ list }: { list: CandidateCard[] }) {
  return (
    <ListGroup>
      {list.map((c) => <ListRow key={c.id} icon={<Avatar initials={c.initials} party={partyKey(c.party_id)} size={36} />} label={c.name} sub={c.position.name} to={`/candidates/${c.id}`} />)}
    </ListGroup>
  );
}

export default function PartyPage({ params }: ScreenProps) {
  const q = useApi(() => getParty(params.id), [params.id]);
  if (q.status === 'error' && q.error.status === 404) return <div data-screen="PUB-09"><NotFoundView title="We can't find that party" /></div>;
  return (
    <div data-screen="PUB-09">
      <BackLink to="/candidates?tab=parties">All parties</BackLink>
      <PageState q={q} title="Party">
        {({ party, candidates }) => {
          if (party.status !== 'approved') return <NotFoundView title="We can't find that party" />;
          const all = groups(candidates);
          const current = all.filter((g) => g.election.phase !== 'archived');
          const past = all.filter((g) => g.election.phase === 'archived');
          return (
            <>
              <PageHeader eyebrow={<PartyTag party={partyKey(party.id)} name={`Party · ${party.acronym}`} className="text-[14px] font-semibold" />} title={party.name} sub={party.platform} />
              {current.length === 0 ? <Tile><p className="text-[15px] text-ink-3">This year's candidates are shown once the official list is out.</p></Tile> : (
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:items-start lg:gap-4">
                  {current.map((g) => (
                    <Tile key={g.election.id}>
                      <GroupTitle>{g.election.name}</GroupTitle>
                      <p className="mb-1 text-[13px] text-ink-3">{g.list.length} {g.list.length === 1 ? 'candidate' : 'candidates'}, in ballot position order</p>
                      <Slate list={g.list} />
                    </Tile>
                  ))}
                </div>
              )}
              {past.map((g) => (
                <Tile key={g.election.id} pad="sm" className="mt-3 lg:mt-4">
                  <details className="group">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-1 text-[16px] font-bold text-ink [&::-webkit-details-marker]:hidden">
                      <span>Past: {g.election.name} <span className="font-semibold text-ink-3">({g.list.length})</span></span>
                      <ChevronDown className="size-5 shrink-0 text-green transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <div className="px-1"><Slate list={g.list} /></div>
                  </details>
                </Tile>
              ))}
            </>
          );
        }}
      </PageState>
    </div>
  );
}

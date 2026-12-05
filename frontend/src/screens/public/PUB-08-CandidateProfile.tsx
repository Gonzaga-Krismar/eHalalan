// PUB-08 · Candidate profile · /candidates/:id · P2
// Fixed public fields only (no documents, no contact). Reading page, not the ballot.
// API: getCandidate, listCandidates (others in the same position).
import { Avatar, Button, Callout, ListGroup, ListRow, PageHeader, PartyTag, Tile, partyKey } from '@/components/ui';
import { BackLink, GroupTitle, NotFoundView, PageState, ordinal } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { getCandidate, listCandidates, type CandidateCard } from '@/mock/api';
import { Link } from '@/lib/router';
import type { ScreenProps } from '@/screenRegistry';

export default function CandidateProfile({ params }: ScreenProps) {
  const q = useApi(() => getCandidate(params.id), [params.id]);
  if (q.status === 'error' && q.error.status === 404) return <div data-screen="PUB-08"><NotFoundView title="We can't find that candidate" /></div>;
  return (
    <div data-screen="PUB-08">
      <PageState q={q} title="Candidate">
        {(c) => ['setup', 'preparation', 'screening'].includes(c.election.phase) ? <NotFoundView title="We can't find that candidate" /> : <Profile c={c} />}
      </PageState>
    </div>
  );
}

function Profile({ c }: { c: CandidateCard }) {
  const same = useApi(() => listCandidates({ position_id: c.position_id }), [c.position_id]);
  const others = (same.data ?? []).filter((x) => x.id !== c.id);
  const total = others.length + 1;
  const listTo = `/candidates?${c.election_id === 'el-ssc-2027' ? '' : `election=${c.election_id}&`}position=${c.position_id}`;
  const past = c.election.phase === 'archived';
  return (
    <>
      <BackLink to={past ? `/elections/${c.election_id}` : listTo}>{past ? c.election.name : `All candidates for ${c.position.name}`}</BackLink>
      <PageHeader eyebrow={`${c.election.short_name} · ${c.position.name}`} title={c.name} sub={past ? 'A past election.' : "For reading only: you don't vote here."} />
      {c.status_notice && (
        <Callout tone="warning" className="mb-3" title={c.status_notice === 'withdrawn' ? 'This candidate withdrew' : 'This candidate was disqualified'}>
          {c.election.ballot_locked ? 'The ballot is already locked, so their name stays on it with a notice.' : 'They are not on the ballot.'}
        </Callout>
      )}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start lg:gap-4">
        <Tile as="article" className="lg:col-span-8">
          <div className="flex items-center gap-4">
            <Avatar initials={c.initials} party={partyKey(c.party_id)} size={88} shape="photo" />
            <div className="min-w-0">
              <p className="text-[15px] text-ink-2">{c.college?.name} · {ordinal(c.year_level)} year</p>
              {c.party
                ? <Link to={`/parties/${c.party.id}`} className="flex min-h-11 w-fit items-center"><PartyTag party={partyKey(c.party_id)} name={c.party.name} className="text-[15px] font-bold text-green underline underline-offset-2" /></Link>
                : <PartyTag party="ind" className="mt-1 text-[15px]" />}
            </div>
          </div>
          <GroupTitle className="mt-6 mb-1.5">About</GroupTitle>
          <p className="max-w-[68ch] text-[16px] leading-7 text-ink-2">{c.bio || 'No profile text yet.'}</p>
          <GroupTitle className="mt-6 mb-1">Platform</GroupTitle>
          {c.platform_points.length === 0 ? <p className="text-[15px] text-ink-3">No platform points were published.</p> : (
            <ol className="divide-y divide-hairline">
              {c.platform_points.map((p, i) => <li key={i} className="flex gap-3 py-3 text-[16px] font-semibold text-ink"><span className="tabular text-green" aria-hidden>{i + 1}</span>{p}</li>)}
            </ol>
          )}
        </Tile>
        {!past && same.data && (
          <aside aria-label="Others for this position" className="lg:col-span-4">
            <Tile>
              <GroupTitle className="mb-1">{others.length ? `Also running for ${c.position.name}` : 'Only candidate for this position'}</GroupTitle>
              {others.length === 0 ? <p className="text-[15px] text-ink-3">No one else is running for {c.position.name}.</p> : (
                <>
                  <ListGroup>
                    {others.slice(0, 4).map((x) => <ListRow key={x.id} icon={<Avatar initials={x.initials} party={partyKey(x.party_id)} size={36} />} label={x.name} sub={x.party?.name ?? 'Independent'} to={`/candidates/${x.id}`} />)}
                  </ListGroup>
                  <Button className="mt-3" variant="tonal" full to={total <= 3 ? `/compare?ids=${(same.data ?? []).map((x) => x.id).join(',')}` : listTo}>
                    {total === 2 ? 'Compare both' : total === 3 ? 'Compare all 3' : `See all ${total} and compare`}
                  </Button>
                </>
              )}
            </Tile>
          </aside>
        )}
      </div>
    </>
  );
}

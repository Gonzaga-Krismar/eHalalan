// PUB-10 · Compare candidates · /compare?ids=a,b · P2. API: compareCandidates, listCandidates.
// Equal treatment: alphabetical by surname, equal columns. Phone: every candidate under each label,
// so nobody is hidden off screen. With no pair chosen, the page offers the comparisons that work.
import type { ReactNode } from 'react';
import { Scale } from 'lucide-react';
import { Avatar, Button, ListGroup, ListRow, PageHeader, PartyTag, Tile, partyKey } from '@/components/ui';
import { EmptyState, ErrorState, ScreenState } from '@/components/patterns';
import { GroupTitle, ordinal } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { compareCandidates, listCandidates, type CandidateCard } from '@/mock/api';
import { Link } from '@/lib/router';
import type { ScreenProps } from '@/screenRegistry';

type Compared = Extract<Awaited<ReturnType<typeof compareCandidates>>, { ok: true }>['data'];

export default function Compare({ query }: ScreenProps) {
  const ids = (query.get('ids') ?? '').split(',').filter(Boolean).slice(0, 3);
  return (
    <div data-screen="PUB-10">
      <PageHeader eyebrow="Candidates" title="Compare candidates" sub="For reading only: you don't vote here." />
      {ids.length < 2 ? <Chooser /> : <Comparison ids={ids} />}
    </div>
  );
}

function Comparison({ ids }: { ids: string[] }) {
  const q = useApi(() => compareCandidates(ids), [ids.join(',')]);
  if (q.status === 'error' && !q.data) {
    const code = q.error.code;
    if (code === 'not_public') return <Tile><EmptyState icon={<Scale />} title="Candidate names are not public yet" body={q.error.message} action={<Button to="/schedule" variant="tonal">See the schedule</Button>} /></Tile>;
    if (code === 'different_positions' || code === 'too_few') {
      return (
        <>
          <p role="alert" className="mb-3 text-[16px] font-bold text-ink">{q.error.message}</p>
          <Chooser />
        </>
      );
    }
    return <ErrorState error={q.error} onRetry={q.reload} />;
  }
  return <ScreenState q={q}>{(cs) => <Table cs={cs} />}</ScreenState>;
}

type Attr = { key: string; label: string; cell: (c: Compared[number]) => ReactNode };

function Table({ cs }: { cs: Compared }) {
  const points = Math.max(...cs.map((c) => c.platform_points.length), 0);
  const locked = (c: Compared[number]) => c.status_notice === 'withdrawn' ? 'Withdrew' : c.status_notice === 'disqualified' ? 'Disqualified' : 'None';
  const attrs: Attr[] = [
    ...(cs.some((c) => c.status_notice) ? [{ key: 'notice', label: 'Notice', cell: (c: Compared[number]) => <span className={c.status_notice ? 'font-bold text-danger-fg' : 'text-ink-3'}>{locked(c)}</span> }] : []),
    { key: 'party', label: 'Party', cell: (c) => <PartyTag party={partyKey(c.party_id)} name={c.party?.name ?? 'Independent'} className="text-[15px] font-semibold text-ink-2" /> },
    { key: 'college', label: 'College', cell: (c) => <span className="text-ink-2">{c.college?.name} · {ordinal(c.year_level)} year</span> },
    { key: 'about', label: 'About', cell: (c) => <span className="text-ink-2">{c.bio || 'No profile text yet.'}</span> },
    ...Array.from({ length: points }, (_, i) => ({ key: `p${i}`, label: `Platform ${i + 1}`, cell: (c: Compared[number]) => <span className="font-semibold text-ink">{c.platform_points[i] ?? 'Not listed'}</span> })),
  ];
  const names = cs.map((c) => c.name).join(', ');
  const profile = (c: Compared[number]) => <Button to={`/candidates/${c.id}`} variant="text" size="sm">Open profile</Button>;
  return (
    <>
      <h2 className="text-[20px] leading-6 font-extrabold tracking-[-0.02em] text-ink">{cs[0].position.name}</h2>
      <p className="mb-3 text-[14px] text-ink-3-grey">{cs.length} candidates, listed by surname</p>

      {/* Tablet and desktop: equal columns, one row per question. */}
      <Tile pad="sm" className="hidden md:block">
        <table className="w-full table-fixed text-left text-[15px]">
          <caption className="sr-only">Side-by-side comparison of {names}</caption>
          <thead><tr>
            <td className="w-28" />
            {cs.map((c) => (
              <th key={c.id} scope="col" className="p-3 align-top">
                <Avatar initials={c.initials} party={partyKey(c.party_id)} size={56} shape="photo" />
                <span className="mt-2 block text-[18px] leading-6 font-extrabold tracking-[-0.02em] text-ink">{c.name}</span>
              </th>
            ))}
          </tr></thead>
          <tbody>
            {attrs.map((a) => (
              <tr key={a.key} className="border-t border-hairline">
                <th scope="row" className="p-3 align-top text-[13px] font-semibold text-ink-3">{a.label}</th>
                {cs.map((c) => <td key={c.id} className="p-3 align-top">{a.cell(c)}</td>)}
              </tr>
            ))}
            <tr className="border-t border-hairline">
              <th scope="row" className="p-3 align-middle text-[13px] font-semibold text-ink-3">Profile</th>
              {cs.map((c) => <td key={c.id} className="p-1">{profile(c)}</td>)}
            </tr>
          </tbody>
        </table>
      </Tile>

      {/* Phone: one block per question, every candidate inside it. */}
      <div className="flex flex-col gap-3 md:hidden">
        <Tile pad="sm">
          <ul className="divide-y divide-hairline">
            {cs.map((c) => (
              <li key={c.id}>
                <Link to={`/candidates/${c.id}`} className="press flex min-h-16 items-center gap-3 rounded-xl py-2">
                  <Avatar initials={c.initials} party={partyKey(c.party_id)} size={44} shape="photo" />
                  <span className="min-w-0 flex-1 text-[17px] font-extrabold text-ink">{c.name}</span>
                  <span className="shrink-0 text-[14px] font-bold text-green">Profile</span>
                </Link>
              </li>
            ))}
          </ul>
        </Tile>
        {attrs.map((a) => (
          <Tile key={a.key} pad="sm">
            <h3 className="text-[16px] font-extrabold text-ink">{a.label}</h3>
            <dl className="divide-y divide-hairline">
              {cs.map((c) => (
                <div key={c.id} className="py-2.5">
                  <dt className="text-[13px] font-semibold text-ink-3">{c.name}</dt>
                  <dd className="mt-0.5 text-[15px]">{a.cell(c)}</dd>
                </div>
              ))}
            </dl>
          </Tile>
        ))}
      </div>
      <Button to="/compare" variant="text" className="mt-3">Compare another position</Button>
    </>
  );
}

/** Positions where there is something to compare (two or more candidates, election not over). */
function Chooser() {
  const q = useApi(() => listCandidates(), []);
  return (
    <ScreenState q={q}>
      {(all) => {
        const m = new Map<string, CandidateCard[]>();
        for (const c of all) if (c.election.phase !== 'archived' && c.position.kind === 'race') m.set(c.position_id, [...(m.get(c.position_id) ?? []), c]);
        const lists = [...m.values()].filter((l) => l.length > 1)
          .sort((a, b) => Number(!!a[0].election.scope_college_id) - Number(!!b[0].election.scope_college_id) // university-wide first
            || a[0].election_id.localeCompare(b[0].election_id) || a[0].position.order - b[0].position.order || a[0].position.name.localeCompare(b[0].position.name));
        if (!lists.length) return <Tile><EmptyState icon={<Scale />} title="Nothing to compare yet" body="Comparisons open once the official candidate list is out and a position has two or more candidates." action={<Button to="/candidates" variant="tonal">Go to Candidates</Button>} /></Tile>;
        const elections = [...new Set(lists.map((l) => l[0].election_id))];
        return (
          <>
            <p className="mb-3 text-[15px] text-ink-2">Choose a position. With more than 3 candidates, you tick the ones to compare.</p>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:items-start lg:gap-4">
              {elections.map((id) => {
                const rows = lists.filter((l) => l[0].election_id === id);
                return (
                  <Tile key={id}>
                    <GroupTitle className="mb-1">{rows[0][0].election.name}</GroupTitle>
                    <ListGroup>
                      {rows.map((l) => (
                        <ListRow key={l[0].position_id} label={l[0].position.name} sub={`${l.length} candidates`}
                          to={l.length <= 3 ? `/compare?ids=${l.map((c) => c.id).join(',')}` : `/candidates?election=${id}&position=${l[0].position_id}`} />
                      ))}
                    </ListGroup>
                  </Tile>
                );
              })}
            </div>
          </>
        );
      }}
    </ScreenState>
  );
}

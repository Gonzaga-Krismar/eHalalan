// PUB-07 · Candidates and parties · /candidates · P1
// Purpose: read about candidates and compare them fairly (equal cards, alphabetical by surname).
// Browsing only: nothing here casts a vote. Permission: anyone.
// API: listElections, getElection, listCandidates, listColleges, listParties.
import { useMemo, useState } from 'react';
import { ChevronRight, Info, Search, Users } from 'lucide-react';
import { Button, PageHeader, PartyTag, SearchField, SelectField, Tile, partyKey } from '@/components/ui';
import { EmptyState, ScreenState, Tabs } from '@/components/patterns';
import { CandidateEntry, PositionNav, PositionPager, PositionPicker, positionTitle } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { getElection, listCandidates, listColleges, listElections, listParties, useSession } from '@/mock/api';
import { Link, setQuery } from '@/lib/router';
import { cn, fmtDay } from '@/lib/format';
import type { Election } from '@/data/types';
import type { ScreenProps } from '@/screenRegistry';

const DEFAULT_ELECTION = 'el-ssc-2027';

export default function Candidates({ query }: ScreenProps) {
  const electionId = query.get('election') ?? DEFAULT_ELECTION;
  const tab = (query.get('tab') ?? 'candidates') as 'candidates' | 'parties';
  const elections = useApi(() => listElections(), []);
  const open = (elections.data ?? []).filter((e) => e.phase !== 'archived');
  const election = open.find((e) => e.id === electionId);
  return (
    <div data-screen="PUB-07">
      <PageHeader eyebrow={election?.name ?? 'SSC General Election 2027'} title="Candidates" sub={<VotingNote election={election} />} />
      <Tabs label="Candidates or parties" value={tab} onChange={(v) => setQuery({ tab: v === 'candidates' ? null : v })}
        tabs={[{ value: 'candidates', label: 'Candidates' }, { value: 'parties', label: 'Parties' }]} />
      {tab === 'parties' ? <Parties /> : <Browse key={electionId} electionId={electionId} elections={open} positionId={query.get('position')} />}
    </div>
  );
}

/** Says plainly that this page is not the ballot, and where voting stands. */
function VotingNote({ election }: { election: Election | undefined }) {
  const voting = election?.phase === 'voting';
  const opens = election?.milestones.find((m) => m.key === 'voting')?.at;
  const before = election && ['setup', 'preparation', 'screening', 'campaign'].includes(election.phase);
  return (
    <>
      For reading only: you don't vote here.{' '}
      {voting && <Link to="/vote" className="font-bold text-green underline underline-offset-2">Voting is open: go to voting</Link>}
      {before && opens && <>Voting day is {fmtDay(opens)}.</>}
    </>
  );
}

function ElectionSelect({ elections, value }: { elections: Election[]; value: string }) {
  return (
    <SelectField label="Election" value={value} onChange={(e) => setQuery({ election: e.target.value === DEFAULT_ELECTION ? null : e.target.value, position: null })}
      className="bg-tile lg:bg-field">
      {elections.map((e) => <option key={e.id} value={e.id}>{e.scope_college_id ? `${e.short_name} only` : 'University-wide (SSC)'}</option>)}
    </SelectField>
  );
}

function Browse({ electionId, elections, positionId }: { electionId: string; elections: Election[]; positionId: string | null }) {
  const el = useApi(() => getElection(electionId), [electionId]);
  const cs = useApi(() => listCandidates({ election_id: electionId }), [electionId]);
  const colleges = useApi(() => listColleges(), []);
  const { user, is_student } = useSession();
  const [picked, setPicked] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const positions = useMemo(() => (el.data?.positions ?? []).filter((p) => p.kind === 'race' && (cs.data ?? []).some((c) => c.position_id === p.id)), [el.data, cs.data]);
  const counts = useMemo(() => (cs.data ?? []).reduce<Record<string, number>>((m, c) => ({ ...m, [c.position_id]: (m[c.position_id] ?? 0) + 1 }), {}), [cs.data]);
  const universityWide = !el.data?.election.scope_college_id;
  const current = positionId && positions.some((p) => p.id === positionId) ? positionId : positions[0]?.id;
  const position = positions.find((p) => p.id === current);
  const term = search.trim().toLowerCase();
  const shown = (cs.data ?? []).filter((c) => (term ? c.name.toLowerCase().includes(term) : c.position_id === current));
  const pickedCards = (cs.data ?? []).filter((c) => picked.includes(c.id));
  // Comparing is always within one position, so a new position starts a new comparison.
  const pick = (id: string) => { setPicked([]); setSearch(''); setQuery({ position: id }); };
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 3 ? p : [...p, id]));
  const reason = (id: string) => (!picked.includes(id) && picked.length >= 3 ? 'You can compare up to 3.' : null);
  const prePhase = el.data && ['setup', 'preparation', 'screening'].includes(el.data.election.phase);
  const nav = { positions, colleges: colleges.data ?? [], counts, current, universityWide, myCollegeId: is_student ? user?.college_id : undefined, onPick: pick };
  const name = (id: string) => positionTitle(positions.find((p) => p.id === id), colleges.data ?? [], universityWide);

  return (
    <ScreenState q={el}>
      {() => prePhase ? (
        <>
          <div className="mb-4 max-w-sm"><ElectionSelect elections={elections} value={electionId} /></div>
          <Tile><EmptyState icon={<Users />} title="Official candidate list on Apr 9" body="The official list comes out on Apr 9, after ELECOM finishes screening. No names are shown before then so every candidate is treated equally." action={<Button to="/guide" variant="tonal">Read the voter guide</Button>} /></Tile>
        </>
      ) : (
        <ScreenState q={cs} empty={(d) => d.length === 0} emptyView={<><div className="mb-4 max-w-sm"><ElectionSelect elections={elections} value={electionId} /></div><Tile><EmptyState icon={<Users />} title="No candidates to show" body="Nothing matches right now. Try another election." /></Tile></>}>
          {() => (
            <div className="lg:grid lg:grid-cols-[272px_minmax(0,1fr)] lg:items-start lg:gap-6">
              <aside className="mb-4 flex flex-col gap-3 lg:sticky lg:top-4 lg:mb-0 lg:max-h-[calc(100dvh-32px)] lg:overflow-y-auto lg:rounded-tile lg:bg-tile lg:p-3">
                <div className="lg:px-1 lg:pt-1"><ElectionSelect elections={elections} value={electionId} /></div>
                <div className="lg:hidden"><PositionPicker {...nav} /></div>
                <div className="hidden lg:block"><PositionNav {...nav} /></div>
              </aside>

              <section aria-labelledby="pos-title">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
                  <div className="min-w-0">
                    {/* On phone and tablet the position control above already shows the name. */}
                    <h2 id="pos-title" className={cn('text-[24px] leading-7 font-extrabold tracking-[-0.03em] text-ink', !term && 'max-lg:sr-only')}>{term ? 'Search results' : name(current ?? '')}</h2>
                    <p className="text-[14px] text-ink-3-grey" aria-live="polite">
                      {shown.length} {shown.length === 1 ? 'candidate' : 'candidates'}
                      {!term && position && <> · {shown.length === 1 ? 'uncontested' : position.seats > 1 ? `choose up to ${position.seats}` : 'choose 1'}</>}
                      {' '}· by surname
                    </p>
                  </div>
                  <div className="flex items-center gap-1 md:gap-3">
                    <Button variant="text" size="md" className="md:hidden" icon={<Search />} aria-expanded={searchOpen} onClick={() => { setSearchOpen((o) => !o); setSearch(''); }}>
                      {searchOpen ? 'Close search' : 'Search'}
                    </Button>
                    <SearchField label="Search all candidates by name" placeholder="Search by name" value={search} onChange={(e) => { setSearch(e.target.value); setPicked([]); }} className="hidden w-60 md:block [&_input]:bg-tile" />
                    {!term && shown.length > 1 && shown.length <= 3 && <Button to={`/compare?ids=${shown.map((c) => c.id).join(',')}`} variant="tonal" size="md">Compare {shown.length === 2 ? 'both' : 'all 3'}</Button>}
                  </div>
                </div>
                {searchOpen && <SearchField autoFocus label="Search all candidates by name" placeholder="Search by name" value={search} onChange={(e) => { setSearch(e.target.value); setPicked([]); }} className="mb-3 md:hidden [&_input]:bg-tile" />}

                {!term && shown.length > 3 && (
                  <div className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <p aria-live="polite" className="flex items-center gap-2 text-[14px] text-ink-3-grey"><Info className="size-4 shrink-0 text-green" aria-hidden />{picked.length >= 3 ? '3 selected. You can compare up to 3.' : picked.length < 2 ? 'Tick 2 or 3 candidates to compare them.' : `${picked.length} selected.`}</p>
                    {picked.length > 0 && <Button variant="text" size="md" onClick={() => setPicked([])}>Clear selection</Button>}
                  </div>
                )}

                <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-3 md:gap-4">
                  {shown.map((c) => (
                    <li key={c.id}>
                      <CandidateEntry c={c} showPosition={term ? name(c.position_id) : undefined}
                        compare={!term && shown.length > 3 ? { selected: picked.includes(c.id), disabledReason: reason(c.id), onToggle: () => toggle(c.id) } : undefined} />
                    </li>
                  ))}
                </ul>
                {shown.length === 0 && <Tile><EmptyState icon={<Users />} title="No candidate by that name" body="Check the spelling, or clear the search to browse by position." action={<Button variant="tonal" onClick={() => setSearch('')}>Clear search</Button>} /></Tile>}
                {!term && <PositionPager positions={positions} colleges={nav.colleges} current={current} universityWide={universityWide} onPick={pick} />}

                {pickedCards.length >= 2 && (
                  <div className="sticky bottom-[96px] z-30 mt-4 flex items-center justify-between gap-3 rounded-card bg-tile p-3 pl-5 shadow-float lg:bottom-4 lg:mr-24" role="region" aria-label="Compare">
                    <span className="text-[14px] font-bold text-ink">{pickedCards.map((c) => c.surname).join(' · ')}</span>
                    <Button to={`/compare?ids=${picked.join(',')}`} size="md">Compare {picked.length}</Button>
                  </div>
                )}
              </section>
            </div>
          )}
        </ScreenState>
      )}
    </ScreenState>
  );
}

function Parties() {
  const q = useApi(() => listParties(), []);
  return (
    <ScreenState q={q} empty={(d) => d.filter((p) => p.status === 'approved').length === 0} emptyView={<Tile><EmptyState icon={<Users />} title="No parties yet" body="Approved parties appear here." /></Tile>}>
      {(ps) => (
        <ul className="grid gap-3 md:grid-cols-2 md:gap-4">
          {ps.filter((p) => p.status === 'approved').map((p) => (
            <li key={p.id}>
              <Link to={`/parties/${p.id}`} className="press flex h-full flex-col rounded-card bg-tile p-5">
                <h2><PartyTag party={partyKey(p.id)} name={p.name} className="text-[19px] font-extrabold text-ink" /></h2>
                <p className="mt-2 text-[15px] text-ink-2">{p.platform}</p>
                <span className="mt-auto inline-flex items-center gap-1 pt-3 text-[15px] font-bold text-green">See its candidates<ChevronRight className="size-4" aria-hidden /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ScreenState>
  );
}

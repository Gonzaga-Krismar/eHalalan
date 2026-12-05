// VOT-02 · Ballot preview · /console/voting/preview/:electionId · P2
// Purpose: read-only render of the ballot as voters see it, in the locked order (alphabetical by surname, DEC-28),
// plus every name on one page for proofreading before the lock.
// Permission: Voting · View (college staff see only their own college election). API: getBallotPreview.
// In "As voters see it" the page heading (h1) is the position title drawn by the shared ballot component.
import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { PageHeader, PartyTag, SelectField, Tile, partyKey } from '@/components/ui';
import { Dialog, EmptyState, ErrorState, ScreenState, Tabs } from '@/components/patterns';
import { PositionStep } from '@/components/patterns/ballot';
import { useApi } from '@/lib/useApi';
import { Link, navigate, setQuery } from '@/lib/router';
import { cn } from '@/lib/format';
import { getBallotPreview, getMyPermissions, type BallotPreview } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

export default function BallotPreviewScreen({ params, query }: ScreenProps) {
  const college = query.get('college') ?? undefined;
  const view = query.get('view') === 'all' ? 'all' : 'voter';
  const q = useApi(() => getBallotPreview({ election_id: params.electionId, college_id: college }), [params.electionId, college]);
  return (
    <div data-screen="VOT-02">
      {q.status !== 'ready' && !q.data ? (
        <>
          <PageHeader eyebrow="Voting" title="Ballot preview" />
          {q.status === 'error' ? <ErrorState error={q.error} onRetry={q.reload} /> : <ScreenState q={q}>{() => null}</ScreenState>}
        </>
      ) : <ScreenState q={q}>{(d) => <Preview key={`${d.content.election.id}-${d.college_id}`} d={d} view={view} />}</ScreenState>}
    </div>
  );
}

function Preview({ d, view }: { d: BallotPreview; view: 'voter' | 'all' }) {
  const [i, setI] = useState(0);
  const [picker, setPicker] = useState(false);
  const { election, positions } = d.content;
  const current = d.elections.find((e) => e.id === election.id);
  const idx = Math.min(i, Math.max(0, positions.length - 1));
  const entry = positions[idx];
  const canReadiness = !!getMyPermissions().grants.voting?.includes('manage');
  const universityWide = !!current && !current.scope_college_id;
  const collegeName = d.colleges.find((c) => c.id === d.college_id)?.name;
  const go = (n: number) => { setI(n); setPicker(false); window.scrollTo(0, 0); };

  const selects = (
    <div className="flex flex-col gap-3">
      <SelectField label="Election" value={election.id} onChange={(e) => navigate(`/console/voting/preview/${e.target.value}${view === 'all' ? '?view=all' : ''}`)}>
        {d.elections.map((e) => <option key={e.id} value={e.id}>{e.scope_college_id ? e.short_name : `${e.short_name} (university-wide)`}</option>)}
      </SelectField>
      {universityWide
        ? <SelectField label="Voter's college" value={d.college_id} onChange={(e) => setQuery({ college: e.target.value })} helper="Only the College Councilor race changes.">
            {d.colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </SelectField>
        : <p className="text-[14px] text-ink-3">Only voters of this college see this ballot.</p>}
    </div>
  );
  const list = (
    <nav aria-label="Positions on this ballot">
      <ol>
        {positions.map((p, n) => (
          <li key={p.position.id}>
            <button type="button" aria-current={n === idx ? 'step' : undefined} onClick={() => go(n)}
              className={cn('press flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-1.5 text-left text-[15px]', n === idx ? 'bg-green-light font-bold text-green-dark' : 'font-medium text-ink-2 hover:bg-field')}>
              <span className={cn('tabular w-5 shrink-0 text-[13px]', n === idx ? 'text-green-dark' : 'text-ink-3')}>{n + 1}</span>
              <span className="min-w-0">{p.position.name}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );

  const status = (
    <p className="mb-3 text-[15px] text-ink-2">
      <strong className="text-ink">Preview only: nothing can be chosen or sent.</strong>{' '}
      {d.locked ? 'The ballot is locked.' : 'The ballot is not locked yet.'}{' '}
      {canReadiness && <Link to="/console/voting/readiness" className="font-bold text-green underline underline-offset-2">Back to readiness</Link>}
    </p>
  );

  return (
    <div>
      {view === 'all'
        ? <PageHeader eyebrow="Voting · Ballot preview" title="All names" className="mb-2!" />
        : <p className="mb-1 text-[14px] font-semibold text-ink-3-grey">Voting · Ballot preview</p>}
      {status}
      <Tabs label="Preview view" value={view} onChange={(v) => setQuery({ view: v === 'all' ? 'all' : null })}
        tabs={[{ value: 'voter', label: 'As voters see it' }, { value: 'all', label: 'All names' }]} />

      {!entry ? (
        <>
          <div className="mb-3 max-w-sm">{selects}</div>
          <Tile>{view === 'voter' && <h1 tabIndex={-1} className="sr-only">Ballot preview</h1>}<EmptyState title="This ballot has no positions yet" body="Add positions in the election setup." /></Tile>
        </>
      ) : (
        <div className="lg:grid lg:grid-cols-[272px_minmax(0,1fr)] lg:items-start lg:gap-6">
          <aside className="hidden flex-col gap-3 rounded-tile bg-tile p-3 lg:sticky lg:top-4 lg:flex lg:max-h-[calc(100dvh-32px)] lg:overflow-y-auto">
            {selects}
            {view === 'voter' && <div className="border-t border-hairline pt-2">{list}</div>}
          </aside>
          <button type="button" aria-haspopup="dialog" onClick={() => setPicker(true)}
            className="press mb-4 flex min-h-14 w-full items-center justify-between gap-3 rounded-input bg-tile px-4 py-2 text-left lg:hidden">
            <span className="min-w-0">
              <span className="block text-[12px] font-semibold text-ink-3">{current?.short_name ?? election.short_name}{universityWide ? ` · voter from ${collegeName}` : ''}</span>
              <span className="block text-[16px] font-bold text-ink">{view === 'voter' ? entry.position.name : `All ${positions.length} positions`}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 text-[14px] font-bold text-green">Change<ChevronDown className="size-4" aria-hidden /></span>
          </button>

          <div className="min-w-0 [&_[data-mode=preview]]:mx-0">
            {view === 'voter' ? (
              <PositionStep mode="preview" election={{ id: election.id, name: election.name, short_name: election.short_name }} entry={entry} index={idx} total={positions.length}
                value={undefined} onChange={() => {}} onBack={() => go(idx - 1)} hideBack={idx === 0} onNext={() => go(idx === positions.length - 1 ? 0 : idx + 1)}
                nextLabel={idx === positions.length - 1 ? 'Back to the first position' : 'Next position'} />
            ) : <AllNames d={d} />}
          </div>
        </div>
      )}

      <Dialog open={picker} onClose={() => setPicker(false)} title="Change the preview">
        {selects}
        {view === 'voter' && <div className="mt-3 border-t border-hairline pt-2">{list}</div>}
      </Dialog>
    </div>
  );
}

/** Every position and name in ballot order, for checking spelling and parties before the lock. */
function AllNames({ d }: { d: BallotPreview }) {
  const { election, positions } = d.content;
  const note = (text: string): ReactNode => <p className="mt-1 text-[15px] text-ink-3">{text}</p>;
  return (
    <>
      <p className="mb-3 text-[14px] text-ink-3-grey">{election.name} · {positions.length} positions · names alphabetical by surname, as voters see them</p>
      <ol className="grid gap-x-8 rounded-tile bg-tile px-5 py-2 xl:grid-cols-2">
        {positions.map((p, n) => (
          <li key={p.position.id} className="border-b border-hairline py-3 last:border-b-0 xl:[&:nth-child(odd):nth-last-child(2)]:border-b-0">
            <h2 className="text-[16px] font-extrabold text-ink">{n + 1}. {p.position.name}</h2>
            <p className="text-[13px] text-ink-3">{p.position.kind === 'question' ? 'Yes or No question' : p.position.seats === 1 ? 'Vote for 1' : `Vote for up to ${p.position.seats}`}</p>
            {p.position.kind === 'question' ? note(p.position.question_text ?? '') : p.candidates.length ? (
              <ul className="mt-1">
                {p.candidates.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-3 py-1">
                    <span className="text-[16px] font-semibold text-ink">{c.name}{c.status_notice && <span className="ml-2 text-[13px] font-bold text-danger-fg">{c.status_notice === 'withdrawn' ? 'Withdrew' : 'Disqualified'}</span>}</span>
                    <PartyTag party={partyKey(c.party_id)} name={c.party_name} className="text-[14px] text-ink-2" />
                  </li>
                ))}
              </ul>
            ) : note('No candidates yet.')}
          </li>
        ))}
      </ol>
    </>
  );
}

// PUB-05 · Elections list · /elections · P2. This year's elections and past ones. API: listElections, getMyStatus.
// One row per election: name, who can vote, how, and one state word.
import { Pill, PageHeader, Tile, type PillTone } from '@/components/ui';
import { EmptyState, ScreenState } from '@/components/patterns';
import { GroupTitle } from '@/components/patterns/public';
import { ChevronRight, Vote } from 'lucide-react';
import { useApi } from '@/lib/useApi';
import { getMyStatus, listElections, useSession } from '@/mock/api';
import { Link } from '@/lib/router';
import { PHASE_LABEL, type Election } from '@/data/types';

export function whoCanVote(e: Election, collegeName?: string): string {
  if (e.scope_college_id) return `Enrolled undergraduate students of ${collegeName ?? 'the college'}`;
  return 'All enrolled undergraduate students';
}
export function phaseTone(p: Election['phase']): PillTone { return p === 'archived' ? 'closed' : p === 'voting' ? 'ready' : p === 'results' ? 'ready' : 'review'; }
export function modeLabel(e: Election): string { return e.mode === 'paper' ? 'Paper-supported' : 'Online and on-site'; }

function Row({ e, mine }: { e: Election; mine: boolean }) {
  return (
    <li>
      <Link to={`/elections/${e.id}`} className="press flex items-center gap-3 rounded-xl py-3.5">
        <span className="min-w-0 flex-1">
          <h3 className="text-[17px] leading-6 font-extrabold tracking-[-0.01em] text-ink">{e.name}</h3>
          <span className="block text-[14px] text-ink-3">{whoCanVote(e, e.scope_college_id ? `College ${e.scope_college_id.slice(-1).toUpperCase()}` : undefined)} · {modeLabel(e)}</span>
          {mine && <span className="mt-0.5 block text-[14px] font-bold text-green">You vote in this election</span>}
          <Pill tone={phaseTone(e.phase)} className="mt-1.5">{e.phase === 'archived' ? 'Archived' : PHASE_LABEL[e.phase]}</Pill>
        </span>
        <ChevronRight className="size-5 shrink-0 text-ink-4" aria-hidden />
      </Link>
    </li>
  );
}

export default function Elections() {
  const q = useApi(() => listElections(), []);
  const { is_student } = useSession();
  // Visitors get a 403 here, which simply leaves the "You vote in this election" line off.
  const me = useApi(() => getMyStatus(), [is_student]);
  const mine = new Set(is_student && me.data?.voter ? me.data.ballots.map((x) => x.id) : []);
  return (
    <div data-screen="PUB-05">
      <PageHeader eyebrow="General Elections 2027" title="Elections" sub="Open an election to see its positions, who can vote and the dates." />
      <ScreenState q={q} empty={(d) => d.length === 0} emptyView={<Tile><EmptyState icon={<Vote />} title="No elections yet" body="ELECOM lists each election here once it is announced." /></Tile>}>
        {(es) => {
          const current = es.filter((e) => e.phase !== 'archived');
          const past = es.filter((e) => e.phase === 'archived');
          return (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start lg:gap-4">
              {current.length > 0 && (
                <Tile className="lg:col-span-7">
                  <GroupTitle>This year</GroupTitle>
                  <ul className="divide-y divide-hairline">{current.map((e) => <Row key={e.id} e={e} mine={mine.has(e.id)} />)}</ul>
                </Tile>
              )}
              {past.length > 0 && (
                <Tile className="lg:col-span-5">
                  <GroupTitle>Past elections</GroupTitle>
                  <ul className="divide-y divide-hairline">{past.map((e) => <Row key={e.id} e={e} mine={false} />)}</ul>
                </Tile>
              )}
            </div>
          );
        }}
      </ScreenState>
    </div>
  );
}

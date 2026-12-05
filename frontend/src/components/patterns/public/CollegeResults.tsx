// Results by college (PUB-12). Only positions whose results carry a college breakdown are offered.
// A college with fewer than 10 ballots is never broken down, in the grid or in the table (domain rules §9).
import { useState } from 'react';
import { PARTY_STYLE, Segmented, Tile, partyKey } from '@/components/ui';
import { SimpleTable } from '@/components/patterns';
import { fmtNumber } from '@/lib/format';
import type { CandidateCard } from '@/mock/api';
import type { College, Position, PositionResult } from '@/data/types';
import { GroupTitle } from './PublicBits';
import { candName } from './ResultBits';

const BLANK = '#AEAEB2';
const MIN_BALLOTS = 10;
const HIDDEN = 'Hidden: fewer than 10 ballots';

export function CollegeResults({ races, colleges, candidates, className }: { races: Array<{ position: Position; pr: PositionResult }>; colleges: College[]; candidates: CandidateCard[]; className?: string }) {
  const [pos, setPos] = useState(races[0]?.pr.position_id ?? '');
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const race = races.find((r) => r.pr.position_id === pos) ?? races[0];
  if (!race) return null;
  const ids = race.pr.rows.map((r) => r.candidate_id as string);
  const color = (id: string) => { const c = candidates.find((x) => x.id === id); return c ? PARTY_STYLE[partyKey(c.party_id)].dot : '#14663C'; };
  const surname = (id: string) => candName(candidates, id).split(' ').pop()!;
  const rows = (race.pr.by_college ?? []).map((b) => {
    const votes = ids.map((id) => b.votes.find((v) => v.candidate_id === id)?.votes ?? 0);
    const total = votes.reduce((s, v) => s + v, b.blank_votes);
    const sorted = [...votes].sort((x, y) => y - x);
    const lead = sorted[0] === sorted[1] ? 'Even' : `${surname(ids[votes.indexOf(sorted[0])])} ahead by ${fmtNumber(sorted[0] - (sorted[1] ?? 0))}`;
    return { id: b.college_id, name: colleges.find((c) => c.id === b.college_id)?.name ?? 'College', votes, blank: b.blank_votes, total, lead, hidden: b.hidden || total < MIN_BALLOTS };
  });
  const shown = rows.filter((r) => !r.hidden);
  const firsts = ids.map((id, i) => ({ id, n: shown.filter((r) => r.votes[i] > Math.max(0, ...r.votes.filter((_, j) => j !== i))).length }));
  const summary = `${race.position.name}: ${firsts.map((f) => `${candName(candidates, f.id)} was ahead in ${f.n} of ${shown.length} colleges`).join('; ')}.`;
  const said = (r: (typeof rows)[number]) => `${ids.map((id, i) => `${candName(candidates, id)} ${fmtNumber(r.votes[i])}`).join(', ')}, left blank ${fmtNumber(r.blank)}`;
  return (
    <Tile className={className} data-testid="by-college">
      <GroupTitle>Results by college</GroupTitle>
      <p className="mt-1 text-[14px] text-ink-3">{summary}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {races.length > 1 ? <Segmented label="Position" value={race.pr.position_id} onChange={setPos} options={races.map((r) => ({ value: r.pr.position_id, label: r.position.name }))} /> : <p className="text-[15px] font-bold text-ink">{race.position.name}</p>}
        <Segmented label="Chart or table" value={view} onChange={setView} options={[{ value: 'chart', label: 'Chart' }, { value: 'table', label: 'Table' }]} />
      </div>
      {view === 'chart' ? (
        <>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold text-ink-2">
            {[...ids.map((id) => ({ key: id, label: candName(candidates, id), c: color(id) })), { key: 'blank', label: 'Left blank', c: BLANK }].map((l) => (
              <li key={l.key} className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: l.c }} aria-hidden />{l.label}</li>
            ))}
          </ul>
          <ul className="mt-2 grid grid-cols-1 gap-x-8 md:grid-cols-2">
            {rows.map((r) => (
              <li key={r.id} className="border-b border-hairline py-3">
                <p className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="text-[15px] font-bold text-ink">{r.name}</span><span className="tabular text-[13px] text-ink-3">{r.hidden ? HIDDEN : r.lead}</span></p>
                {!r.hidden && (
                  <>
                    <div className="mt-1.5 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
                      {r.votes.map((v, i) => <span key={ids[i]} style={{ width: `${(v / r.total) * 100}%`, background: color(ids[i]) }} />)}
                      <span style={{ width: `${(r.blank / r.total) * 100}%`, background: BLANK }} />
                    </div>
                    <p className="tabular mt-1 text-[13px] text-ink-3" aria-hidden>{[...r.votes, r.blank].map((v) => fmtNumber(v)).join(' · ')}</p>
                    <p className="sr-only">{said(r)}</p>
                  </>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <SimpleTable headers={['College', ...ids.map(surname), 'Left blank']} rows={rows.map((r) => [r.name, ...(r.hidden ? [...ids.map(() => 'Hidden'), 'Hidden'] : [...r.votes.map((v) => fmtNumber(v)), fmtNumber(r.blank)])])} />
          {rows.some((r) => r.hidden) && <p className="mt-2 text-[13px] text-ink-3">Hidden: fewer than {MIN_BALLOTS} ballots.</p>}
        </div>
      )}
    </Tile>
  );
}

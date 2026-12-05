// Candidate browsing (PUB-07): pick a position from one grouped list, read candidates side by side.
// Every candidate card has the same size, fields and number of platform points (equal treatment).
import { Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Dialog } from '@/components/patterns';
import { PARTY_STYLE, PartyTag, SelectField, partyKey } from '@/components/ui';
import { Link } from '@/lib/router';
import { cn } from '@/lib/format';
import type { College, Position } from '@/data/types';
import type { CandidateCard } from '@/mock/api';
import { ordinal } from './PublicBits';

export interface PositionNavProps {
  positions: Position[];
  colleges: College[];
  counts: Record<string, number>;
  current: string | undefined;
  /** signed-in student's college, so "their" councilor race is one tap away */
  myCollegeId?: string;
  /** a university-wide election splits councilors out by college */
  universityWide: boolean;
  onPick: (positionId: string) => void;
}

export function positionTitle(p: Position | undefined, colleges: College[], universityWide: boolean): string {
  if (!p) return '';
  if (universityWide && p.college_id) return `Councilor, ${colleges.find((c) => c.id === p.college_id)?.name ?? 'college'}`;
  return p.name;
}

function Row({ label, note, count, active, onClick }: { label: string; note?: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-current={active ? 'true' : undefined} onClick={onClick}
      className={cn('press flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 py-1.5 text-left text-[15px]', active ? 'bg-green-light font-bold text-green-dark' : 'font-medium text-ink-2 hover:bg-field')}>
      <span className="min-w-0">{label}{note && <span className={cn('block text-[12px] font-medium', active ? 'text-green-dark' : 'text-ink-3')}>{note}</span>}</span>
      <span className={cn('tabular shrink-0 text-[13px]', active ? 'text-green-dark' : 'text-ink-3')}><span className="sr-only">, </span>{count}<span className="sr-only"> candidates</span></span>
    </button>
  );
}

/** The grouped list of positions. Used in the desktop sidebar and in the phone sheet. */
export function PositionNav({ positions, colleges, counts, current, myCollegeId, universityWide, onPick }: PositionNavProps) {
  const main = universityWide ? positions.filter((p) => !p.college_id) : positions;
  const councilors = universityWide ? positions.filter((p) => p.college_id) : [];
  const mine = councilors.find((p) => p.college_id === myCollegeId);
  const cur = councilors.find((p) => p.id === current);
  const collegeName = (id: string | null) => colleges.find((c) => c.id === id)?.name ?? 'College';
  return (
    <nav aria-label="Positions">
      <h2 className="mb-1 px-3 text-[13px] font-semibold text-ink-3">{universityWide ? 'University officers' : 'Positions'}</h2>
      <ul>{main.map((p) => <li key={p.id}><Row label={p.name} count={counts[p.id] ?? 0} active={p.id === current} onClick={() => onPick(p.id)} /></li>)}</ul>
      {councilors.length > 0 && (
        <div className="mt-3 border-t border-hairline pt-3">
          <h2 className="mb-1 px-3 text-[13px] font-semibold text-ink-3">College councilors</h2>
          {mine && <Row label={collegeName(mine.college_id)} note="Your college" count={counts[mine.id] ?? 0} active={mine.id === current} onClick={() => onPick(mine.id)} />}
          <SelectField label={mine ? 'Another college' : 'Choose a college'} wrapClassName="mt-2 px-1" value={cur && cur.id !== mine?.id ? cur.id : ''}
            onChange={(e) => e.target.value && onPick(e.target.value)}>
            <option value="">Select…</option>
            {councilors.filter((p) => p.id !== mine?.id).map((p) => <option key={p.id} value={p.id}>{collegeName(p.college_id)}</option>)}
          </SelectField>
        </div>
      )}
    </nav>
  );
}

/** Phone and tablet: one control that shows where you are and opens the grouped list. */
export function PositionPicker(props: PositionNavProps) {
  const [open, setOpen] = useState(false);
  const p = props.positions.find((x) => x.id === props.current);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
        className="press flex min-h-14 w-full items-center justify-between gap-3 rounded-input bg-tile px-4 py-2 text-left">
        <span><span className="block text-[12px] font-semibold text-ink-3">Position</span><span className="block text-[17px] font-bold text-ink">{positionTitle(p, props.colleges, props.universityWide)}</span></span>
        <span className="flex items-center gap-1 text-[14px] font-bold text-green">Change<ChevronDown className="size-4" aria-hidden /></span>
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Choose a position">
        <PositionNav {...props} onPick={(id) => { setOpen(false); props.onPick(id); }} />
      </Dialog>
    </>
  );
}

/** Move to the neighbouring position without scrolling back up. */
export function PositionPager({ positions, colleges, current, universityWide, onPick }: Pick<PositionNavProps, 'positions' | 'colleges' | 'current' | 'universityWide' | 'onPick'>) {
  const i = positions.findIndex((p) => p.id === current);
  const prev = positions[i - 1], next = positions[i + 1];
  const go = (id: string) => { onPick(id); window.scrollTo({ top: 0 }); };
  const btn = 'press flex min-h-14 items-center gap-2 rounded-input bg-tile px-4 py-2 text-[15px] font-bold text-ink';
  return (
    <nav aria-label="Previous and next position" className="mt-4 flex flex-wrap justify-between gap-3">
      {prev ? <button type="button" className={cn(btn, 'text-left')} onClick={() => go(prev.id)}><ChevronLeft className="size-5 text-green" aria-hidden /><span><span className="block text-[12px] font-semibold text-ink-3">Previous</span>{positionTitle(prev, colleges, universityWide)}</span></button> : <span />}
      {next && <button type="button" className={cn(btn, 'ml-auto text-right')} onClick={() => go(next.id)}><span><span className="block text-[12px] font-semibold text-ink-3">Next</span>{positionTitle(next, colleges, universityWide)}</span><ChevronRight className="size-5 text-green" aria-hidden /></button>}
    </nav>
  );
}

const POINTS_SHOWN = 3;

export function CandidateEntry({ c, showPosition, compare }: { c: CandidateCard; showPosition?: string; compare?: { selected: boolean; disabledReason: string | null; onToggle: () => void } }) {
  const st = PARTY_STYLE[partyKey(c.party_id)];
  const more = c.platform_points.length - POINTS_SHOWN;
  const blocked = !!compare?.disabledReason && !compare.selected;
  return (
    <article aria-labelledby={`n-${c.id}`} className={cn('flex h-full flex-col rounded-card bg-tile p-4 md:p-5', compare?.selected && 'shadow-selected')}>
      <div className="flex items-center gap-4">
        <div aria-hidden className="flex size-[72px] shrink-0 items-center justify-center rounded-2xl text-[24px] font-extrabold" style={{ background: st.grad, color: st.ink }}>{c.initials}</div>
        <div className="min-w-0">
          <h3 id={`n-${c.id}`} className="text-[19px] leading-6 font-extrabold tracking-[-0.02em] text-ink">{c.name}</h3>
          <PartyTag party={partyKey(c.party_id)} name={c.party?.name ?? 'Independent'} className="text-[14px] font-semibold text-ink-2" />
          <p className="text-[14px] text-ink-3">{showPosition ? `${showPosition} · ` : ''}{c.college?.name} · {ordinal(c.year_level)} year</p>
        </div>
      </div>
      {c.status_notice && <p className="mt-3 text-[14px] font-bold text-danger-fg">{c.status_notice === 'withdrawn' ? 'This candidate has withdrawn.' : 'This candidate was disqualified.'}</p>}
      <h4 className="mt-4 text-[13px] font-semibold text-ink-3">Platform</h4>
      <ul className="mt-1 mb-3 list-disc space-y-1 pl-5 text-[15px] leading-[21px] text-ink-2">
        {c.platform_points.slice(0, POINTS_SHOWN).map((x) => <li key={x}><span className="line-clamp-2">{x}</span></li>)}
      </ul>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 border-t border-hairline pt-2">
        <Link to={`/candidates/${c.id}`} className="inline-flex min-h-11 items-center gap-1 text-[15px] font-bold text-green">
          Full profile<span className="sr-only"> of {c.name}</span>{more > 0 && <span className="font-medium text-ink-3">({more} more)</span>}<ChevronRight className="size-4" aria-hidden />
        </Link>
        {compare && (
          <button type="button" aria-pressed={compare.selected} disabled={blocked} title={blocked ? compare.disabledReason! : undefined} onClick={compare.onToggle}
            className={cn('press inline-flex min-h-11 items-center gap-2 text-[14px] font-semibold', blocked ? 'text-ink-4' : 'text-ink-2')}>
            <span aria-hidden className={cn('flex size-5 items-center justify-center rounded-md', compare.selected ? 'bg-green text-white' : 'shadow-[inset_0_0_0_2px_var(--color-ink-4)]')}>{compare.selected && <Check className="size-3.5 stroke-3" />}</span>
            Compare<span className="sr-only"> {c.name}</span>
          </button>
        )}
      </div>
    </article>
  );
}

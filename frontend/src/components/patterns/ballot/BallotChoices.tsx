// The choices on one ballot position: candidate, Yes/No answer and "Leave blank".
// Equal treatment: every candidate card has the same size and strength, and nothing is faded out.
// Shape tells the rule: circle = choose one, square = choose several.
// DOM note for the kiosk: the choice button comes first in each card, and the blank card keeps `border-dashed`.
import { Check } from 'lucide-react';
import { Avatar, PartyTag, partyKey } from '@/components/ui';
import { cn } from '@/lib/format';
import type { BallotCandidateView } from './ballot.types';

function Mark({ multi, selected, locked, large }: { multi?: boolean; selected: boolean; locked?: boolean; large?: boolean }) {
  return (
    <span aria-hidden className={cn('flex shrink-0 items-center justify-center', multi ? 'rounded-lg' : 'rounded-full', large ? 'size-9' : 'size-7',
      selected ? 'animate-pop bg-green text-white' : locked ? 'border-2 border-dashed border-ink-4' : 'shadow-[inset_0_0_0_2px_var(--color-ink-4)]')}>
      {selected && <Check className={large ? 'size-5 stroke-3' : 'size-4 stroke-3'} />}
    </span>
  );
}

const card = 'press flex w-full scroll-mb-44 scroll-mt-4 rounded-card bg-tile text-left transition-shadow';

export function CandidateChoice({ candidate: c, selected, locked, multi, large, onToggle, onPlatform }: {
  candidate: BallotCandidateView; selected: boolean; locked?: boolean; multi?: boolean; large?: boolean; onToggle: () => void;
  /** omit to hide the platform link (read-only preview) */
  onPlatform?: () => void;
}) {
  const platform = onPlatform && c.platform_points.length > 0;
  const blocked = !!locked && !selected;
  return (
    <div className="relative">
      <button type="button" data-choice role={multi ? 'checkbox' : 'radio'} aria-checked={selected} aria-disabled={blocked || undefined} onClick={onToggle}
        className={cn(card, 'items-start gap-3.5 p-3', large && 'p-4', platform && (large ? 'pb-14' : 'pb-12'), selected && 'shadow-selected')}>
        <Avatar initials={c.initials} party={partyKey(c.party_id)} shape="photo" size={large ? 72 : 56} />
        <span className="min-w-0 flex-1 pt-0.5">
          <span className={cn('block font-bold break-words', large ? 'text-[1.375rem] leading-7' : 'text-[1.0625rem] leading-[1.375rem]', blocked ? 'text-ink-3' : 'text-ink')}>{c.name}</span>
          <PartyTag party={partyKey(c.party_id)} name={c.party_name} className={large ? 'text-[1.0625rem]' : 'text-[0.875rem]'} />
          {c.status_notice && (
            <span className="mt-0.5 block text-[0.875rem] font-bold text-danger-fg">
              {c.status_notice === 'withdrawn' ? 'Withdrew. Votes for this name are not counted.' : 'Disqualified. Votes for this name are not counted.'}
            </span>
          )}
        </span>
        <span className="self-center"><Mark multi={multi} selected={selected} locked={blocked} large={large} /></span>
      </button>
      {platform && (
        <button type="button" onClick={onPlatform} aria-label={`View platform of ${c.name}`}
          className={cn('absolute bottom-0.5 inline-flex min-h-11 items-center rounded-lg font-bold text-green underline-offset-4 hover:underline', large ? 'left-[104px] text-[1.0625rem]' : 'left-[82px] text-[0.875rem]')}>
          View platform
        </button>
      )}
    </div>
  );
}

export function AnswerChoice({ label, selected, onToggle, large }: { label: string; selected: boolean; onToggle: () => void; large?: boolean }) {
  return (
    <button type="button" data-choice role="radio" aria-checked={selected} onClick={onToggle}
      className={cn(card, 'min-h-16 items-center justify-between gap-3 p-4', large && 'p-6', selected && 'shadow-selected')}>
      <span className={cn('font-extrabold text-ink', large ? 'text-[1.75rem]' : 'text-[1.25rem]')}>{label}</span>
      <Mark selected={selected} large={large} />
    </button>
  );
}

export function BlankChoice({ selected, onToggle, multi, large, question }: { selected: boolean; onToggle: () => void; multi?: boolean; large?: boolean; question?: boolean }) {
  return (
    <button type="button" data-choice role={multi ? 'checkbox' : 'radio'} aria-checked={selected} onClick={onToggle}
      className={cn('press flex w-full scroll-mb-44 items-center justify-between gap-3 rounded-card border-2 border-dashed border-ink-4 px-3 py-3 text-left',
        selected && 'border-solid border-green bg-green-light', large && 'p-5')}>
      <span>
        <span className={cn('block font-bold text-ink', large ? 'text-[1.375rem]' : 'text-[1rem]')}>Leave blank</span>
        <span className={cn('block text-ink-2', large ? 'text-[1.0625rem]' : 'text-[0.8125rem]')}>{question ? 'Give no answer to this question.' : 'Choose no one for this position.'}</span>
      </span>
      <Mark multi={multi} selected={selected} large={large} />
    </button>
  );
}

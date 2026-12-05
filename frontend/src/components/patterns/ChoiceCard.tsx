// Ballot choice card (DEC-26/27): photo placeholder, name, party dot + name, round indicator.
// Selected = green ring + check pops in. Locked (max reached) = 45% opacity. "Leave blank" = dashed card.
import { Check } from 'lucide-react';
import { Avatar, PartyTag, type PartyKey } from '@/components/ui/Avatar';
import { cn } from '@/lib/format';

export function ChoiceCard({ name, initials, party, partyName, selected, locked, onToggle, multi, large, sub }: {
  name: string; initials: string; party: PartyKey; partyName?: string; selected: boolean; locked?: boolean; onToggle: () => void; multi?: boolean; large?: boolean; sub?: string;
}) {
  return (
    <button type="button" role={multi ? 'checkbox' : 'radio'} aria-checked={selected} aria-disabled={locked && !selected ? true : undefined}
      onClick={() => { if (!locked || selected) onToggle(); }}
      className={cn('press flex w-full items-center gap-3.5 rounded-[22px] bg-tile p-3 text-left transition-[box-shadow,opacity]',
        large && 'p-4', selected && 'shadow-selected', locked && !selected && 'opacity-45')}>
      <Avatar initials={initials} party={party} shape="photo" size={large ? 72 : 56} />
      <span className="min-w-0 flex-1">
        <span className={cn('block font-bold text-ink', large ? 'text-[20px]' : 'text-[17px]')}>{name}</span>
        <PartyTag party={party} name={partyName} className={large ? 'text-[16px]' : undefined} />
        {sub && <span className="block text-[13px] text-ink-3">{sub}</span>}
      </span>
      <span aria-hidden className={cn('flex shrink-0 items-center justify-center rounded-full', large ? 'size-9' : 'size-7', selected ? 'animate-pop bg-green text-white' : 'shadow-[inset_0_0_0_2px_#C7C7CC]')}>
        {selected && <Check className={large ? 'size-5 stroke-3' : 'size-4 stroke-3'} />}
      </span>
    </button>
  );
}

export function BlankCard({ selected, onToggle, large, locked }: { selected: boolean; onToggle: () => void; large?: boolean; locked?: boolean }) {
  return (
    <button type="button" role="radio" aria-checked={selected} onClick={() => { if (!locked || selected) onToggle(); }}
      className={cn('press flex w-full items-center justify-between gap-3 rounded-[22px] border-2 border-dashed border-[#C7C7CC] p-4 text-left',
        selected && 'border-solid border-green bg-green-light', locked && !selected && 'opacity-45', large && 'p-5')}>
      <span>
        <span className={cn('block font-bold text-ink', large ? 'text-[20px]' : 'text-[16px]')}>Leave blank</span>
        <span className="block text-[13px] text-ink-3">Skip this position. You can still change it on the review screen.</span>
      </span>
      <span aria-hidden className={cn('flex size-7 shrink-0 items-center justify-center rounded-full', selected ? 'bg-green text-white' : 'shadow-[inset_0_0_0_2px_#C7C7CC]')}>
        {selected && <Check className="size-4 stroke-3" />}
      </span>
    </button>
  );
}

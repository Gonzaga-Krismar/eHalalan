import { cn } from '@/lib/format';

export type PartyKey = 'alpha' | 'beta' | 'gamma' | 'ind' | 'neutral';
export const PARTY_STYLE: Record<PartyKey, { dot: string; grad: string; ink: string; name: string }> = {
  alpha: { dot: '#14663C', grad: 'linear-gradient(150deg,#DDEFE3,#BFDDCA)', ink: '#2C6B47', name: 'Party Alpha' },
  beta: { dot: '#1F4F8A', grad: 'linear-gradient(150deg,#E2EAF6,#C6D5EC)', ink: '#2D5A91', name: 'Party Beta' },
  gamma: { dot: '#7A3E9D', grad: 'linear-gradient(150deg,#EFE4F6,#DCC7EC)', ink: '#5E2F7A', name: 'Party Gamma' },
  ind: { dot: '#B07A00', grad: 'linear-gradient(150deg,#F8EDD2,#EED9A6)', ink: '#7A5200', name: 'Independent' },
  neutral: { dot: '#14663C', grad: 'linear-gradient(150deg,#E6F2EA,#CFE6D8)', ink: '#0D4A2B', name: '' },
};

/** party_id "pty-alpha" → "alpha"; null → "ind" */
export function partyKey(partyId: string | null | undefined): PartyKey {
  if (!partyId) return 'ind';
  const k = partyId.replace('pty-', '');
  return (['alpha', 'beta', 'gamma'].includes(k) ? k : 'ind') as PartyKey;
}

/** Circle (or rounded-square photo placeholder) with party gradient + initials. */
export function Avatar({ initials, party = 'neutral', size = 44, shape = 'circle', className }: { initials: string; party?: PartyKey; size?: number; shape?: 'circle' | 'photo'; className?: string }) {
  const s = PARTY_STYLE[party];
  return (
    <span aria-hidden className={cn('inline-flex shrink-0 items-center justify-center font-extrabold', shape === 'circle' ? 'rounded-full' : 'rounded-[16px]', className)}
      style={{ width: size, height: size, background: s.grad, color: s.ink, fontSize: Math.round(size * 0.36) }}>
      {initials}
    </span>
  );
}

/** Party dot + name (colour is never shown without the name). */
export function PartyTag({ party, name, className }: { party: PartyKey; name?: string; className?: string }) {
  const s = PARTY_STYLE[party];
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[13px] text-ink-3', className)}>
      <span aria-hidden className="size-2 rounded-full" style={{ background: s.dot }} />{name ?? s.name}
    </span>
  );
}

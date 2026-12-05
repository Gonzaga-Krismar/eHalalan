// Small pictures of what the student will actually see at each step (dual coding,
// recognition rather than recall). They are previews, not controls, so they are hidden
// from screen readers: the step title and sentence carry the same information.
import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/format';

function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div aria-hidden className={cn('relative flex h-[148px] w-full flex-col justify-center gap-2 rounded-input bg-field p-3.5 pt-6 text-ink select-none', className)}>
      {/* Says plainly that this is a picture of a screen, not controls to use here. */}
      <span className="absolute top-1.5 right-3 text-[11px] font-semibold text-ink-3">Example</span>
      {children}
    </div>
  );
}
const Label = ({ children }: { children: ReactNode }) => <span className="text-[11px] font-semibold text-ink-3">{children}</span>;
const Box = ({ children }: { children: ReactNode }) => <span className="rounded-lg bg-tile px-2.5 py-1.5 text-[13px] font-bold tracking-wide">{children}</span>;
const Press = ({ children }: { children: ReactNode }) => <span className="rounded-md bg-green-light py-1.5 text-center text-[12px] font-bold text-green-dark">{children}</span>;
const Line = ({ w }: { w: string }) => <span className="h-2 rounded-full bg-ink-4/40" style={{ width: w }} />;

export function IdPreview() {
  return <Screen><Label>Student ID</Label><Box>00-0-00000</Box><Press>Send me a code</Press></Screen>;
}

const QR = ['1110111', '1010101', '1110111', '0001000', '1110101', '1010010', '1110111'];
export function QrPreview() {
  return (
    <Screen className="flex-row items-center justify-center gap-4">
      <svg viewBox="-1 -1 9 9" className="size-[84px] rounded-lg bg-white">
        {QR.flatMap((row, y) => [...row].map((on, x) => (on === '1' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#1d1d1f" /> : null)))}
      </svg>
      <span className="flex flex-col gap-1.5"><Label>Show this</Label><Box>+ CMU ID</Box></span>
    </Screen>
  );
}

export function BallotPreview() {
  return (
    <Screen>
      <Label>President · choose 1</Label>
      {[true, false].map((on) => (
        <span key={String(on)} className={cn('flex items-center justify-between rounded-lg bg-tile px-2.5 py-2', on && 'shadow-[inset_0_0_0_2px_var(--color-green)]')}>
          <span className="flex w-full items-center gap-2"><span className="size-4 rounded-full bg-ink-4/40" /><Line w={on ? '55%' : '45%'} /></span>
          <span className={cn('flex size-4 shrink-0 items-center justify-center rounded-full', on ? 'bg-green text-white' : 'shadow-[inset_0_0_0_1.5px_var(--color-ink-4)]')}>{on && <Check className="size-3 stroke-3" />}</span>
        </span>
      ))}
      <span className="text-center text-[11px] font-semibold text-ink-3">or Leave blank</span>
    </Screen>
  );
}

export function RecordedPreview() {
  return (
    <Screen className="items-center text-center">
      <Check className="size-8 stroke-[2.6] text-green" />
      <span className="text-[14px] font-extrabold">Recorded</span>
      <Label>Your reference number</Label>
    </Screen>
  );
}

export function CodePreview() {
  return (
    <Screen className="items-center text-center">
      <Label>Your one-time code</Label>
      <span className="text-[26px] font-extrabold tracking-[0.12em]">••• •••</span>
      <Label>Works once, for 15 minutes</Label>
    </Screen>
  );
}

export function KioskPreview() {
  return <Screen><Label>At the kiosk, type</Label><Box>Student ID</Box><Box>One-time code</Box></Screen>;
}

/** Line drawings that tell the two ways of voting apart at a glance. */
export function PhoneArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="12" y="3" width="24" height="42" rx="5" />
      <path d="M21 39h6M18 22l4.5 4.5L31 18" />
    </svg>
  );
}
export function BoothArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 18 24 5l20 13M8 18v26M40 18v26M3 44h42" />
      <rect x="16" y="22" width="16" height="11" rx="2" />
      <path d="M24 33v5M19 38h10" />
    </svg>
  );
}

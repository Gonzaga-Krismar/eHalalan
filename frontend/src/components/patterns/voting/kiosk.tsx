// Shared kiosk frame (POL-03, POL-04): header with the reading aids, step words, cards and messages.
// The kiosk is always high contrast and light (KioskLayout). Canvas and tiles are both white there,
// so cards and controls carry a visible edge. Nothing here links away.
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { PauseCircle, Volume2, VolumeX, WifiOff } from 'lucide-react';
import { LogoMark } from '@/components/ui';
import { useToast } from '@/components/patterns';
import { DemoStrip } from '@/layouts/DemoStrip';
import { cn } from '@/lib/format';
import { ballotMemory } from '@/components/patterns/ballot';
import type { KioskState } from '@/mock/api';

const SIZES = [{ label: 'A', zoom: 1, name: 'Normal text' }, { label: 'A+', zoom: 1.15, name: 'Larger text' }, { label: 'A++', zoom: 1.3, name: 'Largest text' }];
let size = 0;
const listeners = new Set<() => void>();
const setSize = (n: number) => { size = n; listeners.forEach((l) => l()); };
const useSize = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => size);

export const kioskMemoryKey = (electionId: string) => `kiosk:${electionId}`;

/** Forget everything about the voter at this kiosk: choices and screen settings. */
export function forgetKioskVoter(electionIds: string[]) {
  electionIds.forEach((id) => ballotMemory.clear(kioskMemoryKey(id)));
  setSize(0);
  window.speechSynthesis?.cancel();
}

export function KioskFrame({ k, children }: { k: KioskState | undefined; children: ReactNode }) {
  const s = useSize();
  return (
    <>
      <div className="absolute inset-x-0 top-0"><DemoStrip /></div>
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b-2 border-[#D1D1D6] pb-3">
        <div className="flex items-center gap-3">
          <LogoMark size={44} />
          <div className="leading-tight">
            <p className="text-[20px] font-extrabold tracking-[-0.02em] text-ink">On-site voting</p>
            <p role="status" className="text-[15px] text-ink-2">
              {k ? <>{k.place} · {k.kiosk}{!k.connected && <span className="ml-1 inline-flex items-center gap-1 font-bold text-danger-fg"><WifiOff className="size-4" aria-hidden />Offline</span>}<span className="sr-only">{k.connected ? ', connected' : ''}</span></> : 'Kiosk'}
            </p>
          </div>
        </div>
        <ReadingAids size={s} />
      </header>
      <div className="pt-5" style={{ zoom: SIZES[s].zoom }}>{children}</div>
    </>
  );
}

/** Always at the top, in the same place, so someone who needs them finds them before reading. High contrast is always on. */
function ReadingAids({ size: s }: { size: number }) {
  const toast = useToast();
  const [reading, setReading] = useState(false);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  const read = () => {
    const synth = window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') { toast({ title: "This device can't read aloud", body: 'Ask the officer for assisted voting.', tone: 'info' }); return; }
    if (reading) { synth.cancel(); setReading(false); return; }
    const main = document.getElementById('main');
    const text = (main?.querySelector<HTMLElement>('[data-read]') ?? main)?.innerText ?? '';
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-PH';
    u.onend = () => setReading(false);
    synth.cancel(); synth.speak(u); setReading(true);
  };
  const edge = 'press inline-flex h-14 items-center justify-center border-2 border-[#8E8E93] font-bold';
  return (
    <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end" role="group" aria-label="Reading help">
      <div role="group" aria-label="Text size" className="flex">
        {SIZES.map((x, i) => (
          <button key={x.label} type="button" aria-pressed={s === i} aria-label={x.name} onClick={() => setSize(i)}
            className={cn(edge, 'min-w-14 px-2 first:rounded-l-2xl last:rounded-r-2xl not-first:-ml-0.5', s === i ? 'relative border-green bg-green text-white' : 'bg-tile text-ink')}
            style={{ fontSize: 16 + i * 3 }}>
            {x.label}
          </button>
        ))}
      </div>
      <button type="button" aria-pressed={reading} onClick={read} className={cn(edge, 'gap-2 rounded-2xl bg-tile px-4 text-[16px] text-ink')}>
        {reading ? <VolumeX className="size-6 text-green" aria-hidden /> : <Volume2 className="size-6 text-green" aria-hidden />}{reading ? 'Stop reading' : 'Read aloud'}
      </button>
    </div>
  );
}

const STEPS = ['Sign in', 'Choose', 'Submit'];
/** Where the voter is in the whole visit. Words and numbers only. */
export function KioskSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol aria-label="Steps" className="grid grid-cols-3 gap-2">
      {STEPS.map((name, i) => (
        <li key={name} aria-current={current === i + 1 ? 'step' : undefined}
          className={cn('border-t-4 pt-1.5 text-center text-[15px] leading-5', current === i + 1 ? 'border-green font-extrabold text-ink' : 'border-[#D1D1D6] font-semibold text-ink-3')}>
          {i + 1}. {name}
        </li>
      ))}
    </ol>
  );
}

export function KioskCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div data-read className={cn('mx-auto flex w-full max-w-[640px] flex-col gap-5 rounded-[32px] border-2 border-[#C7C7CC] bg-tile p-4 sm:p-6 md:p-8', className)}>{children}</div>;
}

/** Visible edges for the shared ballot pieces on the white kiosk screen. */
export const kioskEdges = {
  position: '[&_[data-mode=kiosk]_button[aria-checked=false]:not(.border-dashed)]:ring-2 [&_[data-mode=kiosk]_button[aria-checked=false]:not(.border-dashed)]:ring-[#8E8E93]',
  review: '[&_ul]:border-2 [&_ul]:border-[#C7C7CC]',
  status: '[&>[aria-live=polite]]:border-2 [&>[aria-live=polite]]:border-[#C7C7CC]',
};

export const kioskTitle = 'text-center text-[32px] leading-[36px] font-extrabold tracking-[-0.035em] text-ink outline-none md:text-[40px] md:leading-[44px]';

export function KioskMessage({ icon, title, children, action }: { icon?: ReactNode; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <KioskCard className="items-center text-center">
      <span aria-hidden className="text-green [&>svg]:size-14 [&>svg]:stroke-[1.5]">{icon ?? <PauseCircle />}</span>
      <h1 tabIndex={-1} className={kioskTitle}>{title}</h1>
      <div className="text-[20px] leading-7 text-ink-2" role="status">{children}</div>
      {action}
    </KioskCard>
  );
}

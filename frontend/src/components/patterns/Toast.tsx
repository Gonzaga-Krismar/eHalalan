// White toasts (never black). Top-centre on desktop. On phones: at the top, moving to a free spot whenever it
// would cover a main (green) button, also after scrolling. Optional Undo with a 10 s bar.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { CircleAlert, CircleCheck, Info } from 'lucide-react';
import { cn } from '@/lib/format';

export interface ToastInput { title: string; body?: string; tone?: 'success' | 'error' | 'info'; undo?: { onUndo: () => void; seconds?: number; label?: string }; duration?: number }
interface ToastItem extends ToastInput { id: number }

const Ctx = createContext<(t: ToastInput) => void>(() => {});
export function useToast() { return useContext(Ctx); }

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const idRef = useRef(0);
  const push = useCallback((t: ToastInput) => {
    const id = ++idRef.current;
    setItems((xs) => [...xs.slice(-2), { ...t, id }]);
  }, []);
  const remove = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), []);
  const box = useRef<HTMLDivElement>(null);
  const top = usePhoneSpot(box, items.length);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div ref={box} aria-live="polite" style={top === null ? undefined : { top }} className="pointer-events-none fixed inset-x-0 top-2 z-[60] flex flex-col items-center gap-2 px-4 md:top-5">
        {items.map((t) => <ToastView key={t.id} t={t} onDone={() => remove(t.id)} />)}
      </div>
    </Ctx.Provider>
  );
}

const MAIN = '.main-action, button.bg-green, a.bg-green';
const GAP = 8;
/** Room kept free at the bottom of a phone for the navigation pill. */
const NAV = 100;

/** Phone only: a vertical position where the messages cover no main button. null = use the CSS position. */
function usePhoneSpot(box: RefObject<HTMLDivElement | null>, count: number): number | null {
  const [top, setTop] = useState<number | null>(null);
  useEffect(() => {
    if (!count) { setTop(null); return; }
    const place = () => {
      const el = box.current;
      if (!el || window.innerWidth >= 768) { setTop(null); return; }
      const h = el.offsetHeight;
      const mains = [...document.querySelectorAll<HTMLElement>(MAIN)].filter((b) => !el.contains(b)).map((b) => b.getBoundingClientRect()).filter((r) => r.width && r.height);
      const free = (y: number) => y >= 0 && y + h <= window.innerHeight && !mains.some((r) => r.top < y + h && r.bottom > y);
      const spots = [GAP, window.innerHeight - NAV - h, ...mains.flatMap((r) => [r.bottom + GAP, r.top - GAP - h])];
      // stay where it is while that is still free, so Undo doesn't jump around
      setTop((now) => (now !== null && free(now) ? now : spots.find(free) ?? GAP));
    };
    place();
    // the page behind can change after the message appears (data reloads, a dialog closing)
    const again = window.setInterval(place, 300);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => { clearInterval(again); window.removeEventListener('scroll', place, true); window.removeEventListener('resize', place); };
  }, [box, count]);
  return top;
}

function ToastView({ t, onDone }: { t: ToastItem; onDone: () => void }) {
  const seconds = t.undo?.seconds ?? 10;
  const duration = t.undo ? seconds * 1000 : t.duration ?? 4000;
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const end = setTimeout(onDone, duration);
    const tick = t.undo ? setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000) : undefined;
    return () => { clearTimeout(end); if (tick) clearInterval(tick); };
  }, [duration, onDone, t.undo]);
  const Icon = t.tone === 'error' ? CircleAlert : t.tone === 'info' ? Info : CircleCheck;
  return (
    <div role="status" className="animate-toast pointer-events-auto relative w-full max-w-[440px] overflow-hidden rounded-[22px] bg-tile shadow-pop">
      <div className="flex items-center gap-3 px-4 py-3.5">
        <Icon aria-hidden className={cn('size-6 shrink-0', t.tone === 'error' ? 'text-danger' : t.tone === 'info' ? 'text-info-fg' : 'text-green')} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold text-ink">{t.title}</p>
          {t.body && <p className="text-[13px] text-ink-3">{t.body}</p>}
        </div>
        {t.undo && (
          <button type="button" aria-label={t.undo.label ?? 'Undo'} onClick={() => { t.undo!.onUndo(); onDone(); }} className="press h-11 shrink-0 rounded-full bg-green-light px-3.5 text-[14px] font-bold text-green-dark md:h-9">
            {/* the countdown is visual only, so the message isn't read out again every second */}
            <span aria-hidden>{t.undo.label ?? 'Undo'} · {left} s</span>
          </button>
        )}
      </div>
      {t.undo && <span aria-hidden className="absolute bottom-0 left-0 h-[3px] bg-green" style={{ animation: `shrink ${duration}ms linear forwards` }} />}
    </div>
  );
}

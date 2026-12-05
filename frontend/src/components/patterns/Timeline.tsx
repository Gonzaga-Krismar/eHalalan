import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/format';

export interface TimelineStep { title: ReactNode; sub?: ReactNode; date?: ReactNode; state: 'done' | 'current' | 'todo' | 'warn' | 'problem' }

/** Vertical tracker: done = green check, current = ring + pulse, todo = grey ring. */
export function Timeline({ steps, className }: { steps: TimelineStep[]; className?: string }) {
  return (
    <ol className={cn('flex flex-col', className)}>
      {steps.map((s, i) => (
        <li key={i} className="relative flex gap-3.5 pb-5 last:pb-0" aria-current={s.state === 'current' ? 'step' : undefined}>
          {i < steps.length - 1 && <span aria-hidden className={cn('absolute top-7 left-[11px] h-[calc(100%-28px)] w-0.5', s.state === 'done' ? 'bg-green' : 'bg-[#DCDCE0] dark:bg-[#3A3A3C]')} />}
          <span aria-hidden className={cn('relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full',
            s.state === 'done' && 'bg-green text-white',
            s.state === 'current' && 'pulse-ring bg-tile shadow-[inset_0_0_0_3px_var(--color-green)]',
            s.state === 'todo' && 'bg-tile shadow-[inset_0_0_0_2px_#C7C7CC]',
            s.state === 'warn' && 'bg-wait-bg shadow-[inset_0_0_0_3px_#E3B23C]',
            s.state === 'problem' && 'bg-danger-bg shadow-[inset_0_0_0_3px_var(--color-danger)]')}>
            {s.state === 'done' && <Check className="size-3.5 stroke-3" />}
          </span>
          <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
            <div className="min-w-0">
              <p className={cn('text-[15px] font-bold', s.state === 'todo' ? 'text-ink-3' : 'text-ink')}>{s.title}<span className="sr-only"> ({s.state === 'done' ? 'done' : s.state === 'current' ? 'current step' : s.state === 'todo' ? 'not yet' : 'needs attention'})</span></p>
              {s.sub && <p className="text-[13px] text-ink-3">{s.sub}</p>}
            </div>
            {s.date && <p className="tabular shrink-0 text-[13px] text-ink-3">{s.date}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Horizontal log (staff Today "Today's log"). */
export function HTimeline({ items }: { items: Array<{ time: string; title: string; sub?: string; done: boolean }> }) {
  return (
    <ol className="grid grid-cols-2 gap-y-4 md:grid-cols-4">
      {items.map((it, i) => (
        <li key={i} className="relative pr-3">
          <div className="mb-2 flex items-center">
            <span aria-hidden className={cn('size-3 shrink-0 rounded-full', it.done ? 'bg-green' : 'bg-tile shadow-[inset_0_0_0_2px_#C7C7CC]')} />
            {i < items.length - 1 && <span aria-hidden className={cn('h-0.5 flex-1', it.done ? 'bg-green' : 'bg-[#E5E5EA]')} />}
          </div>
          <p className="tabular text-[14px] font-extrabold text-ink">{it.time}</p>
          <p className="text-[14px] text-ink-2">{it.title}</p>
          {it.sub && <p className="text-[12px] text-ink-3">{it.sub}</p>}
        </li>
      ))}
    </ol>
  );
}

// A short numbered path ("what happens, and where am I"). Numbers and ticks sit on the page, not in tinted boxes.
import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/format';

export interface Step { title: ReactNode; detail?: ReactNode; state?: 'done' | 'now' | 'next' }

export function StepList({ steps, label, className }: { steps: Step[]; label: string; className?: string }) {
  return (
    <ol aria-label={label} className={cn('flex flex-col gap-3', className)}>
      {steps.map((s, i) => (
        <li key={i} aria-current={s.state === 'now' ? 'step' : undefined} className="flex gap-3">
          <span className={cn('tabular w-5 shrink-0 text-center text-[1.0625rem] leading-6 font-extrabold', s.state === 'next' ? 'text-ink-3' : 'text-green')}>
            {s.state === 'done' ? <><Check className="mt-0.5 size-5" aria-hidden /><span className="sr-only">Done: </span></> : i + 1}
          </span>
          <span className="min-w-0">
            <span className={cn('block text-[0.9375rem] leading-6 text-ink', s.state === 'now' ? 'font-extrabold' : 'font-semibold')}>{s.title}{s.state === 'now' && <span className="font-semibold text-green"> · You are here</span>}</span>
            {s.detail && <span className="block text-[0.8125rem] leading-[1.125rem] text-ink-3">{s.detail}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

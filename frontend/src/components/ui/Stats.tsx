import type { ReactNode } from 'react';
import { cn } from '@/lib/format';

/** 84 px ring, 10 px stroke, % in the centre. */
export function ProgressRing({ value, size = 84, stroke = 10, label, children, tone = 'green' }: { value: number; size?: number; stroke?: number; label?: string; children?: ReactNode; tone?: 'green' | 'white' }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={label ?? `${v.toFixed(1)}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={tone === 'white' ? 'stroke-white/20' : 'stroke-[#EDEDF0] dark:stroke-[#2C2C2E]'} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)}
          className={cn('transition-[stroke-dashoffset] duration-700', tone === 'white' ? 'stroke-white' : 'stroke-green')} />
      </svg>
      <span className={cn('tabular absolute text-[17px] font-extrabold', tone === 'white' ? 'text-white' : 'text-ink')}>{children ?? `${Math.round(v)}%`}</span>
    </div>
  );
}

/** Bare icon top-left, label, big tabular number, note. */
export function StatTile({ icon, label, value, note, noteTone = 'muted', className, children }: { icon?: ReactNode; label: ReactNode; value: ReactNode; note?: ReactNode; noteTone?: 'muted' | 'green' | 'warn' | 'danger'; className?: string; children?: ReactNode }) {
  const nt = { muted: 'text-ink-3', green: 'text-success font-semibold', warn: 'text-wait-fg font-semibold', danger: 'text-danger-fg font-semibold' }[noteTone];
  return (
    <div className={cn('rounded-tile bg-tile p-5', className)}>
      {icon && <div className="mb-2 text-green [&>svg]:size-[22px]" aria-hidden>{icon}</div>}
      <p className="text-[14px] font-semibold text-ink-3">{label}</p>
      <p className="tabular mt-0.5 text-[28px] leading-8 font-extrabold tracking-[-0.03em] text-ink">{value}</p>
      {note && <p className={cn('mt-1 text-[13px]', nt)}>{note}</p>}
      {children}
    </div>
  );
}

/** Row of 6 px bars + "3 of 5". */
export function StepperBar({ step, total, label }: { step: number; total: number; label?: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-1 gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step} aria-label={label ?? `Step ${step} of ${total}`}>
        {Array.from({ length: total }, (_, i) => <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < step ? 'bg-green' : 'bg-[#DCDCE0] dark:bg-[#3A3A3C]')} />)}
      </div>
      <span className="tabular text-[13px] font-semibold whitespace-nowrap text-ink-3">{step} of {total}</span>
    </div>
  );
}

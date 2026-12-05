// Small building blocks shared by the tally, records and administration screens.
import type { ReactNode } from 'react';
import { ChevronDown, CircleCheck, CircleDashed } from 'lucide-react';
import { cn } from '@/lib/format';

/** "A", "A or B", "A, B or C" */
export function orList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
}

/** Label and value rows. Related facts sit together instead of one box each. */
export function Facts({ items, className }: { items: Array<[ReactNode, ReactNode] | false | null | undefined>; className?: string }) {
  return (
    <dl className={cn('divide-y divide-hairline', className)}>
      {items.filter((x): x is [ReactNode, ReactNode] => !!x).map(([k, v], i) => (
        <div key={i} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2.5">
          <dt className="text-[14px] text-ink-3">{k}</dt>
          <dd className="tabular min-w-0 text-[15px] font-semibold text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Who has acted and who still has to, in order. Used for every two-person action. */
export function SignOff({ slots, label, className }: { slots: Array<{ done: boolean; title: ReactNode; note?: ReactNode }>; label: string; className?: string }) {
  return (
    <ol aria-label={label} className={cn('divide-y divide-hairline', className)}>
      {slots.map((s, i) => (
        <li key={i} className="flex gap-3 py-3">
          {s.done ? <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-green" /> : <CircleDashed aria-hidden className="mt-0.5 size-5 shrink-0 text-ink-3" />}
          <div className="min-w-0">
            <p className="text-[15px] font-bold text-ink"><span className="sr-only">{s.done ? 'Done: ' : 'Not done yet: '}</span>{s.title}</p>
            {s.note && <p className="text-[14px] text-ink-3">{s.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Progressive disclosure: a 44 px row that opens extra detail. */
export function Disclosure({ summary, children, defaultOpen, className }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean; className?: string }) {
  return (
    <details open={defaultOpen} className={cn('group', className)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg text-[15px] font-bold text-green [&::-webkit-details-marker]:hidden">
        <ChevronDown aria-hidden className="size-4 shrink-0 -rotate-90 transition-transform group-open:rotate-0" />
        <span className="min-w-0">{summary}</span>
      </summary>
      <div className="pt-1">{children}</div>
    </details>
  );
}

/** A section heading inside a tile. */
export function SubHead({ children, className }: { children: ReactNode; className?: string }) {
  return <h3 className={cn('text-[13px] font-semibold text-ink-3', className)}>{children}</h3>;
}

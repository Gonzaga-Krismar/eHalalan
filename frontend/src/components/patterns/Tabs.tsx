// Tabs switch between views of the same thing. They are underlined text, never pills,
// so they cannot be mistaken for buttons or filters.
import type { ReactNode } from 'react';
import { Link } from '@/lib/router';
import { cn } from '@/lib/format';

const rail = 'no-scrollbar -mx-4 mb-5 overflow-x-auto px-4';
const row = 'flex min-w-max gap-6 border-b border-ink-4/30';
const tab = (on: boolean) => cn(
  'press -mb-px inline-flex min-h-11 min-w-11 items-center justify-center border-b-[3px] px-0.5 text-[15px] whitespace-nowrap',
  on ? 'border-green font-bold text-ink' : 'border-transparent font-semibold text-ink-3-grey hover:text-ink',
);

/** Link tabs (each tab is a route), e.g. the Me tabs. */
export function LinkTabs({ tabs, active, label }: { tabs: Array<{ to: string; label: ReactNode; key: string }>; active: string; label: string }) {
  return (
    <nav aria-label={label} className={rail}>
      <ul className={row}>
        {tabs.map((t) => (
          <li key={t.key} className="flex">
            <Link to={t.to} aria-current={active === t.key ? 'page' : undefined} className={tab(active === t.key)}>{t.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** In-page tabs (state, not routes). */
export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: Array<{ value: T; label: ReactNode }>; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className={rail}>
      <div role="tablist" aria-label={label} className={row}>
        {tabs.map((t) => (
          <button key={t.value} role="tab" type="button" aria-selected={value === t.value} onClick={() => onChange(t.value)} className={tab(value === t.value)}>
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

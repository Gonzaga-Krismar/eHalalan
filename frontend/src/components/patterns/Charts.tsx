// Simple SVG/CSS charts with exact numbers, a one-sentence summary for screen readers and a "Show as table" toggle.
import { useState, type ReactNode } from 'react';
import { Segmented } from '@/components/ui/Controls';
import { cn } from '@/lib/format';

export interface BarDatum { label: string; value: number; display?: string; color?: string; highlight?: boolean; note?: string }

/** Vertical bars (e.g. turnout by college). */
export function ColumnChart({ data, summary, max, height = 150, valueHeader = 'Value', labelHeader = 'Item' }: { data: BarDatum[]; summary: string; max?: number; height?: number; valueHeader?: string; labelHeader?: string }) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const m = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <ChartFrame view={view} setView={setView} summary={summary}
      table={<SimpleTable rows={data.map((d) => [d.label, d.display ?? d.value.toLocaleString()])} headers={[labelHeader, valueHeader]} />}>
      <div className="flex items-end gap-1.5 md:gap-2" style={{ height: height + 40 }} aria-hidden>
        {data.map((d) => (
          <div key={d.label} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className="tabular text-[11px] font-bold text-ink-2">{d.display ?? d.value.toLocaleString()}</span>
            <div className="w-full rounded-t-[8px] rounded-b-[4px]" style={{ height: Math.max(4, (d.value / m) * height), background: d.color ?? (d.highlight ? '#E3B23C' : 'linear-gradient(180deg,#1B7A49,#14663C)') }} />
            <span className="text-[12px] font-semibold text-ink-3">{d.label}</span>
          </div>
        ))}
      </div>
    </ChartFrame>
  );
}

/** Horizontal bars (e.g. results per candidate). */
export function BarList({ data, summary, max, valueHeader = 'Votes', labelHeader = 'Name' }: { data: Array<BarDatum & { sub?: ReactNode; badge?: ReactNode }>; summary: string; max?: number; valueHeader?: string; labelHeader?: string }) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const m = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <ChartFrame view={view} setView={setView} summary={summary}
      table={<SimpleTable rows={data.map((d) => [d.label, d.display ?? d.value.toLocaleString()])} headers={[labelHeader, valueHeader]} />}>
      <ul className="flex flex-col gap-3" aria-hidden>
        {data.map((d) => (
          <li key={d.label}>
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-[15px] font-bold text-ink">{d.label} {d.badge}</span>
              <span className="tabular shrink-0 text-[14px] font-bold text-ink">{d.display ?? d.value.toLocaleString()}</span>
            </div>
            {d.sub && <div className="mb-1 text-[13px] text-ink-3">{d.sub}</div>}
            <div className="h-3 overflow-hidden rounded-full bg-[#EDEDF0] dark:bg-[#2C2C2E]">
              <div className="h-full rounded-full" style={{ width: `${(d.value / m) * 100}%`, background: d.color ?? '#14663C' }} />
            </div>
          </li>
        ))}
      </ul>
    </ChartFrame>
  );
}

function ChartFrame({ view, setView, summary, table, children }: { view: 'chart' | 'table'; setView: (v: 'chart' | 'table') => void; summary: string; table: ReactNode; children: ReactNode }) {
  return (
    <figure className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Segmented label="Chart or table" value={view} onChange={setView} options={[{ value: 'chart', label: 'Chart' }, { value: 'table', label: 'Table' }]} />
      </div>
      <figcaption className="sr-only">{summary}</figcaption>
      {view === 'chart' ? children : table}
    </figure>
  );
}

export function SimpleTable({ headers, rows, className }: { headers: string[]; rows: ReactNode[][]; className?: string }) {
  return (
    <table className={cn('w-full text-left text-[14px]', className)}>
      <thead><tr className="border-b border-hairline text-[13px] text-ink-3">{headers.map((h) => <th key={h} scope="col" className="py-2 pr-4 font-semibold">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-hairline last:border-0">{r.map((c, j) => <td key={j} className={cn('tabular py-2.5 pr-4', j === 0 ? 'font-semibold text-ink' : 'text-ink-2')}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

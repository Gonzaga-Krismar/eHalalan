// Staff data table (AUD-24): search (debounced 300 ms) · filters · count · sortable headers · 25 per page ·
// filters and page kept in the URL query · row click opens detail.
// Filters: up to 5 are underlined view buttons, 6 or more become a "Show" select (UX-RULES §2).
// Phone: pass `phoneRow` for a compact list row; without it each row is a labelled card.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react';
import { SearchField, SelectField } from '@/components/ui/Field';
import { EmptyState } from './States';
import { useLocation, setQuery } from '@/lib/router';
import { cn } from '@/lib/format';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** value used for sorting */
  sort?: (row: T) => string | number;
  className?: string;
  /** hide on phone cards */
  hideOnPhone?: boolean;
}

export interface FilterPill { value: string; label: string; count?: number }

export function DataTable<T>({
  rows, columns, rowKey, onRowClick, searchText, searchPlaceholder = 'Search', filters, filterParam = 'filter', filterFn,
  countLabel, pageSize = 25, toolbar, emptyTitle = 'No matches', emptyBody = 'Clear filters or try another search.', caption,
  phoneRow, filterLabel = 'Show', defaultFilter,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  /** text used by the search box; omit to hide search */
  searchText?: (row: T) => string;
  searchPlaceholder?: string;
  filters?: FilterPill[];
  filterParam?: string;
  filterFn?: (row: T, filter: string) => boolean;
  /** e.g. (n) => `${n} waiting` */
  countLabel?: (n: number) => string;
  pageSize?: number;
  toolbar?: ReactNode;
  emptyTitle?: string;
  emptyBody?: string;
  caption?: string;
  /** compact phone row (below 768 px). The table makes the whole row clickable when onRowClick is set. */
  phoneRow?: (row: T) => ReactNode;
  /** label of the filter select (6 or more filters) */
  filterLabel?: string;
  /** filter used when the URL has none; defaults to the first one */
  defaultFilter?: string;
}) {
  const { query } = useLocation();
  const q = query.get('q') ?? '';
  const initial = defaultFilter ?? filters?.[0]?.value ?? '';
  const filter = query.get(filterParam) ?? initial;
  const page = Math.max(1, Number(query.get('page') ?? 1));
  const sortKey = query.get('sort') ?? '';
  const sortDir = query.get('dir') === 'desc' ? 'desc' : 'asc';
  const [text, setText] = useState(q);
  useEffect(() => { const t = setTimeout(() => { if (text !== q) setQuery({ q: text, page: null }); }, 300); return () => clearTimeout(t); }, [text, q]);

  const filtered = useMemo(() => {
    let r = rows;
    if (filterFn && filter) r = r.filter((x) => filterFn(x, filter));
    if (searchText && q) { const s = q.toLowerCase(); r = r.filter((x) => searchText(x).toLowerCase().includes(s)); }
    const col = columns.find((c) => c.key === sortKey);
    if (col?.sort) {
      const get = col.sort;
      r = [...r].sort((a, b) => { const A = get(a), B = get(b); const v = A < B ? -1 : A > B ? 1 : 0; return sortDir === 'asc' ? v : -v; });
    }
    return r;
  }, [rows, filterFn, filter, searchText, q, columns, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const cur = Math.min(page, pages);
  const slice = filtered.slice((cur - 1) * pageSize, cur * pageSize);
  const from = filtered.length ? (cur - 1) * pageSize + 1 : 0;
  const to = Math.min(cur * pageSize, filtered.length);
  const asSelect = !!filters && filters.length > 5;
  const countText = countLabel ? countLabel(filtered.length) : `${filtered.length.toLocaleString()} results`;

  return (
    <div className="flex flex-col gap-3">
      {(searchText || filters || toolbar) && (
        <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-end md:gap-x-4">
          {filters && !asSelect && (
            <div className="no-scrollbar -mx-1 w-full overflow-x-auto px-1" role="group" aria-label="Filters">
              <div className="flex min-w-max gap-5 border-b border-ink-4/30">
                {filters.map((f) => (
                  <button key={f.value} type="button" aria-pressed={filter === f.value} onClick={() => setQuery({ [filterParam]: f.value, page: null })}
                    className={cn('press -mb-px inline-flex min-h-11 min-w-11 items-center justify-center border-b-[3px] px-0.5 text-[14px] whitespace-nowrap', filter === f.value ? 'border-green font-bold text-ink' : 'border-transparent font-semibold text-ink-3 hover:text-ink')}>
                    {f.label}{f.count !== undefined && <span className="tabular ml-1.5 font-semibold text-ink-3">{f.count.toLocaleString()}</span>}
                  </button>
                ))}
              </div>
            </div>
          )}
          {searchText && <SearchField className="w-full md:w-72" placeholder={searchPlaceholder} label={searchPlaceholder} value={text} onChange={(e) => setText(e.target.value)} />}
          {filters && asSelect && (
            <SelectField label={filterLabel} wrapClassName="w-full md:w-64 md:flex-row md:items-center md:gap-2" className="md:!h-11 md:w-52" value={filter} onChange={(e) => setQuery({ [filterParam]: e.target.value, page: null })}>
              {filters.map((f) => <option key={f.value} value={f.value}>{f.label}{f.count !== undefined ? ` (${f.count.toLocaleString()})` : ''}</option>)}
            </SelectField>
          )}
          {toolbar && <div className="flex flex-wrap items-center gap-2 md:ml-auto">{toolbar}</div>}
        </div>
      )}
      <p className="tabular text-[13px] font-semibold text-ink-3" aria-live="polite">{countText}</p>

      {filtered.length === 0 ? (
        <EmptyState title={emptyTitle} body={emptyBody} action={(q || (filters && filter !== initial)) ? <button type="button" className="font-bold text-green" onClick={() => { setText(''); setQuery({ q: null, [filterParam]: null, page: null }); }}>Clear filters</button> : undefined} />
      ) : (
        <>
          {/* desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-[14px]">
              {caption && <caption className="sr-only">{caption}</caption>}
              <thead>
                <tr className="border-b border-hairline text-[13px] text-ink-3">
                  {columns.map((c) => (
                    <th key={c.key} scope="col" aria-sort={sortKey === c.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined} className={cn('py-2.5 pr-4 font-semibold', c.className)}>
                      {c.sort ? (
                        <button type="button" className="inline-flex min-h-11 items-center gap-1 hover:text-ink lg:min-h-8" onClick={() => setQuery({ sort: c.key, dir: sortKey === c.key && sortDir === 'asc' ? 'desc' : 'asc' })}>
                          {c.header}{sortKey === c.key && (sortDir === 'asc' ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />)}
                        </button>
                      ) : c.header}
                    </th>
                  ))}
                  {onRowClick && <th scope="col" className="w-6"><span className="sr-only">Open</span></th>}
                </tr>
              </thead>
              <tbody>
                {slice.map((r) => (
                  <tr key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined} tabIndex={onRowClick ? 0 : undefined}
                    onKeyDown={onRowClick ? (e) => { if (e.key === 'Enter') onRowClick(r); } : undefined}
                    className={cn('border-b border-hairline last:border-0', onRowClick && 'cursor-pointer hover:bg-tile-sunk')}>
                    {columns.map((c) => <td key={c.key} className={cn('py-3 pr-4 text-ink-2', c.className)}>{c.cell(r)}</td>)}
                    {onRowClick && <td className="text-right"><ChevronRight className="inline size-4 text-ink-4" aria-hidden /></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* phone */}
          {phoneRow ? (
            <ul className="-mt-1 divide-y divide-hairline md:hidden">
              {slice.map((r) => (
                <li key={rowKey(r)}>
                  {onRowClick ? (
                    <button type="button" onClick={() => onRowClick(r)} className="press flex min-h-14 w-full items-center gap-3 py-3 text-left text-[14px]">
                      <span className="min-w-0 flex-1">{phoneRow(r)}</span>
                      <ChevronRight className="size-4 shrink-0 text-ink-4" aria-hidden />
                    </button>
                  ) : <div className="py-3 text-[14px]">{phoneRow(r)}</div>}
                </li>
              ))}
            </ul>
          ) : (
            <ul className="flex flex-col gap-2 md:hidden">
              {slice.map((r) => (
                <li key={rowKey(r)}>
                  <div role={onRowClick ? 'button' : undefined} tabIndex={onRowClick ? 0 : undefined} onClick={onRowClick ? () => onRowClick(r) : undefined}
                    onKeyDown={onRowClick ? (e) => { if (e.key === 'Enter') onRowClick(r); } : undefined}
                    className="rounded-card bg-tile-sunk p-3.5 text-[14px]">
                    {columns.filter((c) => !c.hideOnPhone).map((c, i) => (
                      <div key={c.key} className={cn('flex justify-between gap-3', i > 0 && 'mt-1')}>
                        {i > 0 && <span className="shrink-0 text-ink-3">{c.header}</span>}
                        <span className={cn('min-w-0 break-words', i === 0 ? 'font-bold text-ink' : 'text-right text-ink-2')}>{c.cell(r)}</span>
                      </div>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {pages > 1 && (
            <nav aria-label="Pages of results" className="flex items-center justify-between gap-3">
              <p className="tabular text-[13px] text-ink-3">{from.toLocaleString()}–{to.toLocaleString()} of {filtered.length.toLocaleString()}</p>
              <div className="flex gap-2">
                <button type="button" disabled={cur <= 1} onClick={() => setQuery({ page: cur - 1 })} className="press inline-flex h-11 items-center gap-1 rounded-full bg-field px-3.5 text-[14px] font-semibold text-ink-2 disabled:opacity-40"><ChevronLeft className="size-4" aria-hidden />Prev</button>
                <button type="button" disabled={cur >= pages} onClick={() => setQuery({ page: cur + 1 })} className="press inline-flex h-11 items-center gap-1 rounded-full bg-field px-3.5 text-[14px] font-semibold text-ink-2 disabled:opacity-40">Next<ChevronRight className="size-4" aria-hidden /></button>
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

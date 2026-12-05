// REC-03 · Audit log · /console/records/audit · P2
// Purpose: every action as a plain sentence, with who and when. Never shows what anyone voted for.
// Permission: Records · view (export: Records · approve, 🔒). API: listAudit, verifyAuditLog, exportAudit.
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, ShieldCheck } from 'lucide-react';
import { PageHeader, Tile, Button, Callout, TextField, SearchField, SelectField } from '@/components/ui';
import { ScreenState, ConfirmDialog, EmptyState, useToast } from '@/components/patterns';
import { RecordsTabs } from '@/components/patterns/records/AreaTabs';
import { Disclosure } from '@/components/patterns/records/bits';
import { useApi } from '@/lib/useApi';
import { useLocation, setQuery } from '@/lib/router';
import { fmtDay, fmtTime, fmtLongDay, fmtDateTime, fmtNumber } from '@/lib/format';
import { listAudit, verifyAuditLog, exportAudit, useSession } from '@/mock/api';
import type { AuditRow } from '@/mock/api';
import type { AuditEntry } from '@/data/types';
import type { ScreenProps } from '@/screenRegistry';

const AREAS: Array<[AuditEntry['module'] | 'auth', string]> = [['info', 'Information'], ['candidacy', 'Candidacy'], ['registry', 'Voter registry'], ['voting', 'Voting'], ['tally', 'Tally'], ['records', 'Records'], ['admin', 'Administration'], ['auth', 'Sign-in']];
const areaName = (m: string) => AREAS.find((a) => a[0] === m)?.[1] ?? m;
const PAGE = 25;

function Entries({ rows, page }: { rows: AuditRow[]; page: number }) {
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const cur = Math.min(page, pages);
  const slice = rows.slice((cur - 1) * PAGE, cur * PAGE);
  const days: Array<[string, AuditRow[]]> = [];
  for (const r of slice) {
    const day = r.at.slice(0, 10);
    if (days[days.length - 1]?.[0] !== day) days.push([day, []]);
    days[days.length - 1][1].push(r);
  }
  return (
    <>
      <p className="tabular text-[13px] font-semibold text-ink-3" aria-live="polite">{fmtNumber(rows.length)} {rows.length === 1 ? 'entry' : 'entries'}, newest first</p>
      {days.map(([day, list]) => (
        <section key={day} className="mt-4">
          <h2 className="border-b border-hairline pb-1.5 text-[15px] font-extrabold text-ink">{fmtLongDay(list[0].at)}</h2>
          <ol className="divide-y divide-hairline">
            {list.map((a) => (
              <li key={a.id} className="grid gap-x-4 py-3 md:grid-cols-[84px_minmax(0,1fr)_200px]">
                <span className="tabular text-[13px] font-semibold text-ink-3 md:pt-0.5">{fmtTime(a.at)}<span className="md:hidden"> · {a.actor_name} · {areaName(a.module)}</span></span>
                <span className="max-w-[75ch] text-[15px] leading-[22px] break-words text-ink">{a.sentence}</span>
                <span className="hidden text-right text-[13px] text-ink-3 md:block">{a.actor_name}<span className="block">{areaName(a.module)}</span></span>
              </li>
            ))}
          </ol>
        </section>
      ))}
      {pages > 1 && (
        <nav aria-label="Pages of the log" className="mt-4 flex items-center justify-between gap-3 border-t border-hairline pt-4">
          <Button variant="tonal" icon={<ChevronLeft className="size-4" />} disabled={cur <= 1} onClick={() => setQuery({ page: cur - 1 })}>Newer</Button>
          <p className="tabular text-[13px] text-ink-3">Page {cur} of {pages}</p>
          <Button variant="tonal" disabled={cur >= pages} onClick={() => setQuery({ page: cur + 1 })}>Older<ChevronRight className="ml-1 inline size-4" aria-hidden /></Button>
        </nav>
      )}
    </>
  );
}

export default function AuditLog(_: ScreenProps) {
  const { query } = useLocation();
  const from = query.get('from') ?? '', to = query.get('to') ?? '', module = query.get('module') ?? '', search = query.get('q') ?? '';
  const page = Math.max(1, Number(query.get('page') ?? 1));
  const q = useApi(() => listAudit({ from: from || undefined, to: to || undefined }), [from, to]);
  const s = useSession();
  const mayExport = !!s.perms.grants.records?.includes('approve');
  const toast = useToast();
  const [text, setText] = useState(search);
  useEffect(() => { const t = setTimeout(() => { if (text !== search) setQuery({ q: text, page: null }); }, 300); return () => clearTimeout(t); }, [text, search]);
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState<{ entries: number; verified_at: string } | null>(null);
  const [exporting, setExporting] = useState(false);

  const verify = async () => {
    setVerifying(true);
    const r = await verifyAuditLog();
    setVerifying(false);
    if (!r.ok) { toast({ title: 'Could not check the log', body: r.error.message, tone: 'error' }); return; }
    setVerified(r.data);
  };
  const doExport = async () => {
    const r = await exportAudit({ module: (module || undefined) as AuditEntry['module'] | undefined, from: from || undefined, to: to || undefined });
    if (!r.ok) return r.error.message;
    const url = URL.createObjectURL(new Blob([r.data.csv], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = r.data.filename; a.click(); URL.revokeObjectURL(url);
    toast({ title: 'Export ready', body: `${r.data.count} entries saved.`, tone: 'success' });
    return true;
  };
  const clear = () => { setText(''); setQuery({ q: null, module: null, from: null, to: null, page: null }); };
  const range = from || to ? `Dates: ${from ? fmtDay(`${from}T12:00:00+08:00`) : 'start'} to ${to ? fmtDay(`${to}T12:00:00+08:00`) : 'today'}` : 'Choose dates';

  return (
    <div data-screen="REC-03">
      <RecordsTabs active="audit" />
      <PageHeader eyebrow="Records" title="Audit log" sub="Who did what, and when. No entry ever says what anyone voted."
        actions={<>
          <Button variant="tonal" icon={<ShieldCheck className="size-[18px]" />} onClick={verify} loading={verifying} loadingText="Checking…">Verify the log</Button>
          {mayExport && <Button variant="text" icon={<Lock className="size-4" />} onClick={() => setExporting(true)}>Export</Button>}
        </>} />
      <div className="grid max-w-5xl gap-3 md:gap-4">
        {verified && (
          <Callout tone="success" title="Log verified ✓ — no entries missing">{fmtNumber(verified.entries)} entries checked on {fmtDateTime(verified.verified_at)}.</Callout>
        )}
        <Tile>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <SearchField className="w-full md:max-w-sm" label="Search by person or action" placeholder="Search by person or action" value={text} onChange={(e) => setText(e.target.value)} />
            <SelectField label="Area" wrapClassName="w-full md:w-72 md:flex-row md:items-center md:gap-2" className="md:!h-11" value={module} onChange={(e) => setQuery({ module: e.target.value || null, page: null })}>
              <option value="">All areas</option>{AREAS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </SelectField>
          </div>
          <Disclosure className="mt-1" summary={range} defaultOpen={!!(from || to)}>
            <div className="flex flex-wrap gap-3 pb-2">
              <TextField label="From" type="date" value={from} onChange={(e) => setQuery({ from: e.target.value || null, page: null })} wrapClassName="w-full sm:w-48" />
              <TextField label="To" type="date" value={to} onChange={(e) => setQuery({ to: e.target.value || null, page: null })} wrapClassName="w-full sm:w-48" />
            </div>
          </Disclosure>
          <div className="mt-2 border-t border-hairline pt-4">
            <ScreenState q={q}>{(all) => {
              const n = search.toLowerCase();
              const rows = all.filter((a) => (!module || a.module === module) && (!n || `${a.sentence} ${a.actor_name}`.toLowerCase().includes(n)));
              return rows.length === 0
                ? <EmptyState title="No entries match" body="Try another word, area or date." action={(search || module || from || to) ? <Button variant="tonal" onClick={clear}>Clear filters</Button> : undefined} />
                : <Entries rows={rows} page={page} />;
            }}</ScreenState>
          </div>
        </Tile>
      </div>
      <ConfirmDialog open={exporting} onClose={() => setExporting(false)} onConfirm={doExport} sensitive
        title="Export the audit log?" body={`You will download every entry ${module ? `in ${areaName(module)} ` : ''}for the chosen dates. The export itself is logged.`} confirmLabel="Export" />
    </div>
  );
}

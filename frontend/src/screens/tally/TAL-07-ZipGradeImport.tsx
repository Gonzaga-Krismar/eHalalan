// TAL-07 · ZipGrade import · /console/tally/zipgrade · P3
// Purpose: paper-mode elections only. Upload per-college ZipGrade totals, preview, then import.
// Permission: Tally manage. API: getZipGradeTemplate, importZipGrade (simulated upload).
import { useState } from 'react';
import { FileSpreadsheet, Upload } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button, Callout, TextArea } from '@/components/ui';
import { ScreenState, useToast } from '@/components/patterns';
import { TallyTabs } from '@/components/patterns/records/AreaTabs';
import { Disclosure, SubHead } from '@/components/patterns/records/bits';
import { useApi } from '@/lib/useApi';
import { getZipGradeTemplate, importZipGrade } from '@/mock/api';
import { cn, fmtNumber, fmtDateTime } from '@/lib/format';

type Row = { line: number; college: string; position: string; candidate: string; votes: number; blank: number; error?: string };
type Preview = { rows: Row[]; errors: number; colleges: number; votes: number };
const SAMPLE = 8;

function RowList({ rows }: { rows: Row[] }) {
  return (
    <ul className="divide-y divide-hairline">
      {rows.map((r) => (
        <li key={r.line} className="grid gap-x-4 py-2.5 text-[14px] md:grid-cols-[64px_1fr_auto] md:items-baseline">
          <span className="tabular text-ink-3">Line {r.line}</span>
          <span className="min-w-0 break-words font-semibold text-ink">College {r.college || '(blank)'} · {r.position} · {r.candidate}
            {r.error && <span className="block font-semibold text-danger-fg">{r.error}</span>}
          </span>
          <span className="tabular text-ink-2">{fmtNumber(r.votes)} votes · {fmtNumber(r.blank)} blank</span>
        </li>
      ))}
    </ul>
  );
}

export default function ZipGradeImport() {
  const q = useApi(() => getZipGradeTemplate(), []);
  const toast = useToast();
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [prev, setPrev] = useState<Preview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [tryAnyway, setTryAnyway] = useState(false);

  const preview = async (text: string) => {
    setErr(null); setPrev(null); setChecking(true);
    const r = await importZipGrade({ csv: text, dry_run: true });
    setChecking(false);
    if (!r.ok) { setErr(r.error.message); return; }
    setPrev(r.data);
  };
  const doImport = async () => {
    setBusy(true);
    const r = await importZipGrade({ csv });
    setBusy(false);
    if (!r.ok) { setErr(r.error.message); return; }
    toast({ title: 'ZipGrade totals imported', body: `${r.data.colleges} colleges, ${r.data.rows.length} rows.`, tone: 'success' });
    setPrev(null); setCsv(''); setFileName(null);
  };

  return (
    <div data-screen="TAL-07">
      <TallyTabs active="zipgrade" />
      <PageHeader eyebrow="Tally" title="ZipGrade import" sub="For paper elections only: one file with the totals from every college." />
      <ScreenState q={q}>{(d) => {
        const electronic = d.mode === 'electronic';
        const showForm = !electronic || tryAnyway;
        const bad = prev?.rows.filter((r) => r.error) ?? [];
        return (
          <div className="grid max-w-3xl gap-3 md:gap-4">
            {electronic && (
              <Tile>
                <TileHeader title="SSC 2027 does not need this" sub="Its ballots are electronic and counted by the system." className="mb-3" />
                {!tryAnyway && <Button variant="tonal" className="w-full sm:w-auto" onClick={() => setTryAnyway(true)}>Try it with sample data</Button>}
                {tryAnyway && <p className="text-[14px] text-ink-3">Practice mode with a sample file.</p>}
              </Tile>
            )}
            {d.imported && <Callout tone="success" title="Last import">{fmtDateTime(d.imported.at)} · {d.imported.colleges} colleges · {fmtNumber(d.imported.votes)} votes</Callout>}
            {showForm && (
              <Tile>
                <TileHeader title="1. Choose the file" sub="Columns: college_code, position_code, candidate_code, votes, blank_votes" />
                <Button variant={prev ? 'tonal' : 'primary'} className="w-full sm:w-auto" icon={<Upload className="size-[18px]" />} loading={checking} loadingText="Checking the file"
                  onClick={() => { setCsv(d.csv); setFileName('zipgrade-all-colleges.csv'); preview(d.csv); }}>Load the sample file</Button>
                <p className="mt-2 flex items-center gap-1.5 text-[14px] text-ink-3">
                  {fileName ? <><FileSpreadsheet className="size-4 text-green" aria-hidden />{fileName}</> : 'This demo cannot open files from your computer.'}
                </p>
                {err && <p role="alert" className="mt-2 text-[14px] font-semibold text-danger-fg">{err}</p>}
                <Disclosure className="mt-2 border-t border-hairline pt-1" summary="Paste or edit the file contents">
                  <TextArea className="font-mono text-[13px]" label="File contents" value={csv} onChange={(e) => { setCsv(e.target.value); setFileName(e.target.value ? 'pasted.csv' : null); setPrev(null); }} />
                  {csv.trim() && <Button className="mt-3" variant="tonal" onClick={() => preview(csv)}>Check the file</Button>}
                </Disclosure>
              </Tile>
            )}
            {showForm && prev && (
              <Tile>
                <TileHeader title="2. Check, then import" sub={`${prev.rows.length} rows · ${prev.colleges} colleges · ${fmtNumber(prev.votes)} votes`} />
                <p role="status" className={cn('text-[16px] font-bold', prev.errors ? 'text-danger-fg' : 'text-green')}>
                  {prev.errors ? `${prev.errors} ${prev.errors === 1 ? 'row needs' : 'rows need'} fixing. Nothing is imported until the file is clean.` : 'Every row passed the check.'}
                </p>
                {bad.length > 0 && <><SubHead className="mt-3">Rows to fix</SubHead><RowList rows={bad} /></>}
                <Disclosure className="mt-2" summary={`Look at the first ${Math.min(SAMPLE, prev.rows.length)} rows`}>
                  <RowList rows={prev.rows.slice(0, SAMPLE)} />
                </Disclosure>
                {prev.errors === 0 && <Button className="mt-4 w-full sm:w-auto" loading={busy} loadingText="Importing" onClick={doImport}>Import {prev.rows.length} rows</Button>}
              </Tile>
            )}
          </div>
        );
      }}</ScreenState>
    </div>
  );
}

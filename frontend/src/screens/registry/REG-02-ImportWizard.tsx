// REG-02 · Import wizard · /console/registry/import · P2
// Purpose: load the CMU masterlist: Upload, Match columns, Preview issues (fix or skip), Import all or nothing, Summary.
// Permission: Registry · Manage. Blocked once the list is frozen (BR-12). API: getImportHistory, uploadMasterlist, previewImport, resolveImportIssue, commitImport.
import { useEffect, useState } from 'react';
import { FileUp, Lock, CircleCheck, ChevronDown } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button, Callout, SelectField, Checkbox, StepperBar } from '@/components/ui';
import { ScreenState } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { fmtNumber, fmtDateTime } from '@/lib/format';
import { getImportHistory, uploadMasterlist, previewImport, resolveImportIssue, commitImport } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

type Up = Extract<Awaited<ReturnType<typeof uploadMasterlist>>, { ok: true }>['data'];
type Pre = Extract<Awaited<ReturnType<typeof previewImport>>, { ok: true }>['data'];
type Done = Extract<Awaited<ReturnType<typeof commitImport>>, { ok: true }>['data'];
const STEPS = ['Upload', 'Match columns', 'Preview', 'Summary'];
const GROUP: Record<string, { title: string; fix: string }> = {
  duplicate_ids: { title: 'duplicate student IDs', fix: 'Keep first row' },
  missing_college: { title: 'rows with no college', fix: 'Assign college' },
  bad_year: { title: 'rows with an invalid year', fix: 'Correct year' },
};

export default function ImportWizard(_props: ScreenProps) {
  const hq = useApi(() => getImportHistory(), []);
  const [step, setStep] = useState(0);
  const [up, setUp] = useState<Up | null>(null);
  const [map, setMap] = useState<Record<string, string>>({});
  const [pre, setPre] = useState<Pre | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [saveTpl, setSaveTpl] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({});

  useEffect(() => {
    if (progress === null || progress >= 100) return;
    const t = setTimeout(() => setProgress((p) => Math.min(100, (p ?? 0) + 20)), 160);
    return () => clearTimeout(t);
  }, [progress]);

  const upload = async (name: string, simulate?: 'error') => {
    setError(null); setBusy(true); setProgress(0);
    const r = await uploadMasterlist({ file_name: name, simulate });
    setBusy(false); setProgress(null);
    if (!r.ok) { setError(r.error.message); return; }
    setUp(r.data); setMap(r.data.suggested); setStep(1);
  };
  const toPreview = async () => {
    setBusy(true); setFieldErrs({});
    const r = await previewImport({ mapping: map });
    setBusy(false);
    if (!r.ok) { setFieldErrs(r.error.fields ?? {}); setError(r.error.message); return; }
    setError(null); setPre(r.data); setStep(2);
  };
  const resolve = async (a: { issue_id?: string; group?: string; action: 'fixed' | 'skipped' | null }) => {
    const r = await resolveImportIssue(a as Parameters<typeof resolveImportIssue>[0]);
    if (r.ok) setPre(r.data);
  };
  const commit = async () => {
    setBusy(true);
    const r = await commitImport();
    setBusy(false);
    if (!r.ok) { setError(r.error.message); return; }
    setDone(r.data); setStep(3); setError(null);
  };

  const groups = pre ? [...new Set(pre.issues.map((i) => i.group))] : [];

  return (
    <div data-screen="REG-02">
      <PageHeader eyebrow="Voter Registry · List updates" title="Import voter list" sub="Load the masterlist from the registrar. Nothing is imported until every issue is fixed or skipped." />
      <ScreenState q={hq}>{(h) => h.frozen ? (
        <div className="flex max-w-3xl flex-col gap-4">
          <Tile>
            <h2 className="flex items-center gap-2 text-[20px] font-extrabold tracking-[-0.02em] text-ink"><Lock className="size-5 text-wait-fg" aria-hidden />The voter list is frozen</h2>
            <p className="mt-1 text-[15px] text-ink-3">You can’t import now. To change one student, use Corrections. A second approval is needed.</p>
            <Button to="/console/registry/corrections" className="mt-4 w-full md:w-auto">Go to Corrections</Button>
          </Tile>
          <Tile><TileHeader title="Import history" /><History rows={h.history} /></Tile>
        </div>
      ) : (
        <div className="flex max-w-3xl flex-col gap-4">
          <div>
            <p className="mb-1.5 text-[14px] font-bold text-ink">Step {step + 1} of 4: {STEPS[step]}</p>
            <StepperBar step={step + 1} total={4} label={`${STEPS[step]} · step ${step + 1} of 4`} />
          </div>
          {error && <Callout tone="error" title="Something needs your attention">{error}</Callout>}

          {step === 0 && (
            <Tile>
              <TileHeader title="Upload the file" sub="CSV or Excel, up to 20 MB." />
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-[22px] bg-tile-sunk px-6 py-10 text-center focus-within:ring-[3px] focus-within:ring-green">
                <FileUp className="size-10 text-green" aria-hidden />
                <span className="text-[16px] font-bold text-ink">Choose a file</span>
                <span className="text-[13px] text-ink-3">or drop it here</span>
                <input type="file" accept=".csv,.xlsx" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f.name); }} />
              </label>
              {progress !== null && <div className="mt-4" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Reading file"><div className="h-2 overflow-hidden rounded-full bg-[#EDEDF0]"><div className="h-full bg-green transition-all" style={{ width: `${progress}%` }} /></div><p className="mt-1 text-[13px] text-ink-3">Reading the file…</p></div>}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button loading={busy} loadingText="Reading…" onClick={() => void upload('CMU-masterlist-2027.csv')}>Use the sample file</Button>
                <Button variant="text" onClick={() => void upload('broken.xlsx', 'error')}>Demo: upload a broken file</Button>
              </div>
            </Tile>
          )}

          {step === 1 && up && (
            <Tile>
              <TileHeader title="Match columns" sub={`${up.file_name} · ${fmtNumber(up.rows)} rows · ${up.size_label}`} />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {up.required.map((c) => (
                  <SelectField key={c} label={c} value={map[c] ?? ''} error={fieldErrs[c]} onChange={(e) => setMap({ ...map, [c]: e.target.value })}>
                    <option value="">Choose a column</option>
                    {up.columns.map((x) => <option key={x} value={x}>{x}</option>)}
                  </SelectField>
                ))}
              </div>
              <div className="mt-4"><Checkbox checked={saveTpl} onChange={setSaveTpl} label="Save as a template" description="Next time we match these columns for you." /></div>
              <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" className="bg-field" onClick={() => setStep(0)}>Back</Button><Button loading={busy} loadingText="Checking…" onClick={() => void toPreview()}>Check the file</Button></div>
            </Tile>
          )}

          {step === 2 && pre && (
            <>
              <Tile>
                <TileHeader title="Preview" sub={`${fmtNumber(pre.rows)} rows · ${pre.new_count} new · ${pre.updated} changed`} />
                {pre.open > 0 ? <Callout tone="warning" title={`${pre.open} issues to fix or skip`}>Fix or skip every issue before importing.</Callout> : <Callout tone="success" title="No issues left">You can import now.</Callout>}
              </Tile>
              {groups.map((g) => {
                const items = pre.issues.filter((i) => i.group === g);
                const open = items.filter((i) => !i.resolution).length;
                return (
                  <Tile key={g}>
                    <TileHeader title={`${items.length} ${GROUP[g].title}`} sub={open ? `${open} still open` : 'All handled'}
                      action={<Button variant="text" size="sm" onClick={() => void resolve({ group: g, action: 'skipped' })}>Skip all</Button>} />
                    <ul className="divide-y divide-hairline">
                      {items.map((i) => (
                        <li key={i.id} className="flex flex-col gap-2 py-2.5 md:flex-row md:items-center md:gap-3">
                          <div className="min-w-0 flex-1"><p className="font-semibold text-ink">{i.name}</p><p className="text-[13px] text-ink-3"><span className="tabular whitespace-nowrap">{i.student_id}</span> · {i.detail}</p></div>
                          {i.resolution ? (
                            <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-success"><CircleCheck className="size-4" aria-hidden />{i.resolution === 'fixed' ? 'Fixed' : 'Skipped'}
                              <Button variant="text" size="sm" onClick={() => void resolve({ issue_id: i.id, action: null })}>Undo</Button></span>
                          ) : (<div className="flex gap-2"><Button variant="tonal" size="sm" onClick={() => void resolve({ issue_id: i.id, action: 'fixed' })}>{GROUP[g].fix}</Button><Button variant="secondary" size="sm" className="bg-field" onClick={() => void resolve({ issue_id: i.id, action: 'skipped' })}>Skip</Button></div>)}
                        </li>
                      ))}
                    </ul>
                  </Tile>
                );
              })}
              <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-card bg-tile p-3 shadow-float md:bottom-4 lg:mr-24">
                <p id="imp-hint" className="text-[14px] text-ink-3">{pre.open > 0 ? 'Fix or skip every issue before importing.' : 'All or nothing: if anything fails, nothing is imported.'}</p>
                <div className="flex gap-2"><Button variant="secondary" className="bg-field" onClick={() => setStep(1)}>Back</Button>
                  <Button disabled={pre.open > 0} aria-describedby="imp-hint" loading={busy} loadingText="Importing…" onClick={() => void commit()}>Import all</Button></div>
              </div>
            </>
          )}

          {step === 3 && done && (
            <Tile>
              <TileHeader title="Import finished" />
              <p className="flex items-center gap-2 text-[16px] font-semibold text-ink"><CircleCheck className="size-5 text-success" aria-hidden />{fmtNumber(done.total)} rows imported from {done.file_name}</p>
              <dl className="mt-3 divide-y divide-hairline text-[15px]">
                {[['New', done.added], ['Changed', done.updated], ['Skipped', done.skipped]].map(([l, n]) => <div key={l as string} className="flex justify-between py-2"><dt className="text-ink-2">{l}</dt><dd className="tabular font-extrabold text-ink">{n}</dd></div>)}
              </dl>
              <div className="mt-5 flex gap-2"><Button to="/console/registry">See the voter list</Button><Button variant="secondary" onClick={() => { setStep(0); setDone(null); setPre(null); }}>Import another file</Button></div>
            </Tile>
          )}
          <Tile pad="sm" className="md:px-6">
            <details className="group px-1">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-extrabold text-ink [&::-webkit-details-marker]:hidden">Earlier imports ({h.history.length})<ChevronDown className="size-4 text-green group-open:rotate-180" aria-hidden /></summary>
              <History rows={h.history} />
            </details>
          </Tile>
        </div>
      )}</ScreenState>
    </div>
  );
}

function History({ rows }: { rows: Array<{ at: string; file_name: string; by: string; added: number; updated: number; skipped: number; total: number }> }) {
  return (
    <ul className="divide-y divide-hairline">
      {rows.length === 0 && <li className="py-2 text-[14px] text-ink-3">No imports yet.</li>}
      {rows.map((r, i) => (
        <li key={i} className="flex flex-wrap justify-between gap-2 py-3 text-[14px]">
          <div><p className="font-semibold text-ink">{r.file_name}</p><p className="text-ink-3">{r.by}</p></div>
          <div className="text-right"><p className="tabular text-ink-2">{fmtNumber(r.total)} rows · {r.added} new · {r.updated} changed</p><p className="tabular text-ink-3">{fmtDateTime(r.at)}</p></div>
        </li>
      ))}
    </ul>
  );
}

// INF-04 · Filing guide builder · /console/info/elections/:id/guide · P3
// Purpose: edit the guide text and the document checklist candidates see. Permission: Info·Manage.
// API: getConsoleFilingGuide, saveFilingGuide.
import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button, TextArea, TextField, Checkbox, Callout } from '@/components/ui';
import { ScreenState, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { getConsoleFilingGuide, saveFilingGuide, useSession } from '@/mock/api';
import { cn, fmtDateTime } from '@/lib/format';
import { hasPerm } from '@/mock/rules';
import type { DocumentRequirement } from '@/data/types';
import type { ScreenProps } from '@/screenRegistry';

export default function FilingGuide({ params }: ScreenProps) {
  const q = useApi(() => getConsoleFilingGuide(params.id), [params.id]);
  return (
    <div data-screen="INF-04">
      <Button variant="text" to={`/console/info/elections/${params.id}`} icon={<ArrowLeft className="size-4" aria-hidden />}>Election setup</Button>
      <PageHeader eyebrow="Info · Elections" title="Filing guide" sub="What candidates read and upload before they file." />
      <ScreenState q={q}>{(d) => <Builder electionId={params.id} text={d.guide_text} docs={d.documents} versions={d.versions} />}</ScreenState>
    </div>
  );
}

function Builder({ electionId, text, docs, versions }: { electionId: string; text: string; docs: DocumentRequirement[]; versions: Array<{ at: string; by: string }> }) {
  const { perms } = useSession();
  const toast = useToast();
  const manage = hasPerm(perms, 'info', 'manage');
  const [t, setT] = useState(text);
  const [d, setD] = useState(docs);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const saved = JSON.stringify([text, docs]);
  useEffect(() => { setT(text); setD(docs); }, [saved]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = JSON.stringify([t, d]) !== saved;
  const upd = (id: string, patch: Partial<DocumentRequirement>) => setD(d.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const save = async () => {
    setBusy(true); setErr(null);
    const r = await saveFilingGuide({ election_id: electionId, guide_text: t, documents: d });
    setBusy(false);
    if (r.ok) toast({ title: 'Filing guide saved', body: 'A new version was added.', tone: 'success' }); else { setErr(r.error.message); toast({ title: r.error.message, tone: 'error' }); }
  };
  const line = (x: DocumentRequirement) => [x.required ? 'Required' : 'Optional', x.has_template ? 'has a template' : 'no template', `up to ${x.max_mb} MB`].join(', ');
  return (
    <div className="grid gap-3 lg:grid-cols-12 lg:items-start lg:gap-4">
      <div className="flex min-w-0 flex-col gap-3 lg:col-span-8 lg:gap-4">
        <Tile>
          <TextArea label="Guide text" helper="Shown before candidates start filing." className="min-h-36" value={t} onChange={(e) => setT(e.target.value)} disabled={!manage} error={err && !t.trim() ? err : undefined} />
        </Tile>
        <Tile pad="sm" className="md:p-5">
          <h2 className="px-1 text-[18px] font-extrabold tracking-[-0.02em] text-ink">Document checklist</h2>
          <p className="px-1 text-[13px] text-ink-3">Open a document to change it.</p>
          <ul className="mt-2 divide-y divide-hairline">
            {d.map((x) => (
              <li key={x.id}>
                <details className="group px-1">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-2.5 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0"><span className="block font-bold text-ink">{x.name}</span><span className="block text-[13px] text-ink-3">{line(x)}</span></span>
                    <span className="flex shrink-0 items-center gap-1 text-[14px] font-bold text-green">{manage ? 'Edit' : 'Details'}<ChevronDown className="size-4 group-open:rotate-180" aria-hidden /></span>
                  </summary>
                  <div className="flex max-w-md flex-col gap-2 pb-4">
                    <p className="text-[14px] text-ink-3">{x.explain}</p>
                    <Checkbox label="Required" checked={x.required} onChange={(v) => upd(x.id, { required: v })} disabled={!manage} />
                    <Checkbox label="Has a template" checked={x.has_template} onChange={(v) => upd(x.id, { has_template: v })} disabled={!manage} />
                    <TextField label="Max size (MB)" type="number" min={1} max={5} value={x.max_mb} onChange={(e) => upd(x.id, { max_mb: Number(e.target.value) })} disabled={!manage} helper={`1 to 5 MB. File types: ${x.file_types.join(', ')}`} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </Tile>
        {manage ? (
          <div className={cn('flex flex-col gap-2 rounded-card bg-tile p-3 md:flex-row md:items-center md:justify-between md:pl-5', dirty && 'sticky bottom-4 z-30 shadow-float lg:mr-24')}>
            <p className={cn('text-[14px]', dirty ? 'font-bold text-wait-fg' : 'text-ink-3')} aria-live="polite">{dirty ? 'You have unsaved changes.' : 'No unsaved changes.'}</p>
            <Button onClick={save} loading={busy} loadingText="Saving…" className="w-full md:w-auto">Save filing guide</Button>
          </div>
        ) : <Callout tone="info">Editing needs Info · Manage.</Callout>}
      </div>
      <Tile className="lg:col-span-4">
        <TileHeader title="Versions" sub="Each save adds one." />
        <ul className="divide-y divide-hairline">
          {versions.map((v, i) => <li key={v.at + i} className="py-2 text-[14px]"><span className="block font-semibold text-ink">{i === 0 ? 'Current' : `Version ${versions.length - i}`}</span><span className="tabular text-ink-3">{fmtDateTime(v.at)} by {v.by}</span></li>)}
        </ul>
      </Tile>
    </div>
  );
}

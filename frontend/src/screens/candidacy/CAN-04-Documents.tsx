// CAN-04 · Wizard 3 of 5 · Documents · /me/candidacy/file/documents · P1 (ref 24)
// Purpose: upload the required documents; what is still needed comes first. Permission: signed-in student. API: getMyApplication, uploadDocument, saveDraft.
import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button, Pill, DOCUMENT_PILL, Tile } from '@/components/ui';
import { Dialog, useToast } from '@/components/patterns';
import { FilingGate, UploadButton, WizardFrame, useAutosave, stepPath, type MyApp } from '@/components/patterns/candidacy/Wizard';
import { navigate } from '@/lib/router';
import { saveDraft, uploadDocument } from '@/mock/api';

const textLink = 'press inline-flex min-h-11 items-center rounded-lg text-[0.875rem] font-bold text-green underline-offset-4 hover:underline';

function Step({ d }: { d: MyApp }) {
  const toast = useToast();
  const a = d.application;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const [sample, setSample] = useState(false);
  const save = useAutosave({ draft_step: 3 }, `${JSON.stringify(a?.documents)}`, !!a);
  const upload = async (reqId: string, f: { name: string; size_mb: number }) => {
    setBusy(reqId);
    setErrors((e) => ({ ...e, [reqId]: '' }));
    const r = await uploadDocument({ requirement_id: reqId, file_name: f.name, size_mb: f.size_mb });
    setBusy(null);
    if (r.ok) setSizes((s) => ({ ...s, [reqId]: f.size_mb }));
    else setErrors((e) => ({ ...e, [reqId]: r.error.message }));
  };
  const docOf = (id: string) => a?.documents.find((x) => x.requirement_id === id);
  const isDone = (id: string) => (docOf(id)?.status ?? 'missing') !== 'missing';
  const needed = d.requirements.filter((r) => !isDone(r.id));
  const done = d.requirements.filter((r) => isDone(r.id));
  const firstOpen = needed[0] ?? d.requirements[0];
  const next = async () => { await saveDraft({ draft_step: 4 }); navigate(stepPath(4)); };

  const row = (r: MyApp['requirements'][number]) => {
    const doc = docOf(r.id);
    const uploaded = isDone(r.id);
    const pill = DOCUMENT_PILL[doc?.status ?? 'missing'];
    return (
      <li key={r.id} className="py-3.5 last:pb-0">
        <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
          <div className="min-w-0 grow basis-48">
            <p className="font-bold text-ink">{r.name}</p>
            <p className="text-[0.875rem] break-words text-ink-3">{uploaded && doc?.file_name ? `${doc.file_name}${sizes[r.id] ? ` · ${sizes[r.id].toFixed(1)} MB` : ''}` : r.explain}</p>
          </div>
          {uploaded && <Pill tone={pill.tone}>{pill.label}</Pill>}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          <UploadButton label={busy === r.id ? 'Uploading…' : uploaded ? 'Replace' : 'Upload'} variant={uploaded ? 'secondary' : 'tonal'} disabled={busy !== null} ariaLabel={`${uploaded ? 'Replace' : 'Upload'} ${r.name}`}
            accept={r.file_types.map((t) => `.${t}`).join(',') + (r.file_types.includes('jpg') ? ',.jpeg' : '')} onPick={(f) => upload(r.id, f)} />
          {r.has_template && <button type="button" className={textLink} aria-label={`Download template: ${r.name}`} onClick={() => toast({ title: 'Template downloaded', body: `${r.name} (demo)`, tone: 'info' })}>Download template</button>}
        </div>
        {errors[r.id] && <p role="alert" className="mt-2 text-[0.875rem] font-semibold text-danger-fg">{errors[r.id]}</p>}
      </li>
    );
  };

  return (
    <WizardFrame id="CAN-04" step={3} eyebrow={`Certificate of candidacy · ${d.election.short_name} ${d.position?.name ?? ''}`} title="Upload documents" save={save} back={stepPath(2)} next={{ label: 'Save and continue', onClick: next }}>
      <p className="-mt-2 flex flex-wrap items-center gap-x-4 text-[0.9375rem] text-ink-2">
        <span>PDF, JPG or PNG, up to 5 MB each.</span>
        <button type="button" className={textLink} onClick={() => setSample(true)}>See a sample scan</button>
      </p>
      <Tile>
        <h2 className="text-[1.125rem] font-extrabold text-ink">{needed.length ? `Still needed (${needed.length})` : 'Everything is uploaded'}</h2>
        {needed.length ? <ul className="divide-y divide-hairline">{needed.map(row)}</ul>
          : <p className="mt-1 flex items-center gap-2 text-ink-2"><Check className="size-5 text-green" aria-hidden />Continue to your contact details.</p>}
      </Tile>
      {done.length > 0 && (
        <Tile>
          <h2 className="text-[1.125rem] font-extrabold text-ink">Uploaded ({done.length})</h2>
          <ul className="divide-y divide-hairline">{done.map(row)}</ul>
        </Tile>
      )}
      <button type="button" className="min-h-11 justify-self-start text-[0.8125rem] font-semibold text-ink-3-grey underline underline-offset-4" onClick={() => upload(firstOpen.id, { name: 'big-scan.pdf', size_mb: 7 })}>Demo: try a 7 MB file</button>
      <Dialog open={sample} onClose={() => setSample(false)} title="Sample scan" footer={<Button variant="tonal" onClick={() => setSample(false)}>Close</Button>}>
        <div className="mb-3 rounded-2xl bg-tile-sunk p-5">
          <div className="mx-auto grid w-40 gap-2"><span className="h-2 rounded bg-[#DCDCE0]" /><span className="h-2 rounded bg-[#DCDCE0]" /><span className="h-2 w-2/3 rounded bg-[#DCDCE0]" /><span className="mt-2 h-8 rounded bg-green-light" /></div>
        </div>
        Flat on a table, all four corners visible, text readable, no shadows. This is a sample, not a real document.
      </Dialog>
    </WizardFrame>
  );
}

export default function Documents() { return <FilingGate>{(d) => <Step d={d} />}</FilingGate>; }

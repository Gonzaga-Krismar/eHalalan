// CAN-07 · Fix deficiencies · /me/candidacy/fix · P1
// Purpose: replace only the documents ELECOM flagged. Permission: signed-in student. API: getMyApplication, fixDeficiency.
import { useState } from 'react';
import { Check, ChevronDown, Lock } from 'lucide-react';
import { Button, PageHeader, Tile } from '@/components/ui';
import { EmptyState, ScreenState, useToast } from '@/components/patterns';
import { UploadButton, type MyApp } from '@/components/patterns/candidacy/Wizard';
import { useApi } from '@/lib/useApi';
import { Link, navigate } from '@/lib/router';
import { cn, fmtDateTime } from '@/lib/format';
import { fixDeficiency, getMyApplication } from '@/mock/api';

function Fix({ d }: { d: MyApp }) {
  const toast = useToast();
  const a = d.application;
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [showLocked, setShowLocked] = useState(false);
  if (!a || a.status !== 'needs_fixing') {
    return <Tile pad="lg"><EmptyState title="Nothing to fix" body="ELECOM hasn't asked you to fix anything right now." action={<Button to="/me/candidacy" variant="tonal">Back to my tracker</Button>} /></Tile>;
  }
  const flagged = a.documents.filter((x) => x.status === 'needs_fixing');
  const flaggedReqs = d.requirements.filter((r) => flagged.some((f) => f.requirement_id === r.id));
  const locked = d.requirements.filter((r) => !flagged.some((f) => f.requirement_id === r.id));
  const ready = flaggedReqs.every((r) => picked[r.id]);
  const submit = async () => {
    setBusy(true);
    for (const f of flagged) {
      const r = await fixDeficiency({ requirement_id: f.requirement_id, file_name: picked[f.requirement_id] });
      if (!r.ok) { setErrs({ [f.requirement_id]: r.error.message }); setBusy(false); return; }
    }
    setBusy(false);
    toast({ title: 'Fixes submitted', body: 'Your application is under review again.', tone: 'success' });
    navigate('/me/candidacy');
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[0.9375rem] text-ink-2">Replace {flagged.length > 1 ? `${flagged.length} documents` : 'one document'} by <b className="text-ink">{a.fix_by ? fmtDateTime(a.fix_by) : 'the deadline'}</b>.</p>
      {flaggedReqs.map((r) => {
        const doc = a.documents.find((x) => x.requirement_id === r.id);
        return (
          <Tile key={r.id} className="flex flex-col items-start gap-3">
            <h2 className="text-[1.125rem] font-extrabold text-ink">{r.name}</h2>
            {doc?.note && <p className="w-full rounded-input bg-wait-bg p-3 text-[0.9375rem] text-wait-fg"><b>What to fix: </b>{doc.note}</p>}
            <p className="text-[0.875rem] text-ink-3">{r.explain} PDF, JPG or PNG, up to {r.max_mb} MB.</p>
            <UploadButton label={picked[r.id] ? 'Choose a different file' : 'Choose new file'} variant={picked[r.id] ? 'secondary' : flaggedReqs.length === 1 ? 'primary' : 'tonal'} ariaLabel={`Choose new file for ${r.name}`}
              onPick={(f) => { if (f.size_mb > r.max_mb) setErrs({ ...errs, [r.id]: `This file is ${Math.round(f.size_mb * 10) / 10} MB. The limit is ${r.max_mb} MB.` }); else { setPicked({ ...picked, [r.id]: f.name }); setErrs({ ...errs, [r.id]: '' }); } }} />
            {picked[r.id] && <p role="status" className="flex items-start gap-2 text-[0.9375rem] font-bold break-all text-ink"><Check className="mt-0.5 size-5 shrink-0 text-green" aria-hidden />Ready to send: {picked[r.id]}</p>}
            {errs[r.id] && <p role="alert" className="text-[0.875rem] font-semibold text-danger-fg">{errs[r.id]}</p>}
          </Tile>
        );
      })}
      {ready
        ? <Button size="lg" full loading={busy} loadingText="Submitting…" onClick={submit}>Submit fixes</Button>
        : <p className="text-center text-[0.9375rem] font-semibold text-ink-2">Choose a new file to continue.</p>}
      <div className="border-t border-ink-4/30 pt-1">
        <button type="button" aria-expanded={showLocked} onClick={() => setShowLocked((s) => !s)} className="press inline-flex min-h-11 items-center gap-2 rounded-lg text-[0.875rem] font-bold text-ink-2">
          <Lock className="size-4" aria-hidden />{locked.length} other documents are locked<ChevronDown className={cn('size-4 transition-transform', showLocked && 'rotate-180')} aria-hidden />
        </button>
        {showLocked && <ul className="list-disc pl-9 text-[0.875rem] text-ink-3">{locked.map((r) => <li key={r.id}>{r.name}</li>)}</ul>}
      </div>
      <Link to="/me/candidacy" className="inline-flex min-h-11 items-center self-start text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline">Back to my tracker</Link>
    </div>
  );
}

export default function FixDeficiencies() {
  const q = useApi(() => getMyApplication(), []);
  return (
    <div data-screen="CAN-07" className="mx-auto max-w-[640px]">
      <PageHeader eyebrow={q.data?.application?.reference ?? 'Your candidacy'} title="Fix your documents" />
      <ScreenState q={q}>{(d) => <Fix d={d} />}</ScreenState>
    </div>
  );
}

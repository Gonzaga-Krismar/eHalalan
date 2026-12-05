// CAN-08 · Campaign materials · /me/candidacy/materials · P2
// Purpose: see what was sent and its status, then send another poster/video link. Permission: signed-in student candidate. API: listMyMaterials, submitMaterial.
import { useState } from 'react';
import { Image, Video } from 'lucide-react';
import { Button, Callout, PageHeader, Pill, Segmented, TextField, Tile } from '@/components/ui';
import { ScreenState, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { Link } from '@/lib/router';
import { cn, fmtDay } from '@/lib/format';
import { listMyMaterials, submitMaterial } from '@/mock/api';

const PILL = { pending: { tone: 'review', label: 'Pending' }, approved: { tone: 'ready', label: 'Approved' }, rejected: { tone: 'problem', label: 'Rejected' } } as const;
const h2 = 'text-[1.0625rem] font-extrabold text-ink';

export default function Materials() {
  const toast = useToast();
  const q = useApi(() => listMyMaterials(), []);
  const [kind, setKind] = useState<'image' | 'video'>('image');
  const [url, setUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    const r = await submitMaterial({ kind, url, caption });
    setBusy(false);
    if (r.ok) { setUrl(''); setCaption(''); setErrs({}); toast({ title: 'Sent for approval', body: 'ELECOM will review it. It shows on your profile once approved.', tone: 'success' }); }
    else { setErrs(r.error.fields ?? {}); if (!r.error.fields) toast({ title: r.error.message, tone: 'error' }); }
  };
  return (
    <div data-screen="CAN-08" className="mx-auto max-w-[640px] lg:max-w-[1040px]">
      <PageHeader eyebrow="Your candidacy" title="Campaign materials" sub="Posters and videos for voters. ELECOM approves each one first." />
      <ScreenState q={q}>
        {(d) => {
          const canAdd = !d.locked && d.eligible;
          return (
            <div className="flex flex-col gap-3">
              {d.locked && <Callout tone="info">Materials are locked since the ballot lock. You can still see what you sent.</Callout>}
              {!d.locked && !d.eligible && <Callout tone="info">You can add materials once your application is approved.</Callout>}
              <div className={cn('flex flex-col gap-3', canAdd && 'lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-5')}>
                <Tile>
                  <h2 className={h2}>Your materials</h2>
                  {d.items.length === 0 ? <p className="mt-1 text-[0.9375rem] text-ink-3">Nothing sent yet. Approved materials show on your public profile.</p> : (
                    <ul className="divide-y divide-hairline">
                      {d.items.map((m) => (
                        <li key={m.id} className="flex items-start gap-3 py-3">
                          {m.kind === 'image' ? <Image className="mt-0.5 size-5 shrink-0 text-green" aria-label="Image" /> : <Video className="mt-0.5 size-5 shrink-0 text-green" aria-label="Video" />}
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-ink">{m.caption}</p>
                            <p className="text-[0.8125rem] break-all text-ink-3">{m.url} · {fmtDay(m.submitted_at)}</p>
                            {m.reason && <p className="mt-1 text-[0.875rem] font-semibold text-danger-fg">Why: {m.reason}</p>}
                          </div>
                          <Pill tone={PILL[m.status].tone}>{PILL[m.status].label}</Pill>
                        </li>
                      ))}
                    </ul>
                  )}
                </Tile>
                {canAdd && (
                  <Tile>
                    <h2 className={h2}>Add a material</h2>
                    <form className="mt-3 flex flex-col gap-3" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
                      <div><p className="mb-1.5 text-[0.875rem] font-bold text-ink">Type</p><Segmented label="Type" value={kind} onChange={setKind} options={[{ value: 'image', label: 'Image' }, { value: 'video', label: 'Video' }]} /></div>
                      <TextField label={`Link to the ${kind}`} inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} error={errs.url} placeholder="https://" />
                      <TextField label="Caption" value={caption} onChange={(e) => setCaption(e.target.value)} error={errs.caption} />
                      <Button type="submit" size="lg" loading={busy} loadingText="Sending…" full>Send for approval</Button>
                    </form>
                  </Tile>
                )}
              </div>
              <Link to="/me/candidacy" className="inline-flex min-h-11 items-center self-start text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline">Back to my tracker</Link>
            </div>
          );
        }}
      </ScreenState>
    </div>
  );
}

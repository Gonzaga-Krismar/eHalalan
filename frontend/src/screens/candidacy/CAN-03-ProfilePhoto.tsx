// CAN-03 · Wizard 2 of 5 · Profile and photo helper · /me/candidacy/file/profile · P1
// Purpose: bio, platform points and a photo with live card preview. Permission: signed-in student. API: getMyApplication, saveDraft.
import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Avatar, Button, TextArea, Tile, partyKey } from '@/components/ui';
import { FilingGate, UploadButton, WizardFrame, useAutosave, stepPath, wordCount, type MyApp } from '@/components/patterns/candidacy/Wizard';
import { navigate } from '@/lib/router';
import { saveDraft } from '@/mock/api';

const h2 = 'text-[1.125rem] font-extrabold text-ink';

function Step({ d }: { d: MyApp }) {
  const a = d.application;
  const [bio, setBio] = useState(a?.profile.bio ?? '');
  const [points, setPoints] = useState<string[]>(() => { const p = (a?.profile.platform ?? '').split(';').map((s) => s.trim()).filter(Boolean); return p.length ? p : ['']; });
  const [photo, setPhoto] = useState<string | null>(a?.profile.photo_ready ? 'Photo on file' : null);
  const [zoom, setZoom] = useState(100);
  const [bioErr, setBioErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const words = wordCount(bio);
  const patch = { profile: { bio, platform: points.map((p) => p.trim()).filter(Boolean).join('; '), photo_ready: !!photo } };
  const save = useAutosave(patch, JSON.stringify(patch), words <= 300);
  const next = async () => {
    const problem = !bio.trim() ? 'Write a short bio to continue.' : words > 300 ? 'Your bio is over 300 words. Shorten it to continue.' : null;
    if (problem) { setBioErr(problem); document.getElementById('can-bio')?.focus(); return; }
    setBusy(true);
    const r = await saveDraft({ ...patch, draft_step: 3 });
    setBusy(false);
    if (r.ok) navigate(stepPath(3)); else setBioErr(r.error.message);
  };
  const me = d.person;
  return (
    <WizardFrame id="CAN-03" step={2} eyebrow="Certificate of candidacy" title="Your profile" save={save} back={stepPath(1)} next={{ label: 'Save and continue', onClick: next, loading: busy }}>
      <Tile>
        <h2 className={h2}>Photo</h2>
        <p className="text-[0.875rem] text-ink-3">A clear, front-facing photo on a plain background.</p>
        <div className="mt-3 flex items-center gap-4">
          <div className="shrink-0 overflow-hidden rounded-2xl" style={{ width: 88, height: 88 }}>
            <div style={{ transform: `scale(${zoom / 100})` }} className="origin-center"><Avatar initials={me.initials} party={partyKey(a?.party_id)} size={88} shape="photo" /></div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-ink">{me.display_name}</p>
            <p className="text-[0.875rem] text-ink-3">{d.positions.find((p) => p.id === a?.position_id)?.name ?? 'Position not chosen'} · {d.party?.name ?? 'Independent'}</p>
            <p className="text-[0.8125rem] text-ink-3">Preview of your card.</p>
          </div>
        </div>
        {photo && (
          <label className="mt-3 flex flex-col text-[0.875rem] font-bold text-ink">Zoom the photo
            <input type="range" min={100} max={200} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="h-11 accent-green" />
          </label>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <UploadButton label={photo ? 'Replace photo' : 'Upload photo'} variant="tonal" accept=".jpg,.jpeg,.png" onPick={(f) => setPhoto(f.name)} />
          {photo && <span className="min-w-0 text-[0.8125rem] break-all text-ink-3">{photo}</span>}
        </div>
      </Tile>
      <Tile>
        <TextArea id="can-bio" label="Short bio" rows={5} value={bio} onChange={(e) => { setBio(e.target.value); setBioErr(null); }} error={bioErr ?? (words > 300 ? 'Your bio is over 300 words.' : null)}
          helper={<span className="tabular">{words} of 300 words. Shown on your public profile.</span>} />
      </Tile>
      <Tile>
        <h2 className={h2}>Platform points</h2>
        <p className="mb-3 text-[0.875rem] text-ink-3">Up to 6 short points. One idea each.</p>
        <div className="grid gap-3">
          {points.map((p, i) => (
            <div key={i} className="flex items-end gap-2">
              <TextArea wrapClassName="flex-1" className="min-h-16!" rows={2} label={`Point ${i + 1}`} value={p} onChange={(e) => setPoints(points.map((x, j) => (j === i ? e.target.value.replace(/[\n;]+/g, ' ') : x)))} />
              {points.length > 1 && <button type="button" aria-label={`Remove point ${i + 1}`} onClick={() => setPoints(points.filter((_, j) => j !== i))} className="press mb-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-3 hover:bg-field"><Trash2 className="size-5" aria-hidden /></button>}
            </div>
          ))}
          {points.length < 6 && <Button variant="tonal" size="md" className="justify-self-start" icon={<Plus className="size-4" />} onClick={() => setPoints([...points, ''])}>Add a point</Button>}
        </div>
      </Tile>
    </WizardFrame>
  );
}

export default function ProfilePhoto() { return <FilingGate>{(d) => <Step d={d} />}</FilingGate>; }

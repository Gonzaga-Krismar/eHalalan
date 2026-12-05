// CAN-10 · Party registration · /me/party/register · P2
// Purpose: register a party for ELECOM approval. Permission: party representative. API: getMyParty, registerParty.
import { useState } from 'react';
import { Button, Callout, ErrorSummary, PageHeader, RadioGroup, TextArea, TextField, Tile, PARTY_STYLE, type PartyKey } from '@/components/ui';
import { ScreenState, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { navigate } from '@/lib/router';
import { getMyParty, registerParty } from '@/mock/api';

const COLORS = [['alpha', 'Green'], ['beta', 'Blue'], ['gamma', 'Purple'], ['ind', 'Gold']] as const;
const h2 = 'text-[1.125rem] font-extrabold text-ink';

export default function PartyRegistration() {
  const toast = useToast();
  const q = useApi(() => getMyParty(), []);
  const [f, setF] = useState({ name: '', acronym: '', platform: '', officers: ['', '', ''] });
  const [color, setColor] = useState<'alpha' | 'beta' | 'gamma' | 'ind'>('alpha');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    const r = await registerParty({ name: f.name, acronym: f.acronym, color_key: color, officers: f.officers, platform: f.platform });
    setBusy(false);
    if (r.ok) { toast({ title: 'Sent to ELECOM', body: 'Your party is pending approval.', tone: 'success' }); navigate('/me/party'); }
    else setErrs(r.error.fields ?? { form: r.error.message });
  };
  return (
    <div data-screen="CAN-10" className="mx-auto max-w-[640px]">
      <PageHeader eyebrow="Party" title="Register a party" sub="ELECOM checks it before candidates can join." />
      <ScreenState q={q}>
        {(d) => d.party && d.party.status !== 'rejected' ? (
          <Tile className="flex flex-col items-start gap-3">
            <p className="text-ink-2">You already represent <b className="text-ink">{d.party.name}</b>. It is {d.party.status === 'approved' ? 'approved' : 'waiting for ELECOM'}.</p>
            <Button size="lg" to="/me/party" className="max-md:w-full">Open my party</Button>
          </Tile>
        ) : (
          <form noValidate className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
            {d.party?.status === 'rejected' && <Callout tone="warning">Your earlier party was rejected: {d.party.decision_reason} You can register again below.</Callout>}
            {Object.keys(errs).length > 0 && <ErrorSummary errors={Object.entries(errs).map(([id, message]) => ({ id, message }))} />}
            <Tile className="flex flex-col gap-4">
              <h2 className={h2}>About the party</h2>
              <TextField id="name" label="Party name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} error={errs.name} />
              <TextField id="acronym" label="Acronym" value={f.acronym} onChange={(e) => setF({ ...f, acronym: e.target.value })} error={errs.acronym} />
              <RadioGroup label="Colour" name="color" value={color} onChange={(v) => setColor(v as PartyKey as typeof color)}
                options={COLORS.map(([k, l]) => ({ value: k, label: (<span className="inline-flex items-center gap-2"><span aria-hidden className="size-3 rounded-full" style={{ background: PARTY_STYLE[k].dot }} />{l}</span>) }))} />
              <TextField label="Logo" optional type="file" accept="image/*" helper="PNG or JPG." />
              <TextArea label="Platform" rows={3} value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })} />
            </Tile>
            <Tile className="flex flex-col gap-4">
              <div>
                <h2 className={h2}>Officers</h2>
                <p className="text-[0.875rem] text-ink-3">List at least 3 officers. ELECOM checks the list before approving.</p>
              </div>
              {f.officers.map((o, i) => <TextField key={i} id={i === 0 ? 'officers' : undefined} label={`Officer ${i + 1}`} value={o} error={i === 0 ? errs.officers : undefined} onChange={(e) => setF({ ...f, officers: f.officers.map((x, j) => (j === i ? e.target.value : x)) })} />)}
              <Button variant="tonal" size="md" className="self-start" onClick={() => setF({ ...f, officers: [...f.officers, ''] })}>Add an officer</Button>
            </Tile>
            <Button type="submit" size="lg" full loading={busy} loadingText="Sending…">Send for approval</Button>
          </form>
        )}
      </ScreenState>
    </div>
  );
}

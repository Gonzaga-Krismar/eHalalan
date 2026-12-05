// CAN-02 · Wizard 1 of 5 · Position and party · /me/candidacy/file/position · P1
// Purpose: choose what you run for and with which party. Permission: signed-in student. API: getMyApplication, saveDraft.
import { useState } from 'react';
import { Callout, RadioGroup, SelectField, Tile } from '@/components/ui';
import { FilingGate, WizardFrame, useAutosave, stepPath, type MyApp } from '@/components/patterns/candidacy/Wizard';
import { navigate } from '@/lib/router';
import { saveDraft } from '@/mock/api';

function Step({ d }: { d: MyApp }) {
  const a = d.application;
  const [pos, setPos] = useState(a?.position_id ?? '');
  const [party, setParty] = useState<string>(a ? a.party_id ?? 'ind' : '');
  const [posErr, setPosErr] = useState('');
  const [partyErr, setPartyErr] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const patch = { position_id: pos || undefined, party_id: party ? (party === 'ind' ? null : party) : undefined };
  const save = useAutosave(patch, `${pos}|${party}`, !!pos);
  const next = async () => {
    if (!pos) { setPosErr('Choose a position to continue.'); document.getElementById('can-position')?.focus(); return; }
    if (!party) { setPartyErr('Choose a party, or Independent.'); document.querySelector<HTMLInputElement>('input[name="party"]')?.focus(); return; }
    setBusy(true);
    const r = await saveDraft({ ...patch, draft_step: 2 });
    setBusy(false);
    if (r.ok) navigate(stepPath(2)); else setErr(r.error.message);
  };
  return (
    <WizardFrame id="CAN-02" step={1} eyebrow="Certificate of candidacy" title="Position and party" save={save} back="/me/candidacy/start" next={{ label: 'Save and continue', onClick: next, loading: busy }}>
      {err && <Callout tone="error"><span role="alert">{err}</span></Callout>}
      <Tile className="flex flex-col gap-5">
        <SelectField id="can-position" label="Position you are running for" helper="You can file for one position." error={posErr || null} value={pos} onChange={(e) => { setPos(e.target.value); setPosErr(''); }}>
          <option value="" disabled>Choose a position</option>
          {d.positions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </SelectField>
        <div>
          <RadioGroup label="Party" name="party" value={party || null} onChange={(v) => { setParty(v); setPartyErr(''); }}
            options={[...d.parties.map((p) => ({ value: p.id, label: p.name, description: p.platform })), { value: 'ind', label: 'Independent', description: 'No party. Nobody needs to confirm you.' }]} />
          {partyErr && <p role="alert" className="mt-1 text-[0.8125rem] font-semibold text-danger-fg">{partyErr}</p>}
        </div>
      </Tile>
      {party && party !== 'ind' && <Callout tone="info">Your slate spot will show as "Waiting for party" until the party representative confirms. If they decline, you can switch to Independent before filing closes.</Callout>}
    </WizardFrame>
  );
}

export default function PositionParty() {
  return <FilingGate>{(d) => <Step d={d} />}</FilingGate>;
}

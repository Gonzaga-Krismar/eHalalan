// TAL-05 · Ties · /console/tally/ties · P2
// Purpose: record how a tie was resolved (method comes from the election's rule) so the public note can show it.
// Permission: Tally manage. API: listTies, recordTieResolution.
import { useState } from 'react';
import { Scale } from 'lucide-react';
import { PageHeader, Tile, Button, Pill, TextField, TextArea, RadioGroup, Callout } from '@/components/ui';
import { ScreenState, Dialog, EmptyState, useToast } from '@/components/patterns';
import { TallyTabs } from '@/components/patterns/records/AreaTabs';
import { Facts } from '@/components/patterns/records/bits';
import { useApi } from '@/lib/useApi';
import { listTies, recordTieResolution, methodLabel } from '@/mock/api';
import { Link } from '@/lib/router';
import { fmtNumber, fmtDay } from '@/lib/format';

type Tie = NonNullable<ReturnType<typeof useTies>['data']>[number];
function useTies() { return useApi(() => listTies(), []); }

function ResolveDialog({ tie, onClose }: { tie: Tie | null; onClose: () => void }) {
  const toast = useToast();
  const [winner, setWinner] = useState('');
  const [on, setOn] = useState('2027-04-30');
  const [note, setNote] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  if (!tie) return null;
  const submit = async () => {
    setBusy(true);
    const r = await recordTieResolution({ election_id: tie.election.id, position_id: tie.position.id, winner_id: winner, on, note });
    setBusy(false);
    if (!r.ok) { setErrs(r.error.fields ?? {}); if (!r.error.fields) toast({ title: "Couldn't save", body: r.error.message, tone: 'error' }); return; }
    toast({ title: 'Tie resolution recorded', body: 'The public results note now shows the outcome.', tone: 'success' });
    onClose();
  };
  return (
    <Dialog open onClose={onClose} title={`Record the resolution: ${tie.position.name}`}
      footer={<><Button variant="secondary" className="bg-field" onClick={onClose}>Cancel</Button><Button loading={busy} loadingText="Saving" onClick={submit}>Record and publish the note</Button></>}>
      <div className="flex flex-col gap-4">
        <Callout tone="warning">The winner and your note appear on the public results and cannot be edited here afterwards.</Callout>
        <p className="text-[14px] text-ink-3">Rule for this election: <b className="text-ink">{methodLabel(tie.method)}</b></p>
        <RadioGroup name="tie-winner" label="Who won" value={winner || null} onChange={setWinner} options={tie.candidates.map((c) => ({ value: c.id, label: c.name, description: c.party_name ?? 'Independent' }))} />
        {errs.winner && <p role="alert" className="text-[13px] font-semibold text-danger-fg">{errs.winner}</p>}
        <TextField label="Date decided" type="date" value={on} onChange={(e) => setOn(e.target.value)} error={errs.on} />
        <TextArea label="How it was decided" helper="One or two sentences. This is shown publicly." value={note} onChange={(e) => setNote(e.target.value)} error={errs.note} />
      </div>
    </Dialog>
  );
}

export default function Ties() {
  const q = useTies();
  const [tie, setTie] = useState<Tie | null>(null);
  return (
    <div data-screen="TAL-05">
      <TallyTabs active="ties" />
      <PageHeader eyebrow="Tally" title="Ties" sub="When candidates have the same number of votes, the election's rule decides. Record the outcome here." />
      <ScreenState q={q} empty={(l) => l.length === 0} emptyView={<Tile><EmptyState icon={<Scale />} title="No ties" body="No race ended level. There is nothing to resolve." action={<Button variant="tonal" to="/console/tally/checks">Back to the checks</Button>} /></Tile>}>{(list) => {
        const first = list.find((t) => !t.resolved);
        return (
          <div className="grid max-w-3xl gap-3 md:gap-4">
            {list.map((t) => (
              <Tile key={t.position.id} aria-labelledby={`tie-${t.position.id}`}>
                <h2 id={`tie-${t.position.id}`} className="text-[20px] leading-6 font-extrabold tracking-[-0.02em] text-ink">{t.position.name}</h2>
                <p className="mt-0.5 text-[14px] text-ink-3">{t.election.name}</p>
                <div className="mt-2"><Pill tone={t.resolved ? 'ready' : 'waiting'}>{t.resolved ? 'Resolved' : 'Needs a decision'}</Pill></div>
                <Facts className="mt-3 border-t border-hairline" items={[
                  ...t.candidates.map((c): [string, string] => [`${c.name} · ${c.party_name ?? 'Independent'}`, `${fmtNumber(t.votes)} votes`]),
                  ['Rule for this election', methodLabel(t.method)],
                ]} />
                {t.resolved ? (
                  <p className="mt-3 border-t border-hairline pt-3 text-[15px] text-ink-2"><b className="text-ink">{t.winner_name}</b> won by {methodLabel(t.method).toLowerCase()} on {fmtDay(t.resolved.on + 'T12:00:00+08:00')}. {t.resolved.note}</p>
                ) : (
                  <div className="mt-2 border-t border-hairline pt-4">
                    <p className="mb-3 text-[14px] text-ink-2">Record this only after ELECOM has decided. The outcome is shown publicly with the results.</p>
                    <Button className="w-full sm:w-auto" variant={t === first ? 'primary' : 'tonal'} onClick={() => setTie(t)}>Record resolution</Button>
                  </div>
                )}
              </Tile>
            ))}
            <p><Link to="/console/tally/certify/el-ssc-2027" className="inline-flex min-h-11 items-center text-[15px] font-bold text-green underline underline-offset-4">See the full results in Certify</Link></p>
            <ResolveDialog key={tie?.position.id ?? 'none'} tie={tie} onClose={() => setTie(null)} />
          </div>
        );
      }}</ScreenState>
    </div>
  );
}

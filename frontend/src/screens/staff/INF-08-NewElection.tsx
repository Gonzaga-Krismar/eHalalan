// INF-08 · New election from previous · /console/info/elections/new · P3
// Purpose: start a new election from an earlier one (BR-07): positions copied; candidates, voters and results are not.
// Permission: Info·Manage. API: listConsoleElections, createElectionFromPrevious.
import { useState } from 'react';
import { ArrowLeft, Check, X } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button, TextField, SelectField, Callout } from '@/components/ui';
import { ScreenState, ConfirmDialog, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { listConsoleElections, createElectionFromPrevious } from '@/mock/api';
import { navigate } from '@/lib/router';
import type { ConsoleElectionRow } from '@/mock/api';

export default function NewElection() {
  const q = useApi(() => listConsoleElections(), []);
  return (
    <div data-screen="INF-08">
      <Button variant="text" to="/console/info/elections" icon={<ArrowLeft className="size-4" aria-hidden />}>All elections</Button>
      <PageHeader eyebrow="Info · Elections" title="New election from previous" />
      <ScreenState q={q}>{(rows) => <Form rows={rows} />}</ScreenState>
    </div>
  );
}

function Form({ rows }: { rows: ConsoleElectionRow[] }) {
  const toast = useToast();
  const [src, setSrc] = useState(rows.find((r) => r.id === 'el-ssc-2027')?.id ?? rows[0]?.id ?? '');
  const [name, setName] = useState('SSC General Election 2028');
  const [date, setDate] = useState('2028-04-27');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState(false);
  const s = rows.find((r) => r.id === src);
  const copied = ['Positions and seats', 'Ballot order and question text', 'Eligibility rules', 'Candidacy rules and document checklist', 'Milestone dates, shifted to the new voting day'];
  const not = ['Candidates and applications', 'Voters and the voter list', 'Ballots and turnout', 'Results, cases and audit history'];
  return (
    <div className="grid gap-3 lg:grid-cols-12 lg:items-start lg:gap-4">
      <Tile className="lg:col-span-5">
        <TileHeader title="Start from" />
        <div className="flex flex-col gap-4">
          <SelectField label="Previous election" value={src} onChange={(e) => setSrc(e.target.value)}>{rows.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</SelectField>
          <TextField label="Name of the new election" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
          <TextField label="Voting day" type="date" value={date} onChange={(e) => setDate(e.target.value)} error={errors.voting_date} helper="Other dates move by the same amount. You can change them later." />
          <Button onClick={() => setConfirm(true)} disabled={!s} full>Create election</Button>
        </div>
      </Tile>
      <Tile className="lg:col-span-7">
        <TileHeader title="What happens" sub={s ? `${s.positions_count} positions are copied from ${s.name}.` : undefined} />
        <div className="grid gap-5 md:grid-cols-2">
          <section aria-labelledby="copied"><h3 id="copied" className="mb-2 text-[15px] font-extrabold text-ink">Copied</h3>
            <ul className="flex flex-col gap-2">{copied.map((c) => <li key={c} className="flex gap-2 text-[14px] text-ink-2"><Check className="mt-0.5 size-4 shrink-0 text-green" aria-hidden />{c}</li>)}</ul></section>
          <section aria-labelledby="notcopied"><h3 id="notcopied" className="mb-2 text-[15px] font-extrabold text-ink">Not copied</h3>
            <ul className="flex flex-col gap-2">{not.map((c) => <li key={c} className="flex gap-2 text-[14px] text-ink-2"><X className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden />{c}</li>)}</ul></section>
        </div>
        <Callout tone="info" className="mt-5">The new election starts in Setup with 0 candidates, 0 voters and no results.</Callout>
      </Tile>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title="Create this election?" body={`This creates ${name || 'the new election'} in Setup with the positions copied and nothing else.`} confirmLabel="Create election"
        onConfirm={async () => {
          const r = await createElectionFromPrevious({ source_id: src, name, voting_date: date });
          if (!r.ok) { setErrors(r.error.fields ?? {}); return r.error.message; }
          toast({ title: 'Election created', body: `${r.data.positions_copied} positions copied. 0 candidates, voters and results.`, tone: 'success' });
          navigate(`/console/info/elections/${r.data.election.id}`); return true;
        }} />
    </div>
  );
}

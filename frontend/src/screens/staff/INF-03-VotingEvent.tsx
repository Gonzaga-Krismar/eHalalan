// INF-03 · Voting event · /console/info/events/:id · P2
// Purpose: ballot order, SSC-first prerequisite, skippable and hours. Permission: Info·Manage. API: getConsoleEvent, saveEvent.
// Reordering uses Move up / Move down buttons (keyboard accessible).
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button, TextField, Switch, Callout } from '@/components/ui';
import { ScreenState, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { getConsoleEvent, saveEvent, useSession } from '@/mock/api';
import { hasPerm } from '@/mock/rules';
import type { Election, VotingEvent } from '@/data/types';
import type { ScreenProps } from '@/screenRegistry';

export default function VotingEventScreen({ params }: ScreenProps) {
  const q = useApi(() => getConsoleEvent(params.id), [params.id]);
  return (
    <div data-screen="INF-03">
      <PageHeader eyebrow="Info · Voting event" title={q.data?.event.name ?? 'Voting event'} sub="Which ballots students get, in what order, and when voting is open." />
      <ScreenState q={q}>{(d) => <Editor event={d.event} elections={d.elections} />}</ScreenState>
    </div>
  );
}

function Editor({ event, elections }: { event: VotingEvent; elections: Election[] }) {
  const { perms } = useSession();
  const toast = useToast();
  const manage = hasPerm(perms, 'info', 'manage');
  const [order, setOrder] = useState(event.election_ids);
  const [first, setFirst] = useState(event.prerequisite_first);
  const [skip, setSkip] = useState(event.skippable);
  const [opens, setOpens] = useState(event.opens_at.slice(11, 16));
  const [closes, setCloses] = useState(event.closes_at.slice(11, 16));
  const [grace, setGrace] = useState(event.grace_minutes);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { setOrder(event.election_ids); }, [event]);
  const name = (id: string) => elections.find((e) => e.id === id)?.name ?? id;
  const move = (i: number, d: -1 | 1) => {
    const n = [...order]; const j = i + d; if (j < 0 || j >= n.length) return;
    [n[i], n[j]] = [n[j], n[i]]; setOrder(n); setMsg(`${name(n[j])} moved to position ${j + 1}.`);
  };
  const save = async () => {
    setBusy(true);
    const day = event.voting_date;
    const r = await saveEvent({ id: event.id, patch: { election_ids: order, prerequisite_first: first, skippable: skip, grace_minutes: grace, opens_at: `${day}T${opens}:00+08:00`, closes_at: `${day}T${closes}:00+08:00` } });
    setBusy(false);
    toast(r.ok ? { title: 'Voting event saved', tone: 'success' } : { title: r.error.message, tone: 'error' });
  };
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start lg:gap-4">
      <Tile className="lg:col-span-7">
        <TileHeader title="Ballot order" sub="Students see their ballots in this order." />
        <p className="sr-only" aria-live="polite">{msg}</p>
        <ol className="flex flex-col gap-2">
          {order.map((id, i) => (
            <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-input bg-field px-4 py-2.5">
              <span className="flex min-w-[min(100%,240px)] flex-1 items-baseline gap-3 font-bold text-ink"><span className="tabular w-4 shrink-0 text-ink-3">{i + 1}</span><span>{name(id)}</span></span>
              {manage && <span className="ml-auto flex gap-2">
                <Button size="sm" variant="secondary" icon={<ArrowUp className="size-4" aria-hidden />} onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${name(id)} up`}>Up</Button>
                <Button size="sm" variant="secondary" icon={<ArrowDown className="size-4" aria-hidden />} onClick={() => move(i, 1)} disabled={i === order.length - 1} aria-label={`Move ${name(id)} down`}>Down</Button>
              </span>}
            </li>
          ))}
        </ol>
        <div className="mt-4 flex flex-col gap-1">
          <Switch label="SSC first" description="Students must finish the SSC ballot before the college ballot." checked={first} onChange={setFirst} disabled={!manage} />
          <Switch label="Ballots can be skipped" description="A student may leave a ballot blank on purpose." checked={skip} onChange={setSkip} disabled={!manage} />
        </div>
      </Tile>
      <Tile className="lg:col-span-5">
        <TileHeader title="Hours" sub={`Voting day ${new Date(event.voting_date + 'T00:00:00+08:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`} />
        <div className="flex flex-col gap-4">
          <TextField label="Opens" type="time" value={opens} onChange={(e) => setOpens(e.target.value)} disabled={!manage} />
          <TextField label="Closes" type="time" value={closes} onChange={(e) => setCloses(e.target.value)} disabled={!manage} />
          <TextField label="Grace period (minutes)" type="number" min={0} value={grace} onChange={(e) => setGrace(Number(e.target.value))} disabled={!manage} />
        </div>
      </Tile>
      <div className="lg:col-span-12">
        {!manage ? <Callout tone="info">Editing needs Info · Manage.</Callout> : <Button onClick={save} loading={busy} loadingText="Saving…" className="w-full md:w-auto">Save voting event</Button>}
      </div>
    </div>
  );
}

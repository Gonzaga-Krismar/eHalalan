// INF-02 · Election setup editor · /console/info/elections/:id · P2
// Purpose: edit one election, one section at a time (side list on desktop, "Section" select on smaller screens).
// Permission: Info·Manage. API: getElection, listColleges, getConsoleEvent, saveElection, saveEvent.
// Rules: a passed date needs a reason (BR-08); seats >= 1; after ballot lock positions are read-only (BR-04).
import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { PageHeader, Tile, Button, TextField, SelectField, Callout, Switch, ListGroup, ListRow } from '@/components/ui';
import { ScreenState, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { getElection, getConsoleEvent, listColleges, saveElection, saveEvent, useNow, useSession } from '@/mock/api';
import { cn } from '@/lib/format';
import { Link } from '@/lib/router';
import { hasPerm } from '@/mock/rules';
import type { Election, Position } from '@/data/types';
import type { ScreenProps } from '@/screenRegistry';

type Tab = 'basics' | 'dates' | 'positions' | 'eligibility' | 'candidacy' | 'voting' | 'results';
const TABS: Array<{ value: Tab; label: string }> = [
  { value: 'basics', label: 'Basics' }, { value: 'dates', label: 'Phases and dates' }, { value: 'positions', label: 'Positions' }, { value: 'eligibility', label: 'Eligibility' },
  { value: 'candidacy', label: 'Candidacy' }, { value: 'voting', label: 'Voting' }, { value: 'results', label: 'Results' },
];

export default function ElectionSetup({ params }: ScreenProps) {
  const q = useApi(() => getElection(params.id), [params.id]);
  return (
    <div data-screen="INF-02">
      <Button variant="text" to="/console/info/elections" icon={<ArrowLeft className="size-4" aria-hidden />}>All elections</Button>
      <PageHeader eyebrow="Election setup" title={q.data?.election.name ?? 'Election setup'} />
      <ScreenState q={q}>{(d) => <Editor election={d.election} positions={d.positions} />}</ScreenState>
    </div>
  );
}

const toLocal = (iso: string) => iso.slice(0, 16);
const fromLocal = (v: string) => `${v}:00+08:00`;

function Editor({ election, positions }: { election: Election; positions: Position[] }) {
  const { perms } = useSession();
  const toast = useToast();
  const now = useNow(60_000);
  const colleges = useApi(() => listColleges(), []);
  const [tab, setTab] = useState<Tab>('basics');
  const [e, setE] = useState(election);
  const [pos, setPos] = useState(positions);
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [grace, setGrace] = useState<number | null>(null);
  const event = useApi(() => getConsoleEvent('ev-2027'), []);
  const saved = JSON.stringify([election, positions]);
  // Reset only when the saved election really changes, so an unrelated store update never wipes typing.
  useEffect(() => { setE(election); setPos(positions); setReason(''); setGrace(null); }, [saved]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = JSON.stringify([e, pos]) !== saved || grace !== null;
  const at = TABS.findIndex((t) => t.value === tab);
  const go = (i: number) => { setTab(TABS[i].value); window.scrollTo({ top: 0 }); };
  const manage = hasPerm(perms, 'info', 'manage');
  const locked = election.ballot_locked;
  const passed = e.milestones.filter((m) => { const old = election.milestones.find((o) => o.key === m.key); return old && old.at !== m.at && Date.parse(old.at) < now.getTime(); });
  const matches = e.eligibility.college_id === 'all' ? colleges.data?.reduce((s, c) => s + c.voters_total, 0) : colleges.data?.find((c) => c.id === e.eligibility.college_id)?.voters_total;

  const save = async () => {
    setBusy(true); setErrors({});
    const r = await saveElection({ id: e.id, patch: { name: e.name, short_name: e.short_name, mode: e.mode, milestones: e.milestones, eligibility: e.eligibility, approvals_required: e.approvals_required, hardcopy: e.hardcopy, tie_method: e.tie_method }, positions: locked ? undefined : pos.map((p) => ({ id: p.id, name: p.name, seats: p.seats })), reason });
    if (r.ok && grace !== null) await saveEvent({ id: 'ev-2027', patch: { grace_minutes: grace } });
    setBusy(false);
    if (r.ok) toast({ title: 'Saved', body: 'Setup changes are in the audit log.', tone: 'success' });
    else { setErrors(r.error.fields ?? {}); toast({ title: r.error.message, tone: 'error' }); }
  };
  const ro = !manage;

  const related = (
    <ListGroup>
      <ListRow className="rounded-none!" to={`/console/info/elections/${e.id}/guide`} label="Filing guide" sub="Documents candidates upload" />
      <ListRow className="rounded-none!" to="/console/info/events/ev-2027" label="Voting event" sub="Ballot order and hours" />
    </ListGroup>
  );

  return (
    <div className="lg:grid lg:grid-cols-[248px_minmax(0,1fr)] lg:items-start lg:gap-5">
      <aside className="mb-3 lg:sticky lg:top-4 lg:mb-0 lg:rounded-tile lg:bg-tile lg:p-3">
        <div className="lg:hidden">
          <SelectField label="Section" className="bg-tile" value={tab} onChange={(x) => setTab(x.target.value as Tab)}>
            {TABS.map((t, i) => <option key={t.value} value={t.value}>{i + 1}. {t.label}</option>)}
          </SelectField>
        </div>
        <nav aria-label="Setup sections" className="hidden lg:block">
          <ol>
            {TABS.map((t) => (
              <li key={t.value}>
                <button type="button" aria-current={tab === t.value ? 'true' : undefined} onClick={() => setTab(t.value)}
                  className={cn('press flex min-h-11 w-full items-center rounded-xl px-3 text-left text-[15px]', tab === t.value ? 'bg-green-light font-bold text-green-dark' : 'font-medium text-ink-2 hover:bg-field')}>{t.label}</button>
              </li>
            ))}
          </ol>
          <div className="mt-3 border-t border-hairline px-3 pt-2">{related}</div>
        </nav>
      </aside>
      <div className="flex min-w-0 flex-col gap-4">
        <Tile aria-labelledby="sec-h">
          <h2 id="sec-h" className="mb-4 text-[20px] font-extrabold tracking-[-0.02em] text-ink">{TABS[at].label}</h2>
          {ro && <Callout tone="info" className="mb-4">You can read this setup. Editing needs Info · Manage.</Callout>}
          <div className="flex max-w-xl flex-col gap-4">
        {tab === 'basics' && <>
          <TextField label="Name" value={e.name} onChange={(x) => setE({ ...e, name: x.target.value })} disabled={ro} />
          <TextField label="Short name" value={e.short_name} onChange={(x) => setE({ ...e, short_name: x.target.value })} disabled={ro} />
          <SelectField label="Mode" value={e.mode} onChange={(x) => setE({ ...e, mode: x.target.value as Election['mode'] })} disabled={ro} helper="Paper mode is the fallback if the system is down."><option value="electronic">Electronic</option><option value="paper">Paper</option></SelectField>
        </>}
        {tab === 'dates' && <>
          <p className="text-[14px] text-ink-3">All times are Philippine time.</p>
          {e.milestones.map((m, i) => (
            <TextField key={m.key} label={m.label} type="datetime-local" value={toLocal(m.at)} disabled={ro}
              onChange={(x) => x.target.value && setE({ ...e, milestones: e.milestones.map((o, j) => (j === i ? { ...o, at: fromLocal(x.target.value) } : o)) })}
              helper={Date.parse(election.milestones[i].at) < now.getTime() ? 'Already passed. Changing it needs a reason.' : undefined} />
          ))}
          {passed.length > 0 && <TextField label="Reason for changing a past date" value={reason} onChange={(x) => setReason(x.target.value)} error={errors.reason} helper="Saved in the audit log." />}
        </>}
        {tab === 'positions' && <>
          {locked && <Callout tone="warning" icon={<Lock />} title="Locked for voting. Unlock needs two people.">Positions and candidates are read-only after the ballot is locked.</Callout>}
          <ul className="flex flex-col gap-3">
            {pos.map((p, i) => (
              <li key={p.id} className="grid grid-cols-[1fr_110px] gap-3">
                <TextField label={`Position ${i + 1}`} value={p.name} disabled={locked || ro} onChange={(x) => setPos(pos.map((o) => (o.id === p.id ? { ...o, name: x.target.value } : o)))} />
                <TextField label="Seats" type="number" min={1} inputMode="numeric" value={p.seats} disabled={locked || ro} error={p.seats < 1 ? 'At least 1' : undefined} onChange={(x) => setPos(pos.map((o) => (o.id === p.id ? { ...o, seats: Number(x.target.value) } : o)))} />
              </li>
            ))}
          </ul>
        </>}
        {tab === 'eligibility' && <>
          <SelectField label="Level" value={e.eligibility.level} disabled={ro} onChange={(x) => setE({ ...e, eligibility: { ...e.eligibility, level: x.target.value as Election['eligibility']['level'] } })}><option value="undergraduate">Undergraduate</option><option value="graduate">Graduate</option><option value="both">Both</option></SelectField>
          <SelectField label="College" value={e.eligibility.college_id} disabled={ro} onChange={(x) => setE({ ...e, eligibility: { ...e.eligibility, college_id: x.target.value } })}>
            <option value="all">All colleges</option>{colleges.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </SelectField>
          <Callout tone="info" title={<span className="tabular">{matches?.toLocaleString() ?? '…'} students match</span>}>Enrolled students on the voter list who fit these rules.</Callout>
        </>}
        {tab === 'candidacy' && <>
          <TextField label="Approvals required" type="number" min={1} value={e.approvals_required} disabled={ro} error={errors.approvals_required} onChange={(x) => setE({ ...e, approvals_required: Number(x.target.value) })} />
          {e.approvals_required === 1 && <Callout tone="warning" title="Only 1 approval">One person alone can approve a candidate. Two is safer.</Callout>}
          <TextField label="Hardcopy deadline" type="datetime-local" value={toLocal(e.hardcopy.deadline)} disabled={ro} onChange={(x) => x.target.value && setE({ ...e, hardcopy: { ...e.hardcopy, deadline: fromLocal(x.target.value) } })} />
          <TextField label="Hardcopy venue" value={e.hardcopy.venue} disabled={ro} onChange={(x) => setE({ ...e, hardcopy: { ...e.hardcopy, venue: x.target.value } })} />
          <TextField label="Hardcopy hours" value={e.hardcopy.hours} disabled={ro} onChange={(x) => setE({ ...e, hardcopy: { ...e.hardcopy, hours: x.target.value } })} />
          <p className="text-[14px] text-ink-3">Document checklist: <Link to={`/console/info/elections/${e.id}/guide`} className="font-bold text-green">open the filing guide</Link>.</p>
        </>}
        {tab === 'voting' && <>
          <TextField label="Grace period (minutes)" type="number" min={0} value={grace ?? event.data?.event.grace_minutes ?? 0} disabled={ro} onChange={(x) => setGrace(Number(x.target.value))} helper="For people already in line when voting closes." />
          <Switch label="Live tally" checked={e.live_tally_enabled} onChange={() => {}} disabled description="Read-only here. Turning it on needs two people in Voting control." />
          <p className="text-[14px] text-ink-3">Voting order and hours: <Link to="/console/info/events/ev-2027" className="font-bold text-green">open the voting event</Link>.</p>
        </>}
        {tab === 'results' && (
          <SelectField label="If there is a tie" value={e.tie_method} disabled={ro} onChange={(x) => setE({ ...e, tie_method: x.target.value as Election['tie_method'] })}>
            <option value="elecom_decides">ELECOM decides</option><option value="draw_lots">Draw lots</option><option value="run_off">Run-off vote</option>
          </SelectField>
        )}
          </div>
          <div className="mt-6 flex flex-col gap-3 border-t border-hairline pt-4 md:flex-row md:flex-wrap md:items-center">
            {manage && <Button onClick={save} loading={busy} loadingText="Saving…" className="w-full md:w-auto">Save changes</Button>}
            {manage && <p className={cn('text-[14px]', dirty ? 'font-bold text-wait-fg' : 'text-ink-3')} aria-live="polite">{dirty ? 'You have unsaved changes.' : 'No unsaved changes.'}</p>}
            <div className="flex justify-between gap-4 md:ml-auto">
              <Button variant="text" disabled={at === 0} icon={<ChevronLeft className="size-4" aria-hidden />} onClick={() => go(at - 1)}>Previous</Button>
              <Button variant="text" disabled={at === TABS.length - 1} arrow={false} onClick={() => go(at + 1)}>Next section<ChevronRight className="ml-1 inline size-4" aria-hidden /></Button>
            </div>
          </div>
        </Tile>
        <Tile pad="sm" className="lg:hidden">{related}</Tile>
      </div>
    </div>
  );
}

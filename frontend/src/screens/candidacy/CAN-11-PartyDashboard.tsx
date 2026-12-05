// CAN-11 · Party dashboard · /me/party · P2
// Purpose: decisions waiting for the representative first, then the slate and the people. Permission: party representative.
// API: getMyParty, decideSlateMember, nameWatcher.
import { useState } from 'react';
import { Avatar, Button, Callout, PARTY_PILL, PageHeader, Pill, TextArea, TextField, Tile, partyKey } from '@/components/ui';
import { Dialog, EmptyState, ScreenState, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { cn, fmtDateTime } from '@/lib/format';
import { decideSlateMember, getMyParty, nameWatcher } from '@/mock/api';

const SLATE = { waiting: 'Waiting for party', confirmed: 'Confirmed', declined: 'Declined' } as const;
const h2 = 'text-[1.0625rem] font-extrabold text-ink';

export default function PartyDashboard() {
  const toast = useToast();
  const q = useApi(() => getMyParty(), []);
  const [declining, setDeclining] = useState<{ id: string; name: string } | null>(null);
  const [reason, setReason] = useState('');
  const [reasonErr, setReasonErr] = useState('');
  const [watcher, setWatcher] = useState('');
  const [wErr, setWErr] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const decide = async (application_id: string, decision: 'confirm' | 'decline', name: string) => {
    setBusy(application_id);
    const r = await decideSlateMember({ application_id, decision, reason });
    setBusy(null);
    if (!r.ok) { if (decision === 'decline') setReasonErr(r.error.message); else toast({ title: r.error.message, tone: 'error' }); return; }
    setDeclining(null); setReason(''); setReasonErr('');
    toast({ title: decision === 'confirm' ? `${name} confirmed` : `${name} declined`, body: decision === 'decline' ? 'They got a notice and can switch to Independent until filing closes.' : 'They got a notice.', tone: 'success' });
  };
  const addWatcher = async () => {
    const r = await nameWatcher({ name: watcher });
    if (!r.ok) { setWErr(r.error.fields?.name ?? r.error.message); return; }
    setWatcher(''); setWErr('');
    toast({ title: 'Watcher named', body: 'They now have the Party watcher role (read-only).', tone: 'success' });
  };

  return (
    <div data-screen="CAN-11" className="mx-auto max-w-[640px] lg:max-w-[1040px]">
      <PageHeader eyebrow="SSC Election 2027" title="Your party" />
      <ScreenState q={q}>
        {(d) => {
          const party = d.party;
          if (!party) return <Tile pad="lg"><EmptyState title="You don't have a party yet" body="Register one so candidates can join your slate." action={<Button to="/me/party/register">Register a party</Button>} /></Tile>;
          const pill = PARTY_PILL[party.status];
          const rejected = party.status === 'rejected';
          const canDecide = d.decisions_open && party.status === 'approved';
          const waiting = d.slate.flatMap(({ position, members }) => members.filter((m) => m.slate === 'waiting').map((m) => ({ ...m, positionName: position.name })));
          const identity = (
            <Tile>
              <div className="flex items-center gap-3">
                <Avatar initials={party.acronym.slice(0, 2)} party={partyKey(party.id)} size={48} shape="photo" />
                <h2 className="min-w-0 flex-1 text-[1.25rem] leading-6 font-extrabold text-ink">{party.name}</h2>
                {!rejected && <Pill tone={pill.tone}>{pill.label}</Pill>}
              </div>
              <p className="mt-3 text-[0.875rem] text-ink-3">{party.platform}</p>
            </Tile>
          );
          if (rejected) return (
            <div className="mx-auto flex max-w-[640px] flex-col gap-3">
              {identity}
              <section className="rounded-tile bg-danger-bg p-5 text-danger-fg">
                <h2 className="text-[1.25rem] font-extrabold">Rejected</h2>
                <p className="mt-1">{party.decision_reason ?? 'ELECOM did not approve this party.'}</p>
                <Button size="lg" to="/me/party/register" className="mt-4 max-md:w-full">Register again</Button>
              </section>
            </div>
          );
          return (
            <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-5">
              <div className="flex min-w-0 flex-col gap-3">
                {identity}
                {party.status === 'pending' && <Callout tone="info">ELECOM is checking your party. You can confirm candidates once it is approved.</Callout>}
                {party.status === 'approved' && !d.decisions_open && <Callout tone="info">Slate decisions closed when filing closed{d.filing_closes ? ` (${fmtDateTime(d.filing_closes)})` : ''}.</Callout>}
                {canDecide && (
                  <Tile>
                    <h2 className={h2}>{waiting.length ? `Waiting for your decision (${waiting.length})` : 'No decisions waiting'}</h2>
                    {waiting.length ? (
                      <ul className="divide-y divide-hairline">
                        {waiting.map((m, i) => (
                          <li key={m.application_id} className="flex flex-col gap-3 py-3 md:flex-row md:items-center">
                            <div className="flex min-w-0 flex-1 items-center gap-3">
                              <Avatar initials={m.person.initials} party={partyKey(party.id)} size={40} />
                              <div className="min-w-0"><p className="font-bold text-ink">{m.person.display_name}</p><p className="text-[0.875rem] text-ink-3">For {m.positionName}</p></div>
                            </div>
                            <div className="flex gap-2">
                              {/* one main button per view: the first confirm is primary */}
                              <Button variant={i === 0 ? 'primary' : 'tonal'} className="max-md:flex-1" aria-label={`Confirm ${m.person.display_name}`} loading={busy === m.application_id && !declining} loadingText="Saving…" onClick={() => decide(m.application_id, 'confirm', m.person.short_name)}>Confirm</Button>
                              <Button variant="destructive" className="max-md:flex-1" aria-label={`Decline ${m.person.display_name}`} onClick={() => { setDeclining({ id: m.application_id, name: m.person.short_name }); setReason(''); setReasonErr(''); }}>Decline</Button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="mt-1 text-[0.9375rem] text-ink-3">Candidates who choose your party show up here.</p>}
                  </Tile>
                )}
                <Tile>
                  <h2 className={h2}>Slate by position</h2>
                  <dl className="mt-1 divide-y divide-hairline">
                    {d.slate.map(({ position, members }) => (
                      <div key={position.id} className="flex flex-col gap-1 py-2.5 md:flex-row md:gap-4">
                        <dt className="text-[0.875rem] font-semibold text-ink-3 md:w-48 md:shrink-0">{position.name}</dt>
                        <dd className="min-w-0 flex-1">
                          {members.length === 0 ? <span className="text-[0.9375rem] text-ink-3">No candidate yet</span> : members.map((m) => (
                            <p key={m.application_id} className="flex flex-wrap justify-between gap-x-3 text-[0.9375rem]">
                              <span className="font-bold text-ink">{m.person.display_name}</span>
                              <span className={cn('font-semibold', m.slate === 'confirmed' ? 'text-green' : m.slate === 'declined' ? 'text-danger-fg' : 'text-wait-fg')}>{SLATE[m.slate]}</span>
                              {m.reason && <span className="w-full text-[0.8125rem] text-ink-3">Reason: {m.reason}</span>}
                            </p>
                          ))}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </Tile>
              </div>
              <Tile className="lg:col-start-2">
                <h2 className={h2}>People</h2>
                <h3 className="mt-3 text-[0.875rem] font-semibold text-ink-3">Representatives ({d.reps.length} of 2)</h3>
                <ul>{d.reps.map((r) => <li key={r.id} className="py-1 font-semibold text-ink">{r.display_name}</li>)}</ul>
                <h3 className="mt-3 border-t border-hairline pt-3 text-[0.875rem] font-semibold text-ink-3">Watchers ({d.watchers.length} of 3)</h3>
                {d.watchers.length ? <ul>{d.watchers.map((w) => <li key={w.id} className="py-1 font-semibold text-ink">{w.display_name}</li>)}</ul> : <p className="py-1 text-[0.875rem] text-ink-3">No watchers yet.</p>}
                {d.watchers.length < 3 && (
                  <form className="mt-3 flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void addWatcher(); }}>
                    <TextField label="Name a watcher" value={watcher} onChange={(e) => setWatcher(e.target.value)} error={wErr} helper="Watchers see turnout and the timeline. They cannot see ballots." />
                    <Button type="submit" variant="tonal">Add watcher</Button>
                  </form>
                )}
              </Tile>
              <Dialog open={!!declining} onClose={() => setDeclining(null)} title={`Decline ${declining?.name ?? ''}?`}
                footer={<><Button variant="secondary" onClick={() => setDeclining(null)}>Cancel</Button><Button variant="destructive" loading={busy !== null} loadingText="Declining…" onClick={() => declining && decide(declining.id, 'decline', declining.name)}>Decline</Button></>}>
                <p className="mb-3">They get a notice with your reason and can switch to Independent until filing closes.</p>
                <TextArea label="Reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} error={reasonErr} />
              </Dialog>
            </div>
          );
        }}
      </ScreenState>
    </div>
  );
}

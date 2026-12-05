// REC-01 · Cases · /console/records/cases · P2
// Purpose: every complaint, recount request and incident with its due-process step.
// Permission: Records · view (record a walk-in: manage). API: listCases, fileCase, listElections, listBreaches, searchPeople.
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button, Callout, TextArea, SelectField, SearchField, RadioGroup, ListRow, ListGroup, CASE_STEP_LABEL } from '@/components/ui';
import { ScreenState, DataTable, Dialog, EmptyState, useToast, type Column } from '@/components/patterns';
import { RecordsTabs } from '@/components/patterns/records/AreaTabs';
import { useApi } from '@/lib/useApi';
import { navigate, setQuery, useLocation, Link } from '@/lib/router';
import { fmtDateTime, fmtDay, cn } from '@/lib/format';
import { listCases, fileCase, listElections, listBreaches, searchPeople, useSession, useNow } from '@/mock/api';
import type { BreachView, CaseRow } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

const TYPE_WORD = { complaint: 'Complaint', recount: 'Recount', incident: 'Incident' } as const;
const isDone = (c: CaseRow) => c.step === 'closed';
/** overdue first, then the nearest deadline, then newest */
const urgency = (a: CaseRow, b: CaseRow) => Number(b.overdue) - Number(a.overdue) || (a.step_due ?? '9').localeCompare(b.step_due ?? '9') || b.created_at.localeCompare(a.created_at);

function Due({ c }: { c: CaseRow }) {
  if (!c.step_due || c.step === 'decision' || c.step === 'closed') return <span className="text-ink-3">No deadline</span>;
  return <span className={cn('tabular', c.overdue ? 'font-bold text-danger-fg' : 'text-ink-2')}>{c.overdue ? `Overdue since ${fmtDay(c.step_due)}` : `Due ${fmtDateTime(c.step_due)}`}</span>;
}
const people = (c: CaseRow) => `Filed by ${c.filed_by_name}${c.respondent_name ? ` against ${c.respondent_name}` : ''}`;

function BreachNotice({ b, canOpen }: { b: BreachView; canOpen: boolean }) {
  const now = useNow(60_000);
  const left = Date.parse(b.deadline) - now.getTime();
  const sent = b.steps.find((s) => s.key === 'npc_notice')?.done;
  const when = sent ? 'The notice to the Privacy Commission is sent. The incident is not closed yet.'
    : left < 0 ? `The 72-hour deadline to notify passed on ${fmtDateTime(b.deadline)}.`
    : `${Math.ceil(left / 3600_000)} hours left to notify (due ${fmtDateTime(b.deadline)}).`;
  return (
    <Callout tone={!sent && left < 24 * 3600_000 ? 'error' : 'warning'} title="A data incident is open">
      {b.summary} <b>{when}</b>
      {canOpen && <Link to={`/console/records/incidents/${b.id}`} className="flex min-h-11 w-fit items-center font-bold underline underline-offset-4">Open the checklist</Link>}
    </Callout>
  );
}

function WalkIn({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const els = useApi(() => listElections(), []);
  const [type, setType] = useState<'complaint' | 'incident'>('complaint');
  const [election, setElection] = useState('el-ssc-2027');
  const [name, setName] = useState('');
  const [by, setBy] = useState<{ id: string; name: string } | null>(null);
  const found = useApi(() => searchPeople(name.trim()), [name]);
  const [text, setText] = useState('');
  const [errs, setErrs] = useState<{ by?: string; text?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const matches = name.trim().length >= 2 ? (found.data ?? []).slice(0, 5) : [];

  const submit = async () => {
    const e: typeof errs = {};
    if (!by) e.by = 'Search for the person and choose them.';
    if (!text.trim()) e.text = 'Tell us what happened.';
    setErrs(e);
    if (!by || e.text) return;
    setBusy(true);
    const r = await fileCase({ type, election_id: election, description: text, filed_by: by.id });
    setBusy(false);
    if (!r.ok) { setErrs({ form: r.error.message }); return; }
    toast({ title: `${r.data.reference} recorded`, body: 'The first step, Received, is done.', tone: 'success' });
    onDone(); onClose();
  };
  return (
    <Dialog open onClose={onClose} title="Record a walk-in case"
      footer={<><Button variant="secondary" className="bg-field" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={busy} loadingText="Saving…">Record the case</Button></>}>
      <div className="flex flex-col gap-4">
        <SelectField label="What kind of case?" value={type} onChange={(e) => setType(e.target.value as 'complaint')}>
          <option value="complaint">Complaint about a person or campaign</option><option value="incident">Incident (something went wrong)</option>
        </SelectField>
        <div>
          {by ? (
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <p><span className="block text-[14px] font-bold text-ink">Who is filing</span>{by.name}</p>
              <Button variant="text" onClick={() => { setBy(null); setName(''); }}>Change</Button>
            </div>
          ) : (
            <>
              <p className="mb-1.5 text-[14px] font-bold text-ink">Who is filing</p>
              <SearchField label="Search by name or student ID" placeholder="Name or student ID" value={name} onChange={(e) => setName(e.target.value)} />
              {matches.length > 0 && <div className="mt-2"><RadioGroup name="walkin-by" label="Choose the person" value={null} onChange={(id) => { const p = matches.find((x) => x.id === id)!; setBy({ id: p.id, name: p.display_name }); setErrs({}); }}
                options={matches.map((p) => ({ value: p.id, label: p.display_name, description: p.student_id }))} /></div>}
              {name.trim().length >= 2 && found.data && matches.length === 0 && <p className="mt-2 text-[14px] text-ink-3">Nobody matches. Check the spelling.</p>}
              {errs.by && <p role="alert" className="mt-1.5 text-[13px] font-semibold text-danger-fg">{errs.by}</p>}
            </>
          )}
        </div>
        <SelectField label="Election" value={election} onChange={(e) => setElection(e.target.value)}>
          {(els.data ?? []).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </SelectField>
        <TextArea label="What happened" value={text} onChange={(e) => setText(e.target.value)} error={errs.text} />
        {errs.form && <p role="alert" className="text-[14px] font-semibold text-danger-fg">{errs.form}</p>}
      </div>
    </Dialog>
  );
}

export default function Cases(_: ScreenProps) {
  const q = useApi(() => listCases(), []);
  const breaches = useApi(() => listBreaches(), []);
  const s = useSession();
  const canManage = !!s.perms.grants.records?.includes('manage');
  const { query } = useLocation();
  const type = query.get('type') ?? '';
  const [open, setOpen] = useState(false);

  const cols: Column<CaseRow>[] = [
    { key: 'ref', header: 'Case', cell: (c) => <><span className="block font-bold text-ink">{TYPE_WORD[c.type]}</span><span className="tabular block text-[13px] text-ink-3">{c.reference}</span></>, sort: (c) => c.reference },
    { key: 'about', header: 'About', cell: (c) => <><span className="line-clamp-1 text-ink">{c.description}</span><span className="block text-[13px] text-ink-3">{people(c)} · {c.election_name}</span></> },
    { key: 'step', header: 'Where it stands', cell: (c) => <span className="whitespace-nowrap">{CASE_STEP_LABEL[c.step]}</span>, sort: (c) => c.step },
    { key: 'due', header: 'Deadline', cell: (c) => <span className="whitespace-nowrap"><Due c={c} /></span>, sort: (c) => c.step_due ?? '9' },
  ];
  const openBreaches = breaches.data?.filter((b) => !b.closed) ?? [];
  const closedBreaches = breaches.data?.filter((b) => b.closed) ?? [];

  return (
    <div data-screen="REC-01">
      <RecordsTabs active="cases" />
      <PageHeader eyebrow="Records" title="Cases" sub="Complaints, recount requests and incidents. Overdue cases come first."
        actions={canManage ? <Button icon={<Plus className="size-[18px]" />} onClick={() => setOpen(true)}>Record a walk-in case</Button> : undefined} />
      <div className="grid gap-3 md:gap-4">
        {openBreaches.map((b) => <BreachNotice key={b.id} b={b} canOpen={canManage} />)}
        <Tile>
          <ScreenState q={q} empty={(r) => r.length === 0} emptyView={<EmptyState title="No cases" body="Complaints, recount requests and incidents appear here." />}>
            {(all) => {
              const rows = [...all].filter((c) => !type || c.type === type).sort(urgency);
              return (
                <DataTable rows={rows} columns={cols} rowKey={(c) => c.id} onRowClick={(c) => navigate(`/console/records/cases/${c.id}`)}
                  searchText={(c) => `${c.reference} ${c.filed_by_name} ${c.respondent_name ?? ''} ${c.description} ${c.election_name}`} searchPlaceholder="Search cases"
                  filters={[{ value: 'open', label: 'Open', count: rows.filter((c) => !isDone(c)).length }, { value: 'closed', label: 'Closed', count: rows.filter(isDone).length }]}
                  filterFn={(c, f) => (f === 'closed' ? isDone(c) : !isDone(c))}
                  toolbar={
                    <SelectField label="Type" wrapClassName="w-full md:w-56 md:flex-row md:items-center md:gap-2" className="md:!h-11" value={type} onChange={(e) => setQuery({ type: e.target.value || null, page: null })}>
                      <option value="">All types</option>{Object.entries(TYPE_WORD).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </SelectField>
                  }
                  countLabel={(n) => `${n} ${n === 1 ? 'case' : 'cases'}`} caption="Cases" emptyTitle="No cases here" emptyBody="Try the other tab or another type."
                  phoneRow={(c) => (
                    <span className="block">
                      <span className="block text-[15px] font-bold text-ink">{TYPE_WORD[c.type]} <span className="tabular font-medium text-ink-3">{c.reference}</span></span>
                      <span className="line-clamp-2 block text-ink-2">{c.description}</span>
                      <span className="block text-[13px] text-ink-3">{CASE_STEP_LABEL[c.step]} · <Due c={c} /></span>
                    </span>
                  )} />
              );
            }}
          </ScreenState>
        </Tile>
        {closedBreaches.length > 0 && (
          <Tile>
            <TileHeader title="Closed data incidents" className="mb-1" />
            <ListGroup>{closedBreaches.map((b) => <ListRow key={b.id} to={canManage ? `/console/records/incidents/${b.id}` : undefined} label={b.summary} sub={`Opened ${fmtDay(b.opened_at)}`} />)}</ListGroup>
          </Tile>
        )}
      </div>
      {open && <WalkIn onClose={() => setOpen(false)} onDone={q.reload} />}
    </div>
  );
}

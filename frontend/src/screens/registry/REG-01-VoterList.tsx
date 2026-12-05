// REG-01 · Voter list · /console/registry · P2
// Purpose: find a voter, see registration counts, export the list (no emails).
// Permission: Registry · View (export needs Approve and a re-confirm code). API: listVoters, getVoterDetail, logVoterLookup, exportVoters.
import { useState } from 'react';
import { Lock, ScanLine } from 'lucide-react';
import { PageHeader, Tile, Button, Callout, Skeleton } from '@/components/ui';
import { ScreenState, DataTable, Dialog, ConfirmDialog, useToast, type Column } from '@/components/patterns';
import { ActivationPill, ActivationText } from '@/components/patterns/registry/ActivationPill';
import { useApi } from '@/lib/useApi';
import { fmtNumber, fmtDateTime } from '@/lib/format';
import { listVoters, getVoterDetail, logVoterLookup, exportVoters, useSession, type VoterRow } from '@/mock/api';
import { hasPerm } from '@/mock/rules';
import type { ScreenProps } from '@/screenRegistry';

function VoterSheet({ student_id, onClose }: { student_id: string | null; onClose: () => void }) {
  const q = useApi(() => (student_id ? getVoterDetail(student_id) : Promise.resolve({ ok: false as const, error: { status: 0, code: '', message: '' } })), [student_id]);
  return (
    <Dialog open={!!student_id} onClose={onClose} title="Voter details"
      footer={<><Button variant="secondary" className="bg-field" onClick={onClose}>Close</Button>{student_id && <Button variant="tonal" to={`/console/registry/help/${student_id}`}>Open student help</Button>}</>}>
      {student_id && (q.status === 'loading' && !q.data ? <Skeleton className="h-40 w-full" /> : q.status === 'error' ? <Callout tone="error">{q.error.message}</Callout> : q.data && (
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-[20px] font-extrabold tracking-[-0.02em] text-ink">{q.data.voter.name}</p>
            <p className="tabular text-[14px] text-ink-3">{q.data.voter.masked_id} · {q.data.voter.college_name}</p>
            <p className="text-[14px] text-ink-3">{q.data.voter.program} · year {q.data.voter.year_level}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2"><ActivationPill status={q.data.voter.activation_status} />{!q.data.voter.in_latest_file && <span className="text-[13px] font-semibold text-wait-fg">Not in latest list</span>}</div>
          </div>
          <div>
            <h3 className="mb-1 text-[15px] font-bold text-ink">Registration history</h3>
            {q.data.history.length === 0 ? <p className="text-[14px] text-ink-3">This student has not started registering.</p> : (
              <ul className="divide-y divide-hairline">
                {q.data.history.map((h, i) => <li key={i} className="flex justify-between gap-3 py-2 text-[14px]"><span className="text-ink-2">{h.text}</span><span className="tabular shrink-0 text-ink-3">{fmtDateTime(h.at)}</span></li>)}
              </ul>
            )}
          </div>
          <p className="text-[12px] text-ink-3">Ballot choices and whether someone voted are never shown here.</p>
        </div>
      ))}
    </Dialog>
  );
}

const Missing = () => <span className="block text-[13px] font-semibold text-wait-fg">Not in latest list</span>;

export default function VoterList(_props: ScreenProps) {
  const q = useApi(() => listVoters(), []);
  const toast = useToast();
  const { perms } = useSession();
  const [open, setOpen] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const columns: Column<VoterRow>[] = [
    { key: 'name', header: 'Name', cell: (r) => <span className="font-bold text-ink">{r.name}</span>, sort: (r) => r.name },
    { key: 'student_id', header: 'Student ID', cell: (r) => r.masked_id, sort: (r) => r.student_id, className: 'tabular whitespace-nowrap' },
    { key: 'college', header: 'College and program', cell: (r) => <>{r.college_name}<span className="block text-[13px] text-ink-3">{r.program}, year {r.year_level}</span></>, sort: (r) => r.college_name },
    { key: 'status', header: 'Registration', cell: (r) => <><ActivationText status={r.activation_status} />{!r.in_latest_file && <Missing />}</>, sort: (r) => r.activation_status },
  ];

  const openRow = (r: VoterRow) => { setOpen(r.student_id); void logVoterLookup({ student_id: r.student_id }); };
  const desk = hasPerm(perms, 'registry', 'approve');

  return (
    <div data-screen="REG-01">
      <PageHeader eyebrow="Voter Registry" title="Voter list"
        sub={q.data?.scope_college ? `You can see ${q.data.scope_college} only. Every lookup is logged.` : 'Find a student and see where they are in registering. Every lookup is logged.'}
        actions={<>
          {desk && <Button to="/console/registry/desk" icon={<ScanLine className="size-[18px]" aria-hidden />}>Open desk mode</Button>}
          <Button variant="secondary" icon={<Lock className="size-[18px]" aria-hidden />} onClick={() => setExporting(true)}>Export CSV</Button>
        </>} />
      <ScreenState q={q}>{(d) => (
        <Tile>
          <p className="mb-4 border-b border-hairline pb-3 text-[14px] text-ink-2">
            <span className="tabular font-extrabold text-ink">{fmtNumber(d.counts.total)}</span> voters:{' '}
            <span className="tabular font-bold">{fmtNumber(d.counts.approved)}</span> approved,{' '}
            <span className="tabular font-bold">{fmtNumber(d.counts.waiting)}</span> waiting,{' '}
            <span className="tabular font-bold">{fmtNumber(d.counts.not_started)}</span> not started,{' '}
            <span className="tabular font-bold">{fmtNumber(d.counts.needs_attention)}</span> need attention.
            <span className="block text-[13px] text-ink-3">This demo lists a sample of them below.</span>
          </p>
          <DataTable<VoterRow> rows={d.rows} columns={columns} rowKey={(r) => r.student_id} onRowClick={openRow}
            searchText={(r) => `${r.name} ${r.student_id} ${r.college_name} ${r.program}`} searchPlaceholder="Search by name or student ID"
            filters={[{ value: 'all', label: 'Everyone' }, { value: 'approved', label: 'Approved' }, { value: 'waiting', label: 'Waiting' }, { value: 'not_started', label: 'Not started' }, { value: 'needs_attention', label: 'Needs attention' }, { value: 'missing', label: 'Not in latest list' }]}
            filterFn={(r, f) => f === 'all' || (f === 'missing' ? !r.in_latest_file : r.activation_status === f)}
            countLabel={(n) => `${fmtNumber(n)} shown`} caption="Voter list" emptyTitle="No voters match" emptyBody="Check the spelling, clear the search or choose Everyone under Show."
            phoneRow={(r) => (
              <>
                <span className="block text-[15px] font-bold text-ink">{r.name}</span>
                <span className="tabular block text-[13px] text-ink-3">{r.masked_id} · {r.college_name}</span>
                <span className="block"><ActivationText status={r.activation_status} />{!r.in_latest_file && <Missing />}</span>
              </>
            )} />
        </Tile>
      )}</ScreenState>
      <VoterSheet student_id={open} onClose={() => setOpen(null)} />
      <ConfirmDialog open={exporting} onClose={() => setExporting(false)} sensitive title="Export the voter list?"
        body="You will download names, IDs, colleges and statuses. Emails are not included." confirmLabel="Export CSV" confirmingLabel="Exporting…"
        onConfirm={async () => {
          const r = await exportVoters();
          if (!r.ok) return r.error.message;
          const url = URL.createObjectURL(new Blob([r.data.csv], { type: 'text/csv' }));
          const a = document.createElement('a'); a.href = url; a.download = r.data.filename; a.click(); URL.revokeObjectURL(url);
          toast({ title: `Exported ${fmtNumber(r.data.rows)} rows`, body: r.data.note });
          return true;
        }} />
    </div>
  );
}

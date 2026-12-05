// CNS-02 · Screening queue · /console/candidacy/queue · P1
// Purpose: work through applications in order (oldest first). Opens on "To screen"; a row opens the review.
// Permission: Candidacy·View (scoped). API: listApplications.
import { PageHeader, Tile, Button, Pill, APPLICATION_PILL } from '@/components/ui';
import { DataTable, ScreenState, EmptyState, type Column, type FilterPill } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { listApplications, type ApplicationRow } from '@/mock/api';
import { navigate } from '@/lib/router';
import { fmtDateTime, fmtDay } from '@/lib/format';
import type { ScreenProps } from '@/screenRegistry';

const GROUPS: Record<string, string[]> = {
  to_screen: ['filed', 'under_review'],
  needs_fixing: ['needs_fixing', 'not_fixed'],
  approved: ['approved', 'hardcopy_not_received'],
  official: ['official'],
  closed: ['denied', 'withdrawn', 'disqualified'],
};
const GROUP_LABEL: Record<string, string> = { to_screen: 'To screen', needs_fixing: 'Needs fixing', approved: 'Waiting for hardcopy', official: 'Official candidates', closed: 'Closed' };
const PROBLEM = ['needs_fixing', 'not_fixed', 'hardcopy_not_received', 'denied', 'disqualified'];

/** One status per row. A pill only when something is wrong; the fix-by date or approvals sit under it. */
function Status({ r }: { r: ApplicationRow }) {
  const s = APPLICATION_PILL[r.status];
  const extra = ['needs_fixing', 'not_fixed'].includes(r.status) && r.fix_by ? `Fix by ${fmtDateTime(r.fix_by)}`
    : ['filed', 'under_review'].includes(r.status) ? `${r.approvals} of ${r.approvals_required} approvals` : null;
  return (
    <span className="block">
      {PROBLEM.includes(r.status) ? <Pill tone={s.tone}>{s.label}</Pill> : <span className="font-semibold text-ink">{s.label}</span>}
      {extra && <span className="tabular block text-[13px] text-ink-3">{extra}</span>}
    </span>
  );
}

const link = (r: ApplicationRow) => `/console/candidacy/applications/${r.id}`;

const columns: Column<ApplicationRow>[] = [
  { key: 'name', header: 'Candidate', sort: (r) => r.name, cell: (r) => <><span className="block font-bold text-ink">{r.name}</span><span className="tabular block text-[13px] whitespace-nowrap text-ink-3">{r.reference}</span></> },
  { key: 'position', header: 'Position and party', sort: (r) => r.position, cell: (r) => <>{r.position}<span className="block text-[13px] text-ink-3">{r.party} · {r.election}</span></> },
  { key: 'status', header: 'Status', sort: (r) => r.status, cell: (r) => <Status r={r} /> },
  { key: 'filed', header: 'Filed', sort: (r) => r.filed_at ?? '', className: 'tabular whitespace-nowrap', cell: (r) => (r.filed_at ? fmtDay(r.filed_at) : 'Not filed') },
];

export default function ScreeningQueue({ query }: ScreenProps) {
  const q = useApi(() => listApplications(), []);
  const current = query.get('filter') ?? 'to_screen';
  const oldest = q.data?.find((r) => GROUPS.to_screen.includes(r.status));
  return (
    <div data-screen="CNS-02">
      <PageHeader eyebrow="Candidacy" title="Screening queue" sub="Oldest first. Open an application to check its documents."
        actions={oldest ? <Button to={link(oldest)} arrow className="w-full md:w-auto">Screen the oldest one</Button> : undefined} />
      <ScreenState q={q} empty={(d) => d.length === 0} emptyView={<Tile><EmptyState title="Nothing to screen right now." body="New applications show up here when students file them." /></Tile>}>{(rows) => {
        const n = (k: string) => rows.filter((r) => GROUPS[k].includes(r.status)).length;
        const filters: FilterPill[] = [...Object.keys(GROUPS).map((k) => ({ value: k, label: GROUP_LABEL[k], count: n(k) })), { value: 'all', label: 'All applications', count: rows.length }];
        // A link from the overview can point at a single status; list it so the select tells the truth.
        if (!filters.some((f) => f.value === current) && APPLICATION_PILL[current]) filters.push({ value: current, label: `Only: ${APPLICATION_PILL[current].label}`, count: rows.filter((r) => r.status === current).length });
        return (
          <Tile>
            <DataTable rows={rows} columns={columns} rowKey={(r) => r.id} caption="Candidacy applications" defaultFilter="to_screen"
              onRowClick={(r) => navigate(link(r))}
              searchText={(r) => `${r.name} ${r.reference}`} searchPlaceholder="Search name or reference"
              filters={filters}
              filterFn={(r, f) => f === 'all' || (GROUPS[f] ? GROUPS[f].includes(r.status) : r.status === f)}
              countLabel={(c) => `${c} application${c === 1 ? '' : 's'}`}
              emptyTitle={current === 'to_screen' ? 'Nothing to screen right now.' : 'No applications here'}
              emptyBody={current === 'to_screen' ? 'Choose another list under Show to see the other applications.' : 'Choose another list under Show, or clear your search.'}
              phoneRow={(r) => (
                <>
                  <span className="block text-[15px] font-bold text-ink">{r.name}</span>
                  <span className="block text-[13px] text-ink-3">{r.position} · {r.party}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2"><Status r={r} /></span>
                </>
              )} />
          </Tile>
        );
      }}</ScreenState>
    </div>
  );
}

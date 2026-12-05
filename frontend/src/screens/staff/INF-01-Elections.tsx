// INF-01 · Elections · /console/info/elections · P2
// Purpose: see every election and open its setup. Permission: Info·View (New needs Info·Manage). API: listConsoleElections.
import { ChevronRight } from 'lucide-react';
import { PageHeader, Tile, Button, Pill } from '@/components/ui';
import { ScreenState, DataTable, EmptyState } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { listConsoleElections, useSession, type ConsoleElectionRow } from '@/mock/api';
import { Link } from '@/lib/router';
import { PHASE_LABEL } from '@/data/types';
import { hasPerm } from '@/mock/rules';

const kindLine = (r: ConsoleElectionRow) => `${r.kind === 'candidate' ? 'Candidates' : 'Yes / No question'}, ${r.mode === 'electronic' ? 'electronic' : 'paper'}`;
const link = 'inline-flex min-h-9 items-center text-[14px] font-bold text-green hover:underline underline-offset-4';

function Phase({ r }: { r: ConsoleElectionRow }) {
  return r.phase === 'voting' ? <Pill tone="ready">{PHASE_LABEL[r.phase]}</Pill> : <>{PHASE_LABEL[r.phase]}</>;
}

export default function Elections() {
  const q = useApi(() => listConsoleElections(), []);
  const { perms } = useSession();
  const manage = hasPerm(perms, 'info', 'manage');
  return (
    <div data-screen="INF-01">
      <PageHeader eyebrow="Info" title="Elections" actions={manage && <Button to="/console/info/elections/new">New election from previous</Button>} />
      <Tile>
        <ScreenState q={q} empty={(l) => l.length === 0} emptyView={<EmptyState title="No elections yet" body="Start one by copying an earlier election." />}>{(rows) => (
          <DataTable rows={rows} rowKey={(r) => r.id} searchText={(r) => `${r.name} ${r.short_name}`} searchPlaceholder="Search elections" countLabel={(n) => `${n} elections`} caption="Elections"
            phoneRow={(r) => (
              <Link to={`/console/info/elections/${r.id}`} className="press flex min-h-11 items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold text-ink">{r.name}</span>
                  <span className="block text-[13px] text-ink-2"><Phase r={r} /> · {r.voters.toLocaleString()} voters</span>
                  <span className="block text-[13px] text-ink-3">{kindLine(r)}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-ink-4" aria-hidden />
              </Link>
            )}
            columns={[
              { key: 'name', header: 'Election', sort: (r) => r.name, cell: (r) => <><Link to={`/console/info/elections/${r.id}`} className="inline-flex min-h-6 items-center font-bold text-ink underline decoration-ink-4/50 underline-offset-4">{r.name}</Link><span className="block text-[13px] text-ink-3">{kindLine(r)}</span></> },
              { key: 'phase', header: 'Phase', sort: (r) => r.phase, cell: (r) => <Phase r={r} /> },
              { key: 'voters', header: 'Voters', sort: (r) => r.voters, className: 'tabular', cell: (r) => r.voters.toLocaleString() },
              { key: 'act', header: 'Open', cell: (r) => (
                <span className="flex flex-wrap gap-x-4">
                  <Link to={`/console/info/elections/${r.id}`} className={link}>{manage ? 'Setup' : 'View setup'}<span className="sr-only"> of {r.name}</span></Link>
                  {manage && <Link to={`/console/info/elections/${r.id}/guide`} className={link}>Filing guide<span className="sr-only"> of {r.name}</span></Link>}
                </span>
              ) },
            ]} />
        )}</ScreenState>
      </Tile>
    </div>
  );
}

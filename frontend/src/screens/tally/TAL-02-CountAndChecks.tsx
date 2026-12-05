// TAL-02 · Count and checks · /console/tally/checks · P1
// Purpose: make reconciliation visible and binding. A failed check blocks certification; there is no override.
// Permission: Tally manage. API: listElections, getTallyOverview, runChecks, recordFailedChecks, listRecounts.
import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button, Callout, Pill, RESULT_PILL, ListRow, ListGroup, Skeleton, CASE_STEP_LABEL } from '@/components/ui';
import { ScreenState, useToast } from '@/components/patterns';
import { CheckList } from '@/components/patterns/tally/TallyBits';
import { TallyTabs } from '@/components/patterns/records/AreaTabs';
import { useApi } from '@/lib/useApi';
import { listElections, getTallyOverview, runChecks, recordFailedChecks, listRecounts, useSession } from '@/mock/api';
import { Link } from '@/lib/router';
import { fmtNumber } from '@/lib/format';
import type { Election } from '@/data/types';

function ElectionRow({ election, main }: { election: Election; main: boolean }) {
  const q = useApi(() => getTallyOverview(election.id), [election.id]);
  const s = useSession();
  const toast = useToast();
  const [running, setRunning] = useState(false);
  const needsIncident = q.data?.version?.status === 'checks_failed' && !q.data.incident_ref;
  useEffect(() => { if (needsIncident) void recordFailedChecks(election.id); }, [needsIncident, election.id]);

  const run = async () => {
    setRunning(true);
    const r = await runChecks(election.id);
    setRunning(false);
    if (!r.ok) { toast({ title: "Couldn't run the checks", body: r.error.message, tone: 'error' }); return; }
    toast(r.data.passed ? { title: 'All checks passed', body: `${election.short_name}: the records match.`, tone: 'success' } : { title: 'A check failed', body: 'Certification is blocked until the records are fixed.', tone: 'error' });
  };

  return (
    <section data-election={election.id} aria-labelledby={`t-${election.id}`} className="py-5 first:pt-0 last:pb-0">
      <ScreenState q={q} loading={<div aria-busy="true" aria-label="Loading checks"><Skeleton className="mb-3 h-5 w-1/2" /><Skeleton className="h-4 w-2/3" /></div>}>{(o) => {
        const v = o.version;
        const title = o.college_name ? `${o.college_name} election` : 'SSC General Election 2027';
        if (!o.counting || !v) {
          return (
            <>
              <h2 id={`t-${election.id}`} className="text-[18px] font-extrabold tracking-[-0.02em] text-ink">{title}</h2>
              <p className="mt-0.5 text-[14px] text-ink-3">Counting starts after voting closes at 5:00 PM. Counts are sealed until then.</p>
            </>
          );
        }
        const failed = v.status === 'checks_failed';
        const ready = v.status === 'ready';
        const pill = RESULT_PILL[v.status];
        const canCertifyPage = !!s.perms.grants.tally?.includes('approve');
        return (
          <div className="grid gap-x-10 gap-y-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div>
              <h2 id={`t-${election.id}`} className="text-[18px] font-extrabold tracking-[-0.02em] text-ink">{title}</h2>
              <p className="tabular mt-0.5 text-[14px] text-ink-3">{fmtNumber(v.turnout.voted)} ballots counted</p>
              <div className="mt-2"><Pill tone={pill.tone}>{pill.label}</Pill></div>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                {!failed && canCertifyPage && (
                  <Button to={`/console/tally/certify/${election.id}`} variant={ready && main ? 'primary' : 'tonal'} className="w-full md:w-auto">
                    {ready ? `Certify ${election.short_name} results` : `View ${election.short_name} certification`}
                  </Button>
                )}
                <Button variant={failed ? 'tonal' : 'text'} loading={running} loadingText="Running checks" onClick={run} icon={<RefreshCw className="size-4" />}>Run checks again</Button>
              </div>
            </div>
            <div className="min-w-0">
              {failed && (
                <Callout tone="error" className="mb-1" title="Certification is blocked">
                  No one can override a failed check. Fix the records, then run the checks again.
                  {o.incident_ref && (
                    <span className="mt-1 block">
                      {s.perms.grants.records?.includes('view') && o.incident_id
                        ? <Link to={`/console/records/cases/${o.incident_id}`} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">Open incident {o.incident_ref}</Link>
                        : <>Incident {o.incident_ref} was opened. The ELECOM head follows it up in Records.</>}
                    </span>
                  )}
                </Callout>
              )}
              <CheckList checks={v.checks} />
            </div>
          </div>
        );
      }}</ScreenState>
    </section>
  );
}

function Recounts() {
  const q = useApi(() => listRecounts(), []);
  return (
    <Tile>
      <TileHeader title="Recount requests" sub="Count one race again from the stored ballots" />
      <ScreenState q={q} loading={<Skeleton className="h-10" />} empty={(l) => l.length === 0} emptyView={<p className="text-[15px] text-ink-3">No recount has been requested.</p>}>{(list) => (
        <ListGroup>
          {list.map((r) => (
            <ListRow key={r.id} to={`/console/tally/recount/${r.id}`} label={`${r.election_name} · ${r.position_name}`}
              sub={`${r.reference} · ${CASE_STEP_LABEL[r.step]} · ${r.ran_at ? 'Recount run' : 'Recount not run yet'}`} />
          ))}
        </ListGroup>
      )}</ScreenState>
    </Tile>
  );
}

export default function CountAndChecks() {
  const q = useApi(() => listElections(), []);
  return (
    <div data-screen="TAL-02">
      <TallyTabs active="checks" />
      <PageHeader eyebrow="Tally" title="Count and checks" sub="Every check must pass before anyone can certify." />
      <ScreenState q={q}>{(els) => (
        <div className="grid gap-3 md:gap-4">
          <Tile className="divide-y divide-hairline">
            {els.filter((e) => e.event_id && e.id !== 'el-ssc-2026').map((e) => <ElectionRow key={e.id} election={e} main={e.id === 'el-ssc-2027'} />)}
          </Tile>
          <Recounts />
          <p><Link to="/console/tally/zipgrade" className="inline-flex min-h-11 items-center text-[15px] font-bold text-green underline underline-offset-4">Paper elections: import ZipGrade totals</Link></p>
        </div>
      )}</ScreenState>
    </div>
  );
}

// TAL-08 · Recount · /console/tally/recount/:caseId · P3
// Purpose: re-count one race from the stored ballots and compare with the first count.
// Permission: Tally manage. API: getRecount, listRecounts, runRecount.
import { useState } from 'react';
import { FileQuestion, Lock, RefreshCw } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button, ListRow, ListGroup, Skeleton, SkeletonTile, CASE_STEP_LABEL } from '@/components/ui';
import { ScreenState, EmptyState, ErrorState, useToast } from '@/components/patterns';
import { TallyTabs } from '@/components/patterns/records/AreaTabs';
import { useApi } from '@/lib/useApi';
import { getRecount, listRecounts, runRecount } from '@/mock/api';
import { Link } from '@/lib/router';
import { cn, fmtNumber, fmtDateTime } from '@/lib/format';
import type { ScreenProps } from '@/screenRegistry';

/** The address does not point at a recount: say so and offer the real ones. */
function NotARecount() {
  const q = useApi(() => listRecounts(), []);
  return (
    <>
      <PageHeader eyebrow="Tally" title="Recount not found" />
      <div className="grid max-w-3xl gap-3 md:gap-4">
        <Tile>
          <EmptyState icon={<FileQuestion />} className="py-4" title="This address is not a recount request" body="The case may be a complaint or an incident, or the link may be old."
            action={<Button variant="tonal" to="/console/tally/checks">Back to Count and checks</Button>} />
        </Tile>
        <Tile>
          <TileHeader title="Recount requests" />
          <ScreenState q={q} loading={<Skeleton className="h-10" />} empty={(l) => l.length === 0} emptyView={<p className="text-[15px] text-ink-3">No recount has been requested.</p>}>{(list) => (
            <ListGroup>
              {list.map((r) => <ListRow key={r.id} to={`/console/tally/recount/${r.id}`} label={`${r.election_name} · ${r.position_name}`} sub={`${r.reference} · ${CASE_STEP_LABEL[r.step]}`} />)}
            </ListGroup>
          )}</ScreenState>
        </Tile>
      </div>
    </>
  );
}

export default function Recount({ params }: ScreenProps) {
  const id = params.caseId;
  const q = useApi(() => getRecount(id), [id]);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    const r = await runRecount(id);
    setBusy(false);
    toast(r.ok ? { title: 'Recount finished', body: r.data.matches ? 'It matches the first count.' : 'There are differences.', tone: 'success' } : { title: "Couldn't run the recount", body: r.error.message, tone: 'error' });
  };

  let body;
  if (q.status === 'error' && !q.data) {
    body = q.error.status === 404 ? <NotARecount />
      : q.error.status === 401 || q.error.status === 403 ? <ErrorState error={q.error} onRetry={q.reload} />
      : <><PageHeader eyebrow="Tally" title="Recount" /><ErrorState error={q.error} onRetry={q.reload} /></>;
  } else if (!q.data) {
    body = <><PageHeader eyebrow="Tally" title="Recount" /><SkeletonTile lines={4} /></>;
  } else {
    const d = q.data;
    const race = d.position?.name ?? 'race';
    const cands = d.rows.filter((r) => r.kind === 'candidate');
    const second = (name: string) => d.run?.rows.find((r) => r.name === name)?.recount;
    body = (
      <>
        <PageHeader eyebrow={`Case ${d.case.reference} · ${d.election.short_name}`} title={`Recount: ${race}`} />
        {!d.counting ? (
          <Tile><EmptyState icon={<Lock />} title="Counts are sealed until voting closes." body="The recount can run after the first count." /></Tile>
        ) : (
          <div className="grid max-w-3xl gap-3 md:gap-4">
            <Tile aria-labelledby="recount-state">
              <h2 id="recount-state" className={cn('text-[22px] leading-7 font-extrabold tracking-[-0.03em]', d.run && !d.run.matches ? 'text-danger-fg' : 'text-ink')}>
                {!d.run ? 'Not recounted yet' : d.run.matches ? 'The recount matches the first count' : 'The recount differs from the first count'}
              </h2>
              <p className="mt-1 text-[15px] text-ink-2">{d.run ? `Recounted ${fmtDateTime(d.run.at)} from the stored ballots.` : 'Count this race again from the stored ballots. The first count is never changed.'}</p>
              <table className="mt-4 w-full table-fixed text-left text-[15px]">
                <caption className="sr-only">First count compared with the recount</caption>
                <thead>
                  <tr className="text-[13px] text-ink-3">
                    <th scope="col" className="py-2 pr-2 font-semibold">Candidate</th>
                    <th scope="col" className="w-[64px] py-2 text-right font-semibold md:w-28">First</th>
                    <th scope="col" className="w-[72px] py-2 text-right font-semibold md:w-28">Recount</th>
                    <th scope="col" className="w-[56px] py-2 text-right font-semibold md:w-28"><abbr title="Difference" className="no-underline md:hidden">Diff.</abbr><span className="hidden md:inline">Difference</span></th>
                  </tr>
                </thead>
                <tbody>
                  {cands.map((r) => {
                    const name = r.candidate?.name ?? 'Candidate';
                    const again = second(name);
                    const diff = again === undefined ? undefined : again - r.votes;
                    return (
                      <tr key={name} className="border-t border-hairline">
                        <th scope="row" className="py-3 pr-2 font-bold break-words text-ink">{name}</th>
                        <td className="tabular py-3 text-right text-ink">{fmtNumber(r.votes)}</td>
                        <td className="tabular py-3 text-right font-bold text-ink">{again === undefined ? <span className="font-normal text-ink-3">–<span className="sr-only"> not run</span></span> : fmtNumber(again)}</td>
                        <td className={cn('tabular py-3 text-right', diff ? 'font-extrabold text-danger-fg' : 'text-ink-3')}>{diff === undefined ? '–' : diff > 0 ? `+${diff}` : diff}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="mt-3 flex flex-col gap-2 border-t border-hairline pt-4 sm:flex-row sm:items-center sm:gap-5">
                {!d.run && <Button size="lg" className="w-full sm:w-auto" icon={<RefreshCw className="size-[18px]" />} loading={busy} loadingText="Recounting" onClick={run}>Run recount</Button>}
                {d.run && d.can_open_case && <Button size="lg" className="w-full sm:w-auto" to={`/console/records/cases/${d.case.id}`}>Go to the case to decide</Button>}
                {d.run && <Button variant="text" icon={<RefreshCw className="size-4" />} loading={busy} loadingText="Recounting" onClick={run}>Run again</Button>}
                {d.run && !d.can_open_case && <p className="text-[14px] text-ink-3">The ELECOM head records the decision in the case.</p>}
              </div>
            </Tile>
            <Tile>
              <TileHeader title="Why a recount was asked" sub={`Filed by ${d.filed_by}`} className="mb-2" />
              <p className="text-[15px] text-ink-2">{d.case.description}</p>
              {!d.run && d.can_open_case && <Link to={`/console/records/cases/${d.case.id}`} className="inline-flex min-h-11 items-center text-[15px] font-bold text-green underline underline-offset-4">Open the case</Link>}
            </Tile>
          </div>
        )}
      </>
    );
  }
  return <div data-screen="TAL-08"><TallyTabs active="checks" />{body}</div>;
}

// CNS-01 · Candidacy dashboard · /console/candidacy · P2
// Purpose: what needs this officer first, then where every application stands, party slates and deadlines.
// Permission: Candidacy·View. API: getCandidacyDashboard.
import { ChevronRight } from 'lucide-react';
import { PageHeader, Tile, Button, APPLICATION_PILL, ListRow, ListGroup } from '@/components/ui';
import { ScreenState } from '@/components/patterns';
import { Link } from '@/lib/router';
import { useApi } from '@/lib/useApi';
import { getCandidacyDashboard, useSession } from '@/mock/api';
import { hasPerm } from '@/mock/rules';
import { fmtDateTime } from '@/lib/format';
import type { ScreenProps } from '@/screenRegistry';

const ORDER = ['filed', 'under_review', 'needs_fixing', 'not_fixed', 'approved', 'hardcopy_not_received', 'official', 'denied', 'withdrawn', 'disqualified', 'draft'];
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function CandidacyDashboard(_: ScreenProps) {
  const q = useApi(() => getCandidacyDashboard(), []);
  const { perms } = useSession();
  const manage = hasPerm(perms, 'candidacy', 'manage');
  const approver = hasPerm(perms, 'candidacy', 'approve');
  return (
    <div data-screen="CNS-01">
      <PageHeader eyebrow="Candidacy" title="Candidacy overview" sub="Start with the first item. Numbers include only the applications you may see." />
      <ScreenState q={q}>{(d) => {
        const waitingOnCandidate = d.counts.needs_fixing ?? 0;
        const hardcopy = d.counts.approved ?? 0;
        const overdue = d.attention.find((a) => a.label === 'Fix-by date has passed')?.count ?? 0;
        const work = [
          d.to_screen > 0 && { key: 'screen', title: `${count(d.to_screen, 'application', 'applications')} to screen`, sub: 'Check the documents, oldest first.', action: 'Open screening queue', to: '/console/candidacy/queue' },
          overdue > 0 && { key: 'overdue', title: `${count(overdue, 'fix-by date has', 'fix-by dates have')} passed`, sub: 'Extend the deadline or deny.', action: 'See them', to: '/console/candidacy/queue?filter=needs_fixing' },
          manage && hardcopy > 0 && { key: 'hardcopy', title: `${count(hardcopy, 'candidate', 'candidates')} still to bring a hardcopy`, sub: 'Check the signed copy and the CMU ID.', action: 'Open hardcopy desk', to: '/console/candidacy/hardcopy' },
          manage && d.pending_parties > 0 && { key: 'parties', title: `${count(d.pending_parties, 'party', 'parties')} waiting for approval`, sub: 'A party needs approval before it can take candidates.', action: 'Review parties', to: '/console/candidacy/parties' },
          approver && d.pending_materials > 0 && { key: 'materials', title: `${count(d.pending_materials, 'campaign material', 'campaign materials')} to review`, sub: 'Posters, flyers and videos.', action: 'Review materials', to: '/console/candidacy/materials' },
        ].filter(Boolean) as Array<{ key: string; title: string; sub: string; action: string; to: string }>;
        const [first, ...rest] = work;
        return (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-5">
            <div className="flex min-w-0 flex-col gap-4">
              <Tile aria-labelledby="next-h">
                {first ? (
                  <>
                    <p className="text-[14px] font-semibold text-ink-3">Do this next</p>
                    <h2 id="next-h" className="mt-0.5 text-[22px] leading-7 font-extrabold tracking-[-0.03em] text-ink">{first.title}</h2>
                    <p className="mt-1 text-[15px] text-ink-3">{first.sub}</p>
                    <Button to={first.to} arrow size="lg" className="mt-4 w-full md:w-auto">{first.action}</Button>
                  </>
                ) : (
                  <>
                    <h2 id="next-h" className="text-[20px] font-extrabold tracking-[-0.02em] text-ink">Nothing needs you right now</h2>
                    <p className="mt-1 text-[15px] text-ink-3">New applications show up here when students file them.</p>
                    <Button to="/console/candidacy/queue" variant="tonal" className="mt-4 w-full md:w-auto">Open screening queue</Button>
                  </>
                )}
                {rest.length > 0 && (
                  <ul className="mt-4 divide-y divide-hairline border-t border-hairline">
                    {rest.map((w) => (
                      <li key={w.key}>
                        <Link to={w.to} className="press flex min-h-16 items-center gap-3 rounded-xl py-3">
                          <span className="min-w-0 flex-1"><span className="block text-[16px] font-bold text-ink">{w.title}</span><span className="block text-[14px] text-ink-3">{w.sub}</span></span>
                          <span className="shrink-0 text-[14px] font-bold text-green max-md:sr-only">{w.action}</span>
                          <ChevronRight className="size-4 shrink-0 text-green" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {waitingOnCandidate > 0 && (
                  <p className="mt-3 border-t border-hairline pt-3 text-[14px] text-ink-3">
                    Waiting on candidates, nothing for you yet: <Link to="/console/candidacy/queue?filter=needs_fixing" className="font-bold text-green underline underline-offset-4">{waitingOnCandidate} asked to fix documents</Link>
                  </p>
                )}
              </Tile>

              <Tile aria-labelledby="slate-h">
                <h2 id="slate-h" className="text-[18px] font-extrabold tracking-[-0.02em] text-ink">Party slates</h2>
                <p className="text-[13px] text-ink-3">Positions that have an application from each approved party.</p>
                {d.parties.length === 0 ? <p className="mt-3 text-[14px] text-ink-3">No approved parties yet.</p> : (
                  <ul className="mt-2 divide-y divide-hairline">
                    {d.parties.map((p) => {
                      const pctDone = p.total ? Math.round((p.filled / p.total) * 100) : 0;
                      return (
                        <li key={p.party_id} className="py-3">
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="font-bold text-ink">{p.name}</span>
                            <span className="tabular text-[14px] text-ink-2">{p.filled} of {p.total} positions</span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-field" aria-hidden>
                            <div className="h-full rounded-full bg-green" style={{ width: `${pctDone}%` }} />
                          </div>
                          {p.missing.length > 0 && (
                            <details className="group mt-1">
                              <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-[14px] font-bold text-green md:min-h-9 [&::-webkit-details-marker]:hidden"><span className="group-open:hidden">Show open positions</span><span className="hidden group-open:inline">Hide open positions</span></summary>
                              <ul className="list-disc pl-5 text-[14px] text-ink-2">{p.missing.map((m) => <li key={m}>{m}</li>)}</ul>
                            </details>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Tile>
            </div>

            <div className="flex min-w-0 flex-col gap-4">
              <Tile pad="sm" className="md:p-5" aria-labelledby="status-h">
                <h2 id="status-h" className="px-1 text-[16px] font-extrabold text-ink">All {d.total} applications</h2>
                <ListGroup className="mt-1 px-1">
                  {ORDER.filter((s) => d.counts[s]).map((s) => <ListRow className="rounded-none!" key={s} to={`/console/candidacy/queue?filter=${s}`} label={APPLICATION_PILL[s].label} value={<span className="tabular">{d.counts[s]}</span>} />)}
                </ListGroup>
              </Tile>
              <Tile pad="sm" className="md:p-5" aria-labelledby="dl-h">
                <h2 id="dl-h" className="px-1 text-[16px] font-extrabold text-ink">Deadlines</h2>
                <ul className="mt-1 divide-y divide-hairline px-1">
                  {d.deadlines.map((x) => (
                    <li key={x.label} className="py-2 text-[14px]">
                      <span className="block text-ink-2">{x.label}</span>
                      <span className="tabular block font-bold text-ink">{fmtDateTime(x.at)}</span>
                    </li>
                  ))}
                </ul>
                {d.hardcopy_venues.length > 0 && <p className="px-1 pt-2 text-[13px] text-ink-3">Hardcopies go to {d.hardcopy_venues.join(' or ')}.</p>}
              </Tile>
            </div>
          </div>
        );
      }}</ScreenState>
    </div>
  );
}

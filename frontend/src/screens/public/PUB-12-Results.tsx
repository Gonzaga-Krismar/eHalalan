// PUB-12 · Results (certified) · /results and /results/:electionId · P1
// Scan first: one "Who won" row per position; every vote opens on demand.
// Also: the 24-hour protest window while it is open, turnout against 2026, and results by college.
// Only certified, published results. API: getResults (404 until published), listElections.
import { Download, Hourglass, ShieldCheck } from 'lucide-react';
import { Button, Callout, PageHeader, PartyTag, ProgressRing, Tile } from '@/components/ui';
import { BarList, EmptyState, LinkTabs, ScreenState, useToast, SimpleTable } from '@/components/patterns';
import { CollegeResults, GroupTitle, ResultEntry, candName, seatsByParty } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { getResults, listElections, personName, useNow, useSession } from '@/mock/api';
import { fmtDateTime, fmtNumber, pct } from '@/lib/format';
import { Link } from '@/lib/router';
import type { ScreenProps } from '@/screenRegistry';

export default function Results({ params }: ScreenProps) {
  const electionId = params.electionId ?? 'el-ssc-2027';
  const q = useApi(() => getResults(electionId), [electionId]);
  const els = useApi(() => listElections(), []);
  const toast = useToast();
  const { user, is_student } = useSession();
  const elections = els.data ?? [];
  const now = useNow(30_000);

  return (
    <div data-screen="PUB-12">
      <PageHeader eyebrow={elections.find((e) => e.id === electionId)?.name ?? 'Results'} title="Official results" />
      {elections.length > 1 && <LinkTabs label="Election" active={electionId} tabs={elections.map((e) => ({ key: e.id, to: `/results/${e.id}`, label: <span className="min-w-11 text-center">{e.short_name}</span> }))} />}
      {q.status === 'error' && q.error.status === 404 ? (
        <Tile>
          <EmptyState icon={<Hourglass />} title="Results are not published yet" body="Certified results appear here after ELECOM checks the count and publishes them. Results night is Apr 29, 9:00 PM."
            action={<div className="flex flex-wrap justify-center gap-2"><Button to="/results/el-ssc-2026" variant="tonal">See past results (SSC 2026)</Button><Button to="/status" variant="text">See the timeline</Button></div>} />
        </Tile>
      ) : (
        <ScreenState q={q}>
          {({ result, versions, election, positions, candidates, colleges, protest_closes, previous_turnout }) => {
            const cert = result.certifications[result.certifications.length - 1];
            const races = result.positions.map((pr) => ({ pr, position: positions.find((p) => p.id === pr.position_id)! })).filter((x) => x.position);
            const firstOpen = races.find((x) => x.position.kind === 'race' && !x.pr.uncontested && !x.pr.tie)?.pr.position_id;
            const university = election.scope_college_id ? [] : races.filter((x) => !x.position.college_id);
            const councilors = election.scope_college_id ? [] : races.filter((x) => x.position.college_id);
            const groups = university.length && councilors.length
              ? [{ key: 'u', title: 'University officers', rows: university }, { key: 'c', title: 'College councilors', rows: councilors }]
              : [{ key: 'all', title: '', rows: races }];
            const seats = seatsByParty(result.positions, candidates).filter((s) => s.seats > 0);
            const superseded = versions.find((v) => v.status === 'superseded');
            const protestOpen = !!protest_closes && Date.parse(protest_closes) > now.getTime();
            const byCollege = races.filter((x) => x.pr.by_college?.length);
            const share = (t: { voted: number; eligible: number }) => (t.voted / t.eligible) * 100;
            const change = previous_turnout ? Number(share(result.turnout).toFixed(1)) - Number(share(previous_turnout).toFixed(1)) : 0;
            const changeLine = previous_turnout ? (Math.abs(change) < 0.05 ? `The same turnout as in ${previous_turnout.year}.` : `${Math.abs(change).toFixed(1)} points ${change > 0 ? 'higher' : 'lower'} than in ${previous_turnout.year}.`) : '';
            return (
              <>
                <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <p className="inline-flex items-center gap-2 text-[14px] text-ink-3-grey"><ShieldCheck className="size-5 shrink-0 text-green" aria-hidden />
                    {cert ? `Certified ${fmtDateTime(cert.at)} · ${result.certifications.length} approvers` : `Published ${result.published_at ? fmtDateTime(result.published_at) : ''}`}</p>
                  <Button variant="text" size="sm" icon={<Download className="size-4" />} onClick={() => toast({ title: 'Downloaded results PDF', body: `${election.name}, version ${result.version}`, tone: 'success' })}>Download PDF</Button>
                  {election.id === 'el-ssc-2027' && <Button to="/results/reveal" variant="text" size="sm">Watch results night</Button>}
                </div>
                {result.version > 1 && <Callout tone="info" className="mb-3" title={`Corrected results · version ${result.version}`}>{superseded?.superseded_reason ?? 'These results replace an earlier version.'}</Callout>}

                {protestOpen && (
                  <Callout tone="info" className="mb-3" title={`Protests can be filed until ${fmtDateTime(protest_closes!)}`}>
                    The protest window is open for 24 hours after publishing.
                    <span className="block"><Link to="/me/cases/new" className="inline-flex min-h-11 items-center font-bold text-green underline underline-offset-4">File a complaint{user ? '' : ' (sign in needed)'}</Link></span>
                  </Callout>
                )}

                <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start lg:gap-4">
                  <Tile className="lg:col-span-8">
                    <GroupTitle>Who won</GroupTitle>
                    <p className="mt-1 text-[14px] text-ink-3">Open a position to see every vote.</p>
                    {groups.map((g) => (
                      <section key={g.key} aria-label={g.title || 'Positions'}>
                        {g.title && <h3 className="mt-5 text-[13px] font-extrabold text-ink-3">{g.title}</h3>}
                        <div className="divide-y divide-hairline">
                          {g.rows.map(({ pr, position }) => (
                            <ResultEntry key={pr.position_id} position={position} pr={pr} candidates={candidates} defaultOpen={pr.position_id === firstOpen}
                              note={is_student && !election.scope_college_id && position.college_id && position.college_id === user?.college_id ? 'Your college' : undefined} />
                          ))}
                        </div>
                      </section>
                    ))}
                  </Tile>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:col-span-4 lg:grid-cols-1 lg:gap-4">
                    <Tile>
                      <GroupTitle className="mb-3">Turnout</GroupTitle>
                      <div className="flex items-center gap-4">
                        <ProgressRing value={(result.turnout.voted / result.turnout.eligible) * 100} size={84} label={`Turnout ${pct(result.turnout.voted, result.turnout.eligible)}`} />
                        <p className="tabular text-[15px] text-ink-2">{fmtNumber(result.turnout.voted)} of {fmtNumber(result.turnout.eligible)} voted</p>
                      </div>
                      {previous_turnout && (
                        <div className="mt-4 border-t border-hairline pt-3" data-testid="turnout-compare">
                          <h3 className="text-[15px] font-bold text-ink">Compared with {previous_turnout.year}</h3>
                          <p className="mb-2 text-[14px] text-ink-3">{changeLine}</p>
                          <BarList max={100} labelHeader="Year" valueHeader="Turnout" summary={`Turnout 2027: ${pct(result.turnout.voted, result.turnout.eligible)}. ${previous_turnout.year}: ${pct(previous_turnout.voted, previous_turnout.eligible)}. ${changeLine}`}
                            data={[{ label: '2027', t: result.turnout, color: undefined }, { label: previous_turnout.year, t: previous_turnout, color: '#AEAEB2' }].map(({ label, t, color }) => ({
                              label, value: share(t), color, display: pct(t.voted, t.eligible), sub: `${fmtNumber(t.voted)} of ${fmtNumber(t.eligible)} voted`,
                            }))} />
                        </div>
                      )}
                    </Tile>
                    {seats.length > 0 && (
                      <Tile>
                        <GroupTitle className="mb-2">Seats won</GroupTitle>
                        <ul className="divide-y divide-hairline">
                          {seats.map((s) => (
                            <li key={s.name} className="flex items-center justify-between gap-3 py-2.5">
                              <PartyTag party={s.key} name={s.name} />
                              <span className="tabular text-[15px] font-extrabold text-ink">{s.seats} {s.seats === 1 ? 'seat' : 'seats'}</span>
                            </li>
                          ))}
                        </ul>
                      </Tile>
                    )}
                  </div>
                </div>

                <CollegeResults className="mt-3 lg:mt-4" races={byCollege} colleges={colleges} candidates={candidates} />

                <Tile className="mt-3 lg:mt-4">
                  <details>
                    <summary className="flex min-h-11 cursor-pointer items-center text-[16px] font-bold text-green">Show all results as a table</summary>
                    <div className="mt-3 overflow-x-auto"><SimpleTable headers={['Position', 'Candidate', 'Votes', 'Share']} rows={races.flatMap(({ pr, position }) => [
                      ...pr.rows.map((r) => [position.name, candName(candidates, r.candidate_id) + (r.winner ? ' (winner)' : ''), fmtNumber(r.votes), `${r.pct.toFixed(1)}%`]),
                      [position.name, 'Left blank', fmtNumber(pr.blank_votes), ''],
                    ])} /></div>
                  </details>
                </Tile>
                <p className="mt-3 text-[13px] text-ink-3-grey">Certified by: {result.certifications.map((c) => personName(c.by)).join(', ') || 'ELECOM'} · Version {result.version}</p>
              </>
            );
          }}
        </ScreenState>
      )}
    </div>
  );
}

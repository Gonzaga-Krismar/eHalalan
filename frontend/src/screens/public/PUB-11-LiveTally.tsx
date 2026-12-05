// PUB-11 · Live turnout and tally · /live · P1
// Purpose: turnout while voting; unofficial live count only when ELECOM switches it on. Permission: anyone.
// Order: pause (if any) → UNOFFICIAL label → the number → detail. Every candidate label gets the same bar colour.
// API: getTurnout, getLiveTally (403 when off or paused).
import { useEffect } from 'react';
import { Users } from 'lucide-react';
import { Callout, PageHeader, ProgressRing, Tile } from '@/components/ui';
import { BarList, ColumnChart, EmptyState, ScreenState, Timeline, type TimelineStep } from '@/components/patterns';
import { GroupTitle, activePauses, pauseDetail } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { getLiveTally, getTurnout } from '@/mock/api';
import { fmtNumber, fmtTime, pct } from '@/lib/format';
import { Link } from '@/lib/router';
import type { LiveTally as Tally, VotingWindowEvent } from '@/data/types';

const EVENT_TEXT: Record<VotingWindowEvent['type'], string> = {
  zero_report: 'Zero report: ballot box opened empty', opened: 'Voting opened', paused: 'Voting paused', resumed: 'Voting resumed',
  extended: 'Voting extended', closed: 'Voting closed', closing_report: 'Closing report',
};
const UPDATE_EVERY = 30 * 60_000; // DEC-57

export default function LiveTally() {
  const turnout = useApi(() => getTurnout(), []);
  const tally = useApi(() => getLiveTally('el-ssc-2027'), []);
  const phase = turnout.data?.phase;
  const closed = phase === 'counting' || phase === 'results' || phase === 'archived';
  useEffect(() => {
    if (closed) return;
    const id = setInterval(() => { turnout.reload(); tally.reload(); }, 30_000);
    return () => clearInterval(id);
  }, [closed]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = tally.status === 'ready' ? tally.data : undefined;
  const paused = tally.status === 'error' && tally.error.code === 'live_tally_paused' ? tally.error.message : undefined;
  return (
    <div data-screen="PUB-11">
      <PageHeader eyebrow="SSC Election 2027" title={live ? 'Live count' : closed ? 'Final turnout' : 'Live turnout'} />
      <ScreenState q={turnout}>
        {(d) => {
          const t = d.turnout;
          if (!t) return <Tile><EmptyState icon={<Users />} title="Voting has not started" body="Turnout appears here when voting opens on Apr 29, 8:00 AM." action={<Link to="/schedule" className="inline-flex min-h-11 items-center font-bold text-green">See the schedule</Link>} /></Tile>;
          const colleges = t.by_college.map((c) => ({ label: d.colleges.find((x) => x.id === c.college_id)?.code ?? '?', value: (c.voted / c.eligible) * 100, display: `${((c.voted / c.eligible) * 100).toFixed(0)}%` }));
          const steps: TimelineStep[] = d.window_events.map((e) => ({
            title: EVENT_TEXT[e.type] + (e.scope !== 'all' && e.scope !== 'onsite' ? ` · ${d.colleges.find((c) => c.id === e.scope)?.name ?? ''}` : ''),
            sub: e.reason, date: fmtTime(e.at), state: e.type === 'paused' ? 'warn' : 'done',
          }));
          const pauses = closed ? [] : activePauses(d.window_events);
          return (
            <>
              {pauses.map((p) => (
                <Callout key={p.id} tone="warning" className="mb-3"
                  title={p.scope === 'all' ? 'Voting is paused' : p.scope === 'onsite' ? 'On-site voting is paused' : `On-site voting at ${d.colleges.find((c) => c.id === p.scope)?.name ?? 'one college'} is paused`}>
                  {pauseDetail(p)}
                </Callout>
              ))}
              {live && (
                <div className="mb-3 rounded-card bg-warn-bg p-4 text-warn-fg md:p-5">
                  <p className="text-[20px] leading-6 font-extrabold tracking-[-0.01em]">UNOFFICIAL · Live tally · Not certified</p>
                  <p className="mt-1 max-w-[72ch] text-[14px]">Names stay hidden until ELECOM certifies the result. "Candidate 1" is shuffled for each position, so it isn't the first name on the ballot. Uncontested positions aren't shown.</p>
                </div>
              )}
              <p className="tabular mb-3 text-[14px] text-ink-3-grey" aria-live="polite">
                {closed ? `Voting has closed. ${live ? `The live count is frozen at ${fmtTime(live.updated_at)}.` : `Turnout as of ${fmtTime(t.at)}.`}`
                  : live ? `Count updated ${fmtTime(live.updated_at)} · next update ${fmtTime(new Date(Date.parse(live.updated_at) + UPDATE_EVERY))}`
                    : `Turnout updated ${fmtTime(t.at)} · refreshes every 30 seconds`}
              </p>
              {paused && !closed && <Callout tone="warning" className="mb-3" title="The live tally is paused">{paused}</Callout>}
              {live && <TallyBlock tally={live} />}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:gap-4">
                <Tile className="md:col-span-12 lg:col-span-4">
                  <GroupTitle className="mb-4">Turnout</GroupTitle>
                  <div className="flex items-center gap-4">
                    <ProgressRing value={(t.voted / t.eligible) * 100} label={`Turnout ${pct(t.voted, t.eligible)}`} />
                    <div><p className="tabular text-[32px] leading-9 font-extrabold tracking-[-0.03em]">{fmtNumber(t.voted)}</p><p className="tabular text-[14px] text-ink-3">of {fmtNumber(t.eligible)} voted · {pct(t.voted, t.eligible)}</p></div>
                  </div>
                  <p className="tabular mt-3 text-[13px] text-ink-3">Online {fmtNumber(t.by_channel.online)} · On-site {fmtNumber(t.by_channel.onsite)}</p>
                  {!live && !paused && !closed && <p className="mt-3 border-t border-hairline pt-3 text-[14px] text-ink-2">The live count is off, so only turnout is shown. Certified results are posted after voting closes and the count is checked.</p>}
                  {closed && <Link to="/results" className="mt-2 flex min-h-11 w-fit items-center text-[15px] font-bold text-green">Go to results</Link>}
                </Tile>
                <Tile className="md:col-span-12 lg:col-span-8">
                  <GroupTitle>Turnout by college</GroupTitle>
                  <p className="mb-4 text-[13px] text-ink-3">Share of each college's voters. Letters are college codes.</p>
                  <ColumnChart data={colleges} max={100} height={130} summary={`Turnout by college, from ${Math.min(...colleges.map((c) => c.value)).toFixed(0)} to ${Math.max(...colleges.map((c) => c.value)).toFixed(0)} percent.`} labelHeader="College" valueHeader="Turnout" />
                </Tile>
                <Tile className="md:col-span-7">
                  <GroupTitle className="mb-4">Voters by hour</GroupTitle>
                  <ColumnChart data={t.by_hour.map((h) => ({ label: `${Number(h.hour) % 12 || 12}${Number(h.hour) < 12 ? 'a' : 'p'}`, value: h.voted }))} height={120} summary={`Voters per hour, busiest ${Math.max(...t.by_hour.map((h) => h.voted)).toLocaleString()}.`} labelHeader="Hour" valueHeader="Voters" />
                </Tile>
                <Tile className="md:col-span-5">
                  <GroupTitle>Voting window</GroupTitle>
                  <p className="mb-4 text-[13px] text-ink-3">Reports and pauses</p>
                  {steps.length ? <Timeline steps={steps} /> : <p className="text-[14px] text-ink-3">No events yet.</p>}
                </Tile>
              </div>
            </>
          );
        }}
      </ScreenState>
    </div>
  );
}

function TallyBlock({ tally }: { tally: Tally }) {
  return (
    <section aria-label="Unofficial live count" className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
      {tally.positions.map((p) => 'rows' in p && (
        <Tile key={p.position_id}>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3"><GroupTitle>{p.name}</GroupTitle><span className="tabular text-[13px] text-ink-3">{fmtNumber(p.total)} ballots</span></div>
          <BarList summary={`${p.name}, unofficial: ${p.rows.map((r) => `${r.label} ${r.votes} votes`).join(', ')}; left blank ${p.blank.votes}.`} max={p.total}
            data={[...p.rows.map((r) => ({ label: r.label, value: r.votes, display: `${fmtNumber(r.votes)} · ${r.pct}%`, color: '#14663C' })), { label: 'Left blank', value: p.blank.votes, display: `${fmtNumber(p.blank.votes)} · ${p.blank.pct}%`, color: '#AEAEB2' }]} />
        </Tile>
      ))}
    </section>
  );
}

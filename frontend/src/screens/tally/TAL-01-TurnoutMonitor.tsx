// TAL-01 · Turnout monitor · /console/tally/turnout · P1
// Purpose: watch participation during voting without ever seeing votes (turnout only).
// Permission: Tally view, or a party watcher. API: getTurnoutMonitor. Refreshes every 30 s.
import { useEffect } from 'react';
import { CalendarClock } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Callout } from '@/components/ui';
import { ScreenState, ColumnChart, SimpleTable, EmptyState } from '@/components/patterns';
import { TallyTabs } from '@/components/patterns/records/AreaTabs';
import { Disclosure } from '@/components/patterns/records/bits';
import { useApi } from '@/lib/useApi';
import { getTurnoutMonitor } from '@/mock/api';
import { cn, fmtNumber, fmtTime, fmtDateTime, pct } from '@/lib/format';
import type { VotingWindowEvent } from '@/data/types';

const EVENT_WORD: Record<VotingWindowEvent['type'], string> = {
  opened: 'Opened', paused: 'Paused', resumed: 'Resumed', extended: 'Extended', closed: 'Closed', zero_report: 'Zero report', closing_report: 'Closing report',
};

/** Pauses that have not been resumed: what is wrong right now. */
function openPauses(events: VotingWindowEvent[]): VotingWindowEvent[] {
  const open = new Map<string, VotingWindowEvent>();
  for (const e of [...events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    if (e.type === 'paused') open.set(e.scope, e);
    if (e.type === 'resumed') open.delete(e.scope);
    if (e.type === 'closed' && e.scope === 'all') open.clear();
  }
  return [...open.values()];
}

function Bar({ value, className }: { value: number; className?: string }) {
  return (
    <span aria-hidden className={cn('block h-2 overflow-hidden rounded-full bg-field', className)}>
      <span className="block h-full rounded-full bg-green" style={{ width: `${Math.min(100, value)}%` }} />
    </span>
  );
}

export default function TurnoutMonitor() {
  const q = useApi(() => getTurnoutMonitor(), []);
  useEffect(() => { const id = setInterval(q.reload, 30_000); return () => clearInterval(id); }, [q.reload]);
  const sealed = q.data ? q.data.phase === 'voting' || !q.data.turnout : true;
  return (
    <div data-screen="TAL-01">
      <TallyTabs active="turnout" />
      <PageHeader eyebrow="SSC Election 2027" title="Turnout monitor" sub={sealed ? 'Who has voted, never what they voted. Vote counts stay sealed until voting closes.' : 'Who voted, never what they voted.'} />
      <ScreenState q={q}>{(d) => {
        const t = d.turnout;
        if (!t) {
          return <Tile><EmptyState icon={<CalendarClock />} title={`Voting starts ${fmtDateTime(d.voting_starts)}`} body="The turnout count appears here as soon as voting opens. There is nothing to do until then." /></Tile>;
        }
        const colName = (id: string) => d.colleges.find((c) => c.id === id)?.name ?? id;
        const open = d.phase === 'voting';
        const share = (t.voted / t.eligible) * 100;
        const diff = t.voted - t.ballots_in_box;
        const channels = t.by_channel.online + t.by_channel.onsite;
        const pauses = open ? openPauses(d.window_events) : [];
        const where = (s: string) => (s === 'all' ? 'All voting' : s === 'onsite' ? 'On-site voting' : `${colName(s)} on-site voting`);
        return (
          <div className="grid gap-3 md:gap-4">
            <Tile aria-label="Turnout now">
              <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-10">
                <div>
                  <h2 className="text-[14px] font-semibold text-ink-3">{open ? 'Voted so far' : 'Final turnout'}</h2>
                  <p className="tabular mt-1 text-ink"><span className="text-[40px] leading-[44px] font-extrabold tracking-[-0.035em]">{fmtNumber(t.voted)}</span> <span className="text-[18px] font-bold whitespace-nowrap">of {fmtNumber(t.eligible)} ({pct(t.voted, t.eligible, 1)})</span></p>
                  <Bar value={share} className="mt-3 h-3" />
                  <p className="mt-2 text-[13px] text-ink-3">Updated {fmtTime(t.at)}. Refreshes every 30 seconds.</p>
                </div>
                <dl className="grid grid-cols-2 content-center gap-x-6 gap-y-4 border-t border-hairline pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                  <div className="col-span-2">
                    <dt className="text-[14px] font-semibold text-ink-3">Ballots in box</dt>
                    <dd className="tabular text-[22px] font-extrabold text-ink">{fmtNumber(t.ballots_in_box)}</dd>
                    <dd className={cn('text-[14px] font-semibold', diff === 0 ? 'text-green' : 'text-danger-fg')}>{diff === 0 ? 'Matches the number of voters recorded' : `Does not match: ${fmtNumber(Math.abs(diff))} apart`}</dd>
                  </div>
                  <div><dt className="text-[14px] text-ink-3">Online</dt><dd className="tabular text-[17px] font-bold text-ink">{fmtNumber(t.by_channel.online)} <span className="text-[14px] font-medium text-ink-3">({pct(t.by_channel.online, channels, 0)})</span></dd></div>
                  <div><dt className="text-[14px] text-ink-3">On-site</dt><dd className="tabular text-[17px] font-bold text-ink">{fmtNumber(t.by_channel.onsite)} <span className="text-[14px] font-medium text-ink-3">({pct(t.by_channel.onsite, channels, 0)})</span></dd></div>
                </dl>
              </div>
            </Tile>

            {pauses.map((e) => (
              <Callout key={e.id} tone="warning" title={`${where(e.scope)} is paused since ${fmtTime(e.at)}`}>{e.reason ?? 'No reason recorded.'}</Callout>
            ))}

            <div className="grid items-start gap-3 md:gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <Tile>
                <TileHeader title="By college" sub="Share of each college's voters who have voted" />
                <table className="w-full text-left text-[15px]">
                  <thead>
                    <tr className="text-[13px] text-ink-3">
                      <th scope="col" className="py-2 pr-2 font-semibold">College</th>
                      <th scope="col" className="py-2 pr-3 text-right font-semibold">Voted</th>
                      <th scope="col" className="py-2 pr-3 text-right font-semibold">Voters</th>
                      <th scope="col" className="py-2 text-right font-semibold">Turnout</th>
                    </tr>
                  </thead>
                  <tbody>
                    {t.by_college.map((c) => {
                      const p = (c.voted / c.eligible) * 100;
                      return (
                        <tr key={c.college_id} className="border-t border-hairline">
                          <th scope="row" className="py-2.5 pr-2 font-bold text-ink">{colName(c.college_id)}</th>
                          <td className="tabular py-2.5 pr-3 text-right font-semibold text-ink">{fmtNumber(c.voted)}</td>
                          <td className="tabular py-2.5 pr-3 text-right text-ink-3">{fmtNumber(c.eligible)}</td>
                          <td className="py-2.5 text-right">
                            <span className="flex items-center justify-end gap-3"><Bar value={p} className="hidden w-24 md:block xl:w-40" /><span className="tabular w-14 font-semibold text-ink">{p.toFixed(1)}%</span></span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Tile>
              <div className="grid gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-1">
                <Tile>
                  <TileHeader title="What happened today" sub="Pauses, extensions and reports" />
                  {d.window_events.length === 0 ? <p className="text-[15px] text-ink-3">Nothing has changed since voting opened.</p> : (
                    <ul className="divide-y divide-hairline">
                      {[...d.window_events].reverse().map((e) => (
                        <li key={e.id} className="flex gap-3 py-2.5 text-[14px]">
                          <span className="tabular w-[68px] shrink-0 text-ink-3">{fmtTime(e.at)}</span>
                          <span className="min-w-0 text-ink-2"><b className="text-ink">{EVENT_WORD[e.type]}</b> · {where(e.scope)}{e.reason && <span className="block text-ink-3">{e.reason}</span>}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Tile>
                <Tile>
                  <TileHeader title="By year level" />
                  <SimpleTable headers={['Year', 'Voted', 'Turnout']} rows={t.by_year.map((y) => [`Year ${y.year_level}`, fmtNumber(y.voted), pct(y.voted, y.eligible)])} />
                </Tile>
              </div>
            </div>

            <Tile pad="sm" className="px-5 md:px-6">
              <Disclosure summary="Show ballots by hour">
                <ColumnChart height={120} labelHeader="Hour" valueHeader="Voted" summary="Ballots recorded in each hour of voting day."
                  data={t.by_hour.map((h) => ({ label: `${Number(h.hour) % 12 || 12}${Number(h.hour) < 12 ? 'a' : 'p'}`, value: h.voted, display: fmtNumber(h.voted) }))} />
              </Disclosure>
            </Tile>
          </div>
        );
      }}</ScreenState>
    </div>
  );
}

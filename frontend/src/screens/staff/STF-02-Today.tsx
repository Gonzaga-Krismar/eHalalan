// STF-02 · Today · /console · P1
// Purpose: a ranked work list for the current phase and the person's permissions (DEC-15).
// Order: the one next action, then other waiting work, then read-only facts and recent activity.
// Permission: any staff (party watchers get a read-only version). API: getTodayItems, getTourState.
import { ChevronRight, TriangleAlert } from 'lucide-react';
import { PageHeader, Tile, HeroTile, Button, Callout, ListRow, ListGroup } from '@/components/ui';
import { ScreenState } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { useNow, getTodayItems, getTourState, type TodayItem, type TodayData } from '@/mock/api';
import { fmtDay, fmtDateTime, fmtLongDay, fmtDuration, fmtNumber, pct, cn } from '@/lib/format';
import { Link } from '@/lib/router';
import { FirstLoginTour } from './STF-05-Help';

export default function Today() {
  const q = useApi(() => getTodayItems(), []);
  const tour = useApi(() => getTourState(), []);
  const now = useNow(1000);
  const d = q.data;
  const fill = (s: string) => s
    .replace('{MIN}', d?.pauses[0] ? fmtDuration(now.getTime() - Date.parse(d.pauses[0].since)) : '')
    .replace('{LEFT}', d?.closes_at ? fmtDuration(Date.parse(d.closes_at) - now.getTime()) : '');
  return (
    <div data-screen="STF-02">
      <PageHeader eyebrow={d ? `${d.election_name} · ${fmtLongDay(now)}` : fmtLongDay(now)} title="Today" sub={d ? fill(d.summary) : undefined} />
      <ScreenState q={q}>{(data) => <TodayBody d={data} now={now} fill={fill} />}</ScreenState>
      {tour.data?.pending && <FirstLoginTour />}
    </div>
  );
}

function TodayBody({ d, now, fill }: { d: TodayData; now: Date; fill: (s: string) => string }) {
  const first = d.items[0];
  const next = first && first.tone !== 'ok' ? first : null;
  const rest = d.items.filter((i) => i !== next);
  const tasks = rest.filter((i) => i.tone !== 'ok');
  const info = rest.filter((i) => i.tone === 'ok');
  const showPause = d.pauses.length > 0 && next?.id !== 'resume';
  const hasSide = d.facts.length > 0 || d.upcoming.length > 0 || (d.phase === 'voting' && !d.can.read_only);

  return (
    <div className={cn('flex flex-col gap-4', hasSide && 'lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-5')}>
      <div className="flex min-w-0 flex-col gap-4">
        {d.recovery && <Callout tone="warning" title="Recovery mode is on">Voting is closed until two people reopen it.</Callout>}
        {showPause && d.pauses.map((p) => (
          <Callout key={p.scope} tone="warning" title={`${p.label} for ${fmtDuration(now.getTime() - Date.parse(p.since))}`}>Online voting continues.</Callout>
        ))}

        {next ? (
          <HeroTile className="p-5 md:p-7">
            <p className="text-[14px] font-semibold text-white/80">Do this next</p>
            <h2 className="mt-1 max-w-xl text-[24px] leading-7 font-extrabold tracking-[-0.03em] md:text-[28px] md:leading-8">{fill(next.title)}</h2>
            <p className="mt-1.5 max-w-xl text-[15px] text-white/85">{fill(next.sub)}</p>
            <Button variant="onHero" size="lg" to={next.to} arrow className="mt-4 w-full md:w-auto">{next.action}</Button>
          </HeroTile>
        ) : (
          <Tile>
            <h2 className="text-[20px] leading-6 font-extrabold tracking-[-0.02em] text-ink">{d.can.read_only ? 'Nothing for you to do right now' : "You're all caught up"}</h2>
            <p className="mt-1 max-w-lg text-[15px] text-ink-3">
              {d.can.read_only
                ? 'As a party watcher you can follow turnout on voting day and watch certification. You cannot change anything.'
                : 'Nothing needs you right now. New work appears here by itself.'}
            </p>
          </Tile>
        )}

        {tasks.length > 0 && <WorkList title={next ? 'Also waiting for you' : 'Waiting for you'} note={d.scope_college ? `${d.scope_college} only` : undefined} items={tasks} fill={fill} />}
        {d.turnout && <Turnout d={d} />}
        {info.length > 0 && <WorkList title="For your information" items={info} fill={fill} />}
        {d.can.read_only && !d.turnout && (
          <Tile><p className="text-[15px] text-ink-3">Turnout appears here once voting opens. It shows how many have voted, never for whom.</p></Tile>
        )}
      </div>

      {hasSide && (
        <div className="flex min-w-0 flex-col gap-4">
          {(d.facts.length > 0 || d.upcoming.length > 0) && (
            <Tile pad="sm" className="md:p-5">
              {d.facts.length > 0 && (
                <>
                  <h2 className="text-[16px] font-extrabold text-ink">Where things stand</h2>
                  <ListGroup className="mt-1">
                    {d.facts.map((f) => (
                      <ListRow className="rounded-none!" key={f.id} to={f.to} chevron={false} label={f.label} sub={f.note} value={<span className={cn('tabular text-[17px] font-extrabold', f.to && 'underline decoration-ink-4/60 underline-offset-4')}>{f.value}</span>} />
                    ))}
                  </ListGroup>
                </>
              )}
              {d.upcoming.length > 0 && (
                <div className={cn(d.facts.length > 0 && 'mt-3 border-t border-hairline pt-3')}>
                  <h2 className="text-[16px] font-extrabold text-ink">Coming up</h2>
                  <ul className="mt-1">
                    {d.upcoming.map((m) => (
                      <li key={m.key} className="flex min-h-9 items-center justify-between gap-3 text-[14px]"><span className="text-ink-2">{m.label}</span><span className="tabular shrink-0 font-semibold text-ink">{fmtDay(m.at)}</span></li>
                    ))}
                  </ul>
                </div>
              )}
            </Tile>
          )}
          {d.phase === 'voting' && !d.can.read_only && (
            <Tile pad="sm" className="md:p-5" as="nav" aria-label="Open">
              <ListGroup>
                {d.can.voting_control && <ListRow className="rounded-none!" to="/console/voting/control" label="Voting control" sub="Pause, resume, extend" />}
                {d.can.desk && <ListRow className="rounded-none!" to="/console/registry/desk" label="Desk mode" sub="Check CMU IDs" />}
                {d.turnout && <ListRow className="rounded-none!" to="/console/tally/turnout" label="Turnout monitor" />}
              </ListGroup>
            </Tile>
          )}
        </div>
      )}

      {d.activity.length > 0 && (
        <Tile aria-labelledby="activity-h" className="min-w-0 lg:col-start-1 lg:mt-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="activity-h" className="text-[18px] font-extrabold tracking-[-0.02em] text-ink">Recent activity</h2>
            {d.can.audit && <Link to="/console/records/audit" className="inline-flex min-h-11 items-center text-[14px] font-bold text-green">Full audit log</Link>}
          </div>
          <ol className="mt-1 divide-y divide-hairline">
            {d.activity.map((a) => (
              <li key={a.id} className="flex flex-col gap-0.5 py-2.5 md:flex-row md:gap-4">
                <time dateTime={a.at} className="tabular shrink-0 text-[13px] text-ink-3 md:w-32 md:pt-0.5">{fmtDateTime(a.at)}</time>
                <span className="max-w-[68ch] text-[14px] text-ink-2">{a.title}</span>
              </li>
            ))}
          </ol>
        </Tile>
      )}

      {/* The sidebar already lists these on desktop. */}
      {d.can.read_only && (
        <Tile pad="sm" className="md:p-5 lg:hidden" as="nav" aria-label="Open">
          <ListGroup>
            <ListRow className="rounded-none!" to="/console/tally/turnout" label="Turnout monitor" />
            <ListRow className="rounded-none!" to="/status" label="Election timeline" />
            <ListRow className="rounded-none!" to="/console/tally/certify/el-ssc-2027" label="Certification" />
          </ListGroup>
        </Tile>
      )}
    </div>
  );
}

function WorkList({ title, note, items, fill }: { title: string; note?: string; items: TodayItem[]; fill: (s: string) => string }) {
  return (
    <Tile pad="sm" className="md:p-5">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-[18px] font-extrabold tracking-[-0.02em] text-ink">{title}</h2>
        {note && <p className="text-[13px] text-ink-3">{note}</p>}
      </div>
      <ul className="mt-1 divide-y divide-hairline">
        {items.map((i) => (
          <li key={i.id}>
            <Link to={i.to} className="press flex min-h-16 items-center gap-3 rounded-xl px-1 py-3">
              <span className="min-w-0 flex-1">
                <span className="flex items-start gap-1.5 text-[16px] leading-[22px] font-bold text-ink">
                  {i.tone === 'problem' && <><TriangleAlert className="mt-0.5 size-[18px] shrink-0 text-danger-fg" aria-hidden /><span className="sr-only">Problem: </span></>}
                  {fill(i.title)}
                </span>
                <span className="block text-[14px] text-ink-3">{fill(i.sub)}</span>
              </span>
              <span className="shrink-0 text-[14px] font-bold text-green max-md:sr-only">{i.action}</span>
              <ChevronRight className="size-4 shrink-0 text-green" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Tile>
  );
}

/** Turnout only: how many have voted, never for whom. */
function Turnout({ d }: { d: TodayData }) {
  const t = d.turnout!;
  return (
    <Tile pad="sm" className="md:p-5" aria-labelledby="turnout-h">
      <div className="px-1">
        <h2 id="turnout-h" className="text-[18px] font-extrabold tracking-[-0.02em] text-ink">Turnout{d.scope_college ? `, ${d.scope_college}` : ''}</h2>
        <p className="tabular mt-1 text-ink-2"><span className="text-[28px] font-extrabold tracking-[-0.03em] text-ink">{fmtNumber(t.voted)}</span> of {fmtNumber(t.eligible)} voters ({pct(t.voted, t.eligible)})</p>
        <p className="text-[13px] text-ink-3">Who has voted, never for whom.</p>
      </div>
      {t.rows.length > 1 && (
        <table className="mt-3 w-full text-[14px]">
          <caption className="sr-only">Turnout by college, percent of eligible voters</caption>
          <thead className="sr-only"><tr><th scope="col">College</th><th scope="col">Bar</th><th scope="col">Turnout</th></tr></thead>
          <tbody>
            {t.rows.map((r) => (
              <tr key={r.id}>
                <th scope="row" className="py-1 pr-3 pl-1 text-left font-semibold whitespace-nowrap text-ink-2">{r.name}{r.paused && <span className="block text-[12px] text-wait-fg">Paused</span>}</th>
                <td className="w-full py-1" aria-hidden><span className="block h-2.5 rounded-full bg-field"><span className={cn('block h-full rounded-full', r.paused ? 'bg-[#E3B23C]' : 'bg-green')} style={{ width: `${r.eligible ? (r.voted / r.eligible) * 100 : 0}%` }} /></span></td>
                <td className="tabular py-1 pl-3 text-right font-semibold text-ink">{pct(r.voted, r.eligible)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Tile>
  );
}

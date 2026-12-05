// PUB-21 · Status and election timeline · /status · P2. API: getStatus, listColleges.
// The headline tells the truth about problems first (recovery mode, active pauses); newest events on top.
import { ChevronDown, CircleCheck, TriangleAlert } from 'lucide-react';
import { PageHeader, Tile } from '@/components/ui';
import { ScreenState, Timeline, type TimelineStep } from '@/components/patterns';
import { GroupTitle, activePauses, pauseDetail } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { getStatus, listColleges } from '@/mock/api';
import { fmtDateTime, fmtTime } from '@/lib/format';
import { PHASES, PHASE_LABEL } from '@/data/types';

export default function Status() {
  const q = useApi(() => getStatus(), []);
  const colleges = useApi(() => listColleges(), []);
  return (
    <div data-screen="PUB-21">
      <PageHeader eyebrow="General Elections 2027" title="Election status" />
      <ScreenState q={q}>
        {({ phase, timeline, window_events, recovery_mode, updated_at }) => {
          const pauses = phase === 'voting' ? activePauses(window_events) : [];
          const where = (scope: string) => scope === 'all' ? 'Voting' : scope === 'onsite' ? 'On-site voting' : `On-site voting at ${colleges.data?.find((c) => c.id === scope)?.name ?? 'one college'}`;
          const problems = recovery_mode
            ? [{ key: 'recovery', title: 'Voting is closed for now', text: 'ELECOM is checking the election records. Voting reopens only after two people confirm.' }]
            : pauses.map((p) => ({ key: p.id, title: `${where(p.scope)} is paused`, text: `Since ${fmtTime(p.at)}. ${pauseDetail(p)}` }));
          const newest = [...timeline].reverse();
          const steps: TimelineStep[] = newest.map((e, i) => ({ title: e.text, date: fmtDateTime(e.at), state: e.kind === 'pause' ? 'warn' : i === 0 ? 'current' : 'done' }));
          const at = PHASES.indexOf(phase);
          return (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start lg:gap-4">
              <Tile className="lg:col-span-5">
                <div aria-live="polite">
                  {problems.length === 0 ? (
                    <p className="flex items-start gap-3 text-[20px] leading-7 font-extrabold tracking-[-0.02em] text-ink"><CircleCheck className="mt-0.5 size-6 shrink-0 text-success" aria-hidden />eHalalan is working normally</p>
                  ) : (
                    <ul className="flex flex-col gap-3">
                      {problems.map((p) => (
                        <li key={p.key} className="flex items-start gap-3">
                          <TriangleAlert className="mt-0.5 size-6 shrink-0 text-warn-icon" aria-hidden />
                          <span><span className="block text-[20px] leading-7 font-extrabold tracking-[-0.02em] text-ink">{p.title}</span><span className="block text-[15px] text-ink-2">{p.text}</span></span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="mt-4 border-t border-hairline pt-3">
                  <p className="text-[15px] font-bold text-ink">Step {at + 1} of {PHASES.length}: {PHASE_LABEL[phase]}</p>
                  <details className="group">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-[15px] font-bold text-green [&::-webkit-details-marker]:hidden">See all steps<ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden /></summary>
                    <Timeline className="pt-2" steps={PHASES.map((p, i) => ({ title: PHASE_LABEL[p], state: i < at ? 'done' : i === at ? 'current' : 'todo' }))} />
                  </details>
                  <p className="tabular text-[13px] text-ink-3">Updated {fmtTime(updated_at)}</p>
                </div>
              </Tile>
              <Tile className="lg:col-span-7">
                <GroupTitle>What has happened</GroupTitle>
                <p className="mb-4 text-[13px] text-ink-3">Newest first. Reports, pauses and results.</p>
                {steps.length ? <Timeline steps={steps} /> : <p className="text-[14px] text-ink-3">Nothing has happened yet.</p>}
              </Tile>
            </div>
          );
        }}
      </ScreenState>
    </div>
  );
}

// ADM-05 · System health and backups · /console/admin/system · P3
// Purpose: is the system healthy, are backups fresh, does a restore work.
// Permission: Admin · approve. API: getSystemHealth, startRestoreDrill.
import { useState } from 'react';
import { CircleCheck, CircleX, Clock } from 'lucide-react';
import { PageHeader, Tile, TileHeader, Button, Callout } from '@/components/ui';
import { ScreenState, useToast } from '@/components/patterns';
import { AdminTabs } from '@/components/patterns/records/AreaTabs';
import { Disclosure } from '@/components/patterns/records/bits';
import { useApi } from '@/lib/useApi';
import { cn, fmtDateTime } from '@/lib/format';
import { getSystemHealth, startRestoreDrill } from '@/mock/api';
import type { Backup } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

const BackupRow = ({ b }: { b: Backup }) => (
  <li className="flex flex-wrap justify-between gap-x-3 py-2.5 text-[15px]">
    <span className="tabular text-ink">{fmtDateTime(b.at)} <span className="text-ink-3">· {b.kind}</span></span>
    <span className={b.verified ? 'text-ink-3' : 'font-bold text-danger-fg'}>{b.verified ? 'Checked, readable' : 'Not checked'}</span>
  </li>
);

export default function System(_: ScreenProps) {
  const q = useApi(() => getSystemHealth(), []);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const drill = async () => {
    setBusy(true);
    const r = await startRestoreDrill();
    setBusy(false);
    toast(r.ok ? { title: 'Restore drill passed', body: `Restored in ${r.data.seconds} s. Nothing was changed.`, tone: 'success' } : { title: 'Drill stopped', body: r.error.message, tone: 'error' });
    q.reload();
  };
  return (
    <div data-screen="ADM-05">
      <AdminTabs active="system" />
      <PageHeader eyebrow="Admin" title="System and backups" />
      <ScreenState q={q}>
        {(h) => {
          const bad = h.tiles.filter((t) => t.status !== 'ready');
          const ok = bad.length === 0 && !h.recovery_mode;
          return (
            <div className="grid max-w-3xl gap-3 md:gap-4">
              {h.recovery_mode && <Callout tone="error" title="Recovery mode">Voting is paused while the system is restored. Reopening needs two people. Nothing submitted is lost.</Callout>}
              <Tile aria-labelledby="health">
                <h2 id="health" className="flex items-center gap-2.5 text-[22px] leading-7 font-extrabold tracking-[-0.03em] text-ink">
                  {ok ? <CircleCheck className="size-6 shrink-0 text-green" aria-hidden /> : <CircleX className="size-6 shrink-0 text-danger-fg" aria-hidden />}
                  {ok ? 'Everything is running' : h.recovery_mode ? 'The system is in recovery' : `${bad.length} ${bad.length === 1 ? 'problem needs' : 'problems need'} attention`}
                </h2>
                <ul className="mt-3 divide-y divide-hairline border-t border-hairline">
                  {[...h.tiles].sort((a, b) => Number(a.status === 'ready') - Number(b.status === 'ready')).map((t) => (
                    <li key={t.key} className="flex items-start justify-between gap-3 py-3">
                      <div><p className="text-[16px] font-bold text-ink">{t.label}</p><p className="text-[14px] text-ink-3">{t.note}</p></div>
                      <p className={cn('flex shrink-0 items-center gap-1.5 text-[14px] font-bold', t.status === 'ready' ? 'text-ink-2' : t.status === 'waiting' ? 'text-wait-fg' : 'text-danger-fg')}>
                        {t.status === 'problem' ? <CircleX className="size-4" aria-hidden /> : t.status === 'waiting' ? <Clock className="size-4" aria-hidden /> : null}{t.word}
                      </p>
                    </li>
                  ))}
                </ul>
              </Tile>
              <Tile>
                <TileHeader title="Test a restore" sub="Restores the latest backup to a spare copy and times it. The live system is not touched." className="mb-3" />
                <p className="mb-3 text-[15px] text-ink-2">{h.last_drill ? <>Last test: <b className="tabular">{fmtDateTime(h.last_drill.finished_at)}</b>, restored in {h.last_drill.seconds} s.</> : 'No test has been run yet.'}</p>
                <Button className="w-full sm:w-auto" onClick={drill} loading={busy} loadingText="Restoring…">Start restore drill</Button>
              </Tile>
              <Tile>
                <TileHeader title="Latest backup" className="mb-1" />
                <ul><BackupRow b={h.backups[0]} /></ul>
                <Disclosure className="border-t border-hairline pt-1" summary={`Earlier backups (${h.backups.length - 1})`}>
                  <ul className="divide-y divide-hairline">{h.backups.slice(1).map((b) => <BackupRow key={b.id} b={b} />)}</ul>
                </Disclosure>
              </Tile>
            </div>
          );
        }}
      </ScreenState>
    </div>
  );
}

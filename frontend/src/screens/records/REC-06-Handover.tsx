// REC-06 · Handover wizard · /console/records/handover · P3
// Purpose: pass the system to the next ELECOM at the Archived moment (J7 step 1).
// Permission: Records · approve. API: getHandover, completeHandoverStep, exportHandover (🔒).
import { useState } from 'react';
import { Check, ChevronDown, Download, Lock } from 'lucide-react';
import { PageHeader, Tile, Button, Callout, StepperBar } from '@/components/ui';
import { ScreenState, ConfirmDialog, useToast } from '@/components/patterns';
import { RecordsTabs } from '@/components/patterns/records/AreaTabs';
import { useApi } from '@/lib/useApi';
import { cn, fmtDateTime } from '@/lib/format';
import { getHandover, completeHandoverStep, exportHandover, useSession } from '@/mock/api';
import { Link } from '@/lib/router';
import type { ScreenProps } from '@/screenRegistry';

export default function Handover(_: ScreenProps) {
  const q = useApi(() => getHandover(), []);
  const s = useSession();
  const toast = useToast();
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const can = (m: 'admin' | 'records', l: 'view' | 'approve') => !!s.perms.grants[m]?.includes(l);
  const isAdmin = !!s.user?.role_ids?.includes('role-system-admin');
  const where: Record<string, { to: string; label: string; ok: boolean; who: string } | undefined> = {
    roles: { to: '/console/admin/roles', label: 'Open Roles', ok: can('admin', 'approve'), who: 'Roles are changed by the System Admin.' },
    access: { to: '/console/admin/users', label: 'Open Users', ok: can('admin', 'view'), who: 'Accounts are managed by the System Admin.' },
    restore: { to: '/console/admin/system', label: 'Open System and backups', ok: isAdmin && can('admin', 'approve'), who: 'The System Admin runs the restore test.' },
    retention: { to: '/console/records/archive', label: 'Open Archive', ok: can('records', 'approve'), who: '' },
  };

  const mark = async (key: string): Promise<true | string> => {
    setBusy(true);
    const r = await completeHandoverStep({ key });
    setBusy(false);
    if (!r.ok) { toast({ title: "Couldn't save", body: r.error.message, tone: 'error' }); return r.error.message; }
    toast({ title: 'Step done', tone: 'success' });
    setPicked(null); q.reload(); return true;
  };
  const doExport = async () => {
    const r = await exportHandover();
    if (!r.ok) return r.error.message;
    const url = URL.createObjectURL(new Blob([r.data.json], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = r.data.filename; a.click(); URL.revokeObjectURL(url);
    return mark('export');
  };

  return (
    <div data-screen="REC-06">
      <RecordsTabs active="handover" />
      <PageHeader eyebrow="Records" title="Handover" sub="Five checks before the next commission takes over." />
      <ScreenState q={q}>{(h) => {
        const doneCount = h.steps.filter((x) => x.done).length;
        const firstTodo = h.steps.find((x) => !x.done)?.key ?? '';
        const openKey = picked ?? firstTodo;
        return (
          <div className="grid max-w-3xl gap-3 md:gap-4">
            {h.phase !== 'archived' && <Callout tone="info">Handover happens after the election is archived. You can read through it now.</Callout>}
            {doneCount === h.steps.length && <Callout tone="success" title="Handover complete">The next commission can take over. Roles end on May 31, 2027.</Callout>}
            <Tile>
              <StepperBar step={doneCount} total={h.steps.length} label="Handover progress" />
              <ol className="mt-4 divide-y divide-hairline border-t border-hairline">
                {h.steps.map((st, i) => {
                  const open = openKey === st.key;
                  const link = where[st.key];
                  return (
                    <li key={st.key} data-step={st.key}>
                      <h2>
                        <button type="button" aria-expanded={open} onClick={() => setPicked(open ? '' : st.key)} className="press flex min-h-14 w-full items-center gap-3 py-3 text-left">
                          <span aria-hidden className={cn('tabular flex w-6 shrink-0 justify-center text-[15px] font-bold', st.done ? 'text-green' : 'text-ink-3')}>{st.done ? <Check className="size-5" /> : `${i + 1}.`}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[16px] font-bold text-ink">{st.title}</span>
                            <span className="block text-[13px] text-ink-3">{st.done ? `Done${st.done_at ? ` ${fmtDateTime(st.done_at)}` : ''}${st.done_by ? ` by ${st.done_by}` : ''}` : st.key === firstTodo ? 'Do this next' : 'Not done yet'}</span>
                          </span>
                          <ChevronDown aria-hidden className={cn('size-5 shrink-0 text-green transition-transform', !open && '-rotate-90')} />
                        </button>
                      </h2>
                      {open && (
                        <div className="pb-4 sm:pl-9">
                          <p className="text-[15px] text-ink-2">{st.body}</p>
                          <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] text-ink-2">{st.detail.map((d) => <li key={d}>{d}</li>)}</ul>
                          {st.key === 'retention' && h.open_cases > 0 && <p className="mt-2 text-[14px] font-semibold text-wait-fg">{h.open_cases} {h.open_cases === 1 ? 'case is' : 'cases are'} still open. Their records are kept until they close.</p>}
                          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
                            {!st.done && (st.key === 'export'
                              ? <Button className="w-full sm:w-auto" icon={<Lock className="size-[18px]" />} loading={busy} loadingText="Saving…" onClick={() => setExporting(true)}>Export and mark done</Button>
                              : <Button className="w-full sm:w-auto" variant={st.key === firstTodo ? 'primary' : 'tonal'} loading={busy} loadingText="Saving…" onClick={() => mark(st.key)}>Mark as done</Button>)}
                            {st.done && st.key === 'export' && <Button variant="tonal" icon={<Download className="size-[18px]" />} onClick={() => setExporting(true)}>Download again</Button>}
                            {link && (link.ok
                              ? <Link to={link.to} className="inline-flex min-h-11 items-center text-[15px] font-bold text-green underline underline-offset-4">{link.label}</Link>
                              : <p className="text-[14px] text-ink-3">{link.who}</p>)}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </Tile>
          </div>
        );
      }}</ScreenState>
      <ConfirmDialog open={exporting} onClose={() => setExporting(false)} sensitive title="Export the handover package?"
        body="One file with the certified results, case records and audit log is downloaded. The export is logged. Keep the file somewhere safe." confirmLabel="Export" onConfirm={doExport} />
    </div>
  );
}

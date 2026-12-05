// Candidacy area helpers: wizard frame, gate (closed / redirect), autosave status, upload button.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Check, CircleAlert, Upload } from 'lucide-react';
import { Button, Callout, PageHeader, StepperBar, Tile } from '@/components/ui';
import { EmptyState, ScreenState } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { Link, navigate } from '@/lib/router';
import { cn, fmtDay, fmtDateTime } from '@/lib/format';
import { getMyApplication, saveDraft } from '@/mock/api';
import type { Result } from '@/mock/api';

export type MyApp = Extract<Awaited<ReturnType<typeof getMyApplication>>, { ok: true }>['data'];

export const STEP_ROUTES = ['position', 'profile', 'documents', 'contact', 'review'];
export const STEP_NAMES = ['Position and party', 'Your profile', 'Documents', 'Contact details', 'Review and submit'];
export const stepPath = (n: number) => `/me/candidacy/file/${STEP_ROUTES[n - 1]}`;

/** Filing-closed tile shown instead of the wizard or start page. */
export function FilingClosed({ data }: { data: MyApp }) {
  const before = data.phase === 'setup';
  return (
    <Tile pad="lg">
      <EmptyState
        title={before ? `Filing opens ${data.filing_opens ? fmtDay(data.filing_opens) : 'soon'}` : 'Filing is closed'}
        body={before
          ? `You can file between ${fmtDay(data.filing_opens ?? '')} and ${fmtDateTime(data.filing_closes ?? '')}. Get your documents ready.`
          : `Filing ran ${fmtDay(data.filing_opens ?? '')} to ${fmtDateTime(data.filing_closes ?? '')}. You can still follow an existing application in your tracker.`}
        action={<Button to="/me/candidacy" variant="tonal">Open my tracker</Button>}
      />
    </Tile>
  );
}

/** Loads my application; redirects to the tracker when one is already active; shows the closed state when filing is not open. */
export function FilingGate({ children, holdRedirect }: { children: (d: MyApp) => ReactNode; holdRedirect?: boolean }) {
  const q = useApi(() => getMyApplication(), []);
  const d = q.data;
  const redirect = !!d && d.active && !holdRedirect;
  useEffect(() => { if (redirect) navigate('/me/candidacy', { replace: true }); }, [redirect]);
  return (
    <ScreenState q={q}>
      {(data) => (redirect ? null : !data.filing_open && !holdRedirect ? <FilingClosed data={data} /> : <>{children(data)}</>)}
    </ScreenState>
  );
}

/** Autosave status: "Saved just now" / "Saving…" / "Couldn't save. We'll try again." */
export function useAutosave(patch: Parameters<typeof saveDraft>[0], dirtyKey: string, enabled = true) {
  const [state, setState] = useState<'saved' | 'saving' | 'failed'>('saved');
  const lastKey = useRef(dirtyKey);
  const latest = useRef(patch);
  latest.current = patch;
  const run = async () => {
    setState('saving');
    const r: Result<unknown> = await saveDraft(latest.current);
    setState(r.ok ? 'saved' : 'failed');
    return r.ok;
  };
  useEffect(() => {
    if (dirtyKey === lastKey.current || !enabled) return;
    const t = setTimeout(() => { lastKey.current = dirtyKey; run(); }, 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirtyKey]);
  useEffect(() => {
    if (state !== 'failed') return;
    const t = setTimeout(run, 5000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  /** save now if something changed since the last save, e.g. before leaving */
  const flush = async () => {
    if (!enabled || (dirtyKey === lastKey.current && state !== 'failed')) return true;
    lastKey.current = dirtyKey;
    return run();
  };
  return { state, retry: run, flush };
}

export function SavedNote({ state, retry }: { state: 'saved' | 'saving' | 'failed'; retry: () => void }) {
  return (
    <p className="flex items-center justify-center gap-1.5 text-center text-[0.875rem] font-semibold text-ink-3" aria-live="polite">
      {state === 'saved' && <><Check className="size-4 text-green" aria-hidden />Saved just now</>}
      {state === 'saving' && <>Saving…</>}
      {state === 'failed' && <><CircleAlert className="size-4 text-danger" aria-hidden />Couldn't save. We'll try again.<button type="button" onClick={retry} className="press min-h-11 px-2 font-bold text-green underline">Retry</button></>}
    </p>
  );
}

/** The five steps by name. Finished steps can be opened again. */
function StepNav({ step }: { step: number }) {
  return (
    <nav aria-label="Filing steps" className="hidden lg:block">
      <ol className="flex flex-col">
        {STEP_NAMES.map((name, i) => {
          const n = i + 1;
          const cls = cn('flex min-h-11 items-center gap-3 rounded-lg text-[0.9375rem]', n === step ? 'font-extrabold text-ink' : n < step ? 'font-semibold text-ink-2' : 'font-medium text-ink-3');
          const inner = (<>
            <span className={cn('tabular flex w-5 shrink-0 justify-center font-extrabold', n <= step && 'text-green')}>{n < step ? <Check className="size-5" aria-hidden /> : n}</span>
            <span>{name}{n < step && <span className="sr-only"> (done)</span>}</span>
          </>);
          return <li key={name} aria-current={n === step ? 'step' : undefined}>{n < step ? <Link to={stepPath(n)} className={cn(cls, 'press hover:underline')}>{inner}</Link> : <span className={cls}>{inner}</span>}</li>;
        })}
      </ol>
    </nav>
  );
}

/** Frame for wizard steps: where you are, title, content, saved note, Back / Save and continue. */
export function WizardFrame({ id, step, title, eyebrow, save, back, next, children }: {
  id: string; step: number; title: string; eyebrow: string;
  save?: { state: 'saved' | 'saving' | 'failed'; retry: () => void; flush?: () => Promise<boolean> };
  back?: string;
  next: { label: string; onClick: () => void; loading?: boolean; disabled?: boolean };
  children: ReactNode;
}) {
  const exit = async () => { if (save?.flush && !(await save.flush())) return; navigate('/me/candidacy'); };
  return (
    <div data-screen={id} className="mx-auto max-w-[720px] lg:grid lg:max-w-[980px] lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start lg:gap-8">
      <div className="lg:sticky lg:top-24 lg:pt-14"><StepNav step={step} /></div>
      <div className="min-w-0">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <p className="tabular min-w-0 text-[0.875rem] font-semibold text-ink-2">Step {step} of 5<span className="lg:hidden">{step < 5 ? ` · Next: ${STEP_NAMES[step]}` : ' · Last step'}</span></p>
          <Button variant="text" onClick={exit}>Save and exit</Button>
        </div>
        <div className="mb-3 lg:hidden"><StepperBar step={step} total={5} label={`Step ${step} of 5`} /></div>
        <PageHeader eyebrow={eyebrow} title={title} />
        <div className="grid grid-cols-1 gap-3">{children}</div>
        <div className="mt-6 grid gap-2">
          {save && <SavedNote state={save.state} retry={save.retry} />}
          {/* wraps on very small screens or with larger text; the main button then sits on top */}
          <div className="flex flex-wrap-reverse gap-2">
            {back && <Button variant="secondary" size="lg" icon={<ArrowLeft className="size-5" />} onClick={() => navigate(back)}>Back</Button>}
            <Button size="lg" className="grow basis-44" arrow loading={next.loading} loadingText="Saving…" disabled={next.disabled} onClick={next.onClick}>{next.label}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Real file input styled as a button. Reports name and size in MB. */
export function UploadButton({ label = 'Upload', onPick, disabled, accept = '.pdf,.jpg,.jpeg,.png', variant = 'primary', ariaLabel }: {
  label?: string; onPick: (f: { name: string; size_mb: number }) => void; disabled?: boolean; accept?: string; variant?: 'primary' | 'tonal' | 'secondary'; ariaLabel?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={ref} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) onPick({ name: f.name, size_mb: f.size / 1048576 });
        e.target.value = '';
      }} />
      <Button size="sm" variant={variant} disabled={disabled} icon={<Upload className="size-4" />} aria-label={ariaLabel} onClick={() => ref.current?.click()}>{label}</Button>
    </>
  );
}

export function ClosedWarning({ children }: { children: ReactNode }) {
  return <Callout tone="warning">{children}</Callout>;
}

export const wordCount = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

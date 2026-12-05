// Every screen's states: loading, empty, error, no permission, server down.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { CircleAlert, Lock, Inbox, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SkeletonTile } from '@/components/ui/Feedback';
import { cn } from '@/lib/format';
import type { ApiState } from '@/lib/useApi';
import type { ApiErrorBody } from '@/mock/core';

export function EmptyState({ icon, title, body, action, className }: { icon?: ReactNode; title: ReactNode; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-10 text-center', className)}>
      <span className="mb-3 text-green [&>svg]:size-12 [&>svg]:stroke-[1.6]" aria-hidden>{icon ?? <Inbox />}</span>
      <div className="text-[18px] font-extrabold tracking-[-0.02em] text-ink">{title}</div>
      {body && <p className="mt-1 max-w-sm text-[15px] text-ink-3">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/**
 * A state message is the page's h1 only when the screen shows no other title (and only the first such message),
 * so every page has exactly one h1.
 */
function StateTitle({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [isH1, setIsH1] = useState(false);
  useLayoutEffect(() => {
    const titled = [...document.querySelectorAll('h1')].some((h) => !h.hasAttribute('data-state-title'));
    const first = document.querySelector('[data-state-title]') === ref.current;
    setIsH1(!titled && first);
  });
  const Tag = isH1 ? 'h1' : 'p';
  return <Tag ref={ref as Ref<HTMLHeadingElement>} data-state-title tabIndex={isH1 ? -1 : undefined} className={cn(className, 'outline-none')}>{children}</Tag>;
}

export function ErrorState({ error, onRetry, className }: { error: ApiErrorBody; onRetry?: () => void; className?: string }) {
  if (error.status === 503) return <ServerDown onRetry={onRetry} className={className} />;
  if (error.status === 403 || error.status === 401) return <NoAccess message={error.message} signedOut={error.status === 401} className={className} />;
  return (
    <div role="alert" className={cn('flex items-start gap-3 rounded-[20px] bg-danger-bg p-5 text-danger-fg', className)}>
      <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="flex-1">
        <StateTitle className="font-bold">{error.status === 404 ? 'Not found' : "We couldn't load this"}</StateTitle>
        <p className="mt-0.5 text-[14px]">{error.message}</p>
        {onRetry && error.status !== 404 && <Button size="sm" variant="secondary" className="mt-3" onClick={onRetry}>Try again</Button>}
      </div>
    </div>
  );
}

export function NoAccess({ message, signedOut, className, homeTo }: { message?: string; signedOut?: boolean; className?: string; homeTo?: string }) {
  return (
    <div data-state="no-access" className={cn('mx-auto flex max-w-md flex-col items-center rounded-tile bg-tile px-6 py-10 text-center', className)}>
      <Lock className="mb-3 size-12 stroke-[1.6] text-green" aria-hidden />
      <h1 tabIndex={-1} className="text-[22px] font-extrabold tracking-[-0.03em] text-ink outline-none">{signedOut ? 'Please sign in first' : "You don't have access to this page"}</h1>
      <p className="mt-2 text-[15px] text-ink-3">{signedOut ? 'Sign in to see this page.' : message ?? 'If you need it for your work, ask your ELECOM head to update your role.'}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {signedOut ? <Button to="/signin">Sign in</Button> : <Button to={homeTo ?? '/'} variant="tonal">Go back home</Button>}
      </div>
    </div>
  );
}

export function ServerDown({ onRetry, className }: { onRetry?: () => void; className?: string }) {
  useEffect(() => { if (!onRetry) return; const id = setInterval(onRetry, 10_000); return () => clearInterval(id); }, [onRetry]);
  return (
    <div role="alert" className={cn('mx-auto flex max-w-md flex-col items-center rounded-tile bg-tile px-6 py-10 text-center', className)}>
      <WifiOff className="mb-3 size-12 stroke-[1.6] text-green" aria-hidden />
      <StateTitle className="text-[20px] font-extrabold tracking-[-0.03em] text-ink">eHalalan is busy right now</StateTitle>
      <p className="mt-2 text-[15px] text-ink-3">We're trying again every 10 seconds. Nothing you've submitted is lost.</p>
      {onRetry && <Button className="mt-5" variant="tonal" onClick={onRetry}>Try now</Button>}
    </div>
  );
}

/**
 * Render an ApiState: skeleton while loading, error/no-access/server-down on error, children(data) when ready.
 * `empty` decides whether the data counts as empty, and `emptyView` is shown then.
 */
export function ScreenState<T>({ q, children, loading, empty, emptyView, className }: {
  q: ApiState<T>; children: (data: T) => ReactNode; loading?: ReactNode; empty?: (data: T) => boolean; emptyView?: ReactNode; className?: string;
}) {
  if (q.status === 'error' && !q.data) return <ErrorState error={q.error} onRetry={q.reload} className={className} />;
  if (q.status === 'loading' && q.data === undefined) return <>{loading ?? <div className={cn('grid gap-3', className)}><SkeletonTile /><SkeletonTile lines={4} /></div>}</>;
  const data = q.data as T;
  if (empty && empty(data)) return <>{emptyView ?? <EmptyState title="Nothing here yet" />}</>;
  return <>{children(data)}</>;
}

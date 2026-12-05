// Shared bits for the public site screens.
import type { ReactNode } from 'react';
import { ChevronLeft, SearchX } from 'lucide-react';
import { Button, PageHeader, SkeletonTile, Tile } from '@/components/ui';
import { EmptyState, ErrorState } from '@/components/patterns';
import { Link } from '@/lib/router';
import { cn } from '@/lib/format';
import type { ApiState } from '@/lib/useApi';
import type { VotingWindowEvent } from '@/data/types';

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

/** Time left in words with units, so nobody reads a countdown as a time of day. */
export function inWords(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (d >= 2) return `${d} days`;
  if (s >= 3600) return `${d * 24 + h} hr ${m} min`;
  return `${m} min ${String(sec).padStart(2, '0')} sec`;
}

/** Pauses that have started and not been resumed (same scope). */
export function activePauses(events: VotingWindowEvent[]): VotingWindowEvent[] {
  return events.filter((p) => p.type === 'paused' && !events.some((e) => e.type === 'resumed' && e.scope === p.scope && Date.parse(e.at) > Date.parse(p.at)));
}

/** The recorded reason, plus what still works, said once. */
export function pauseDetail(e: VotingWindowEvent): string {
  const reason = e.reason ? `${e.reason.replace(/\.$/, '')}.` : '';
  if (/online/i.test(reason)) return reason;
  return `${reason} ${e.scope === 'all' ? 'Online and on-site voting will resume.' : 'Online voting is not affected.'}`.trim();
}

/**
 * ScreenState for pages whose h1 comes from the data (a post, a candidate…): while loading or failing,
 * the page still has a title.
 */
export function PageState<T>({ q, title, eyebrow, children }: { q: ApiState<T>; title: string; eyebrow?: ReactNode; children: (data: T) => ReactNode }) {
  if (q.data !== undefined) return <>{children(q.data)}</>;
  if (q.status === 'error' && (q.error.status === 401 || q.error.status === 403)) return <ErrorState error={q.error} />;
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} />
      {q.status === 'error' ? <ErrorState error={q.error} onRetry={q.reload} /> : <div className="grid gap-3" aria-busy="true"><SkeletonTile /><SkeletonTile lines={4} /></div>}
    </>
  );
}

/** The way back up, above the page title. */
export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="-ml-1 mb-1 inline-flex min-h-11 items-center gap-1 rounded-xl text-[15px] font-bold text-green">
      <ChevronLeft className="size-[18px]" aria-hidden />{children}
    </Link>
  );
}

/** Heading for a group inside a tile or on the canvas. */
export function GroupTitle({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return <h2 id={id} className={cn('text-[18px] leading-6 font-extrabold tracking-[-0.02em] text-ink', className)}>{children}</h2>;
}

/** One labelled fact. Put several inside a <dl>. */
export function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="py-3 first:pt-0 last:pb-0">
      <dt className="text-[13px] font-semibold text-ink-3">{label}</dt>
      <dd className="mt-0.5 text-[15px] text-ink">{children}</dd>
    </div>
  );
}

/** Calm "can't find it" view (PUB-24 and any unpublished or missing item). */
export function NotFoundView({ title = "We can't find that page" }: { title?: string }) {
  return (
    <Tile className="mx-auto max-w-lg">
      <EmptyState icon={<SearchX />} title={<h1 tabIndex={-1} className="outline-none">{title}</h1>}
        body="It may have moved, or it may not be public yet. Try the home page or ask for help."
        action={<div className="flex flex-wrap justify-center gap-2"><Button to="/">Go to Home</Button><Button to="/help" variant="tonal">Get help</Button></div>} />
    </Tile>
  );
}

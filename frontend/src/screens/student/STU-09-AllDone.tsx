// STU-09 · All done · /vote/done · P1
// Purpose: show the references, thank the voter, then sign out after 10 s (only when every ballot is recorded).
// Permission: signed-in student. API: getMyStatus, signOut.
import { useEffect, useRef, useState } from 'react';
import { Check, CircleDashed } from 'lucide-react';
import { Button, SkeletonTile } from '@/components/ui';
import { ErrorState } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { getMyStatus, signOut } from '@/mock/api';
import { Link, navigate } from '@/lib/router';
import { fmtTime } from '@/lib/format';
import type { ScreenProps } from '@/screenRegistry';

export default function AllDone(_: ScreenProps) {
  const q = useApi(() => getMyStatus(), []);
  // Keep the last answer on screen while the sign-out happens.
  const kept = useRef(q.data);
  if (q.data) kept.current = q.data;
  const d = kept.current;
  const voted = d ? d.ballots.filter((b) => d.participations.some((p) => p.election_id === b.id)).length : 0;
  const total = d?.ballots.length ?? 0;
  const all = total > 0 && voted === total;

  const [left, setLeft] = useState(10);
  const done = useRef(false);
  const out = () => { if (done.current) return; done.current = true; navigate('/'); void signOut(); };
  useEffect(() => {
    if (!all) return;
    const id = setInterval(() => setLeft((n) => n - 1), 1000);
    return () => clearInterval(id);
  }, [all]);
  useEffect(() => { if (all && left <= 0) out(); }, [left, all]);

  if (!d) return <div data-screen="STU-09" className="mx-auto max-w-[560px]">{q.status === 'error' ? <ErrorState error={q.error} onRetry={q.reload} /> : <SkeletonTile lines={5} />}</div>;

  const title = all ? 'All done' : voted > 0 ? `${voted} of ${total} ballots recorded` : "You haven't voted yet";
  return (
    <div data-screen="STU-09" className="mx-auto flex max-w-[560px] flex-col gap-4 rounded-tile bg-tile p-6 md:p-8">
      {all ? <Check className="size-10 text-green" strokeWidth={2.6} aria-hidden /> : <CircleDashed className="size-10 text-wait-fg" aria-hidden />}
      <div>
        <h1 tabIndex={-1} className="text-[1.875rem] leading-[2.125rem] font-extrabold tracking-[-0.035em] text-ink outline-none">{title}</h1>
        <p className="mt-1.5 text-ink-2">{all ? 'Thank you for voting. We also email you each reference. Your choices are secret.' : 'A ballot without a reference below has not been recorded.'}</p>
      </div>
      <ul className="divide-y divide-ink-4/25 border-y border-ink-4/25">
        {d.ballots.map((b) => {
          const p = d.participations.find((x) => x.election_id === b.id);
          return (
            <li key={b.id} className="flex items-center justify-between gap-3 py-3">
              <div><p className="font-bold text-ink">{b.short_name} ballot</p><p className="text-[0.8125rem] text-ink-3">{p ? `Recorded ${fmtTime(p.recorded_at)}` : 'Not voted'}</p></div>
              {p && <p className="tabular text-[1.1875rem] font-extrabold whitespace-nowrap text-ink"><span className="sr-only">Reference </span>{p.reference}</p>}
            </li>
          );
        })}
      </ul>
      {all ? (<>
        <Button variant="primary" size="lg" full onClick={out}>Sign out now</Button>
        <p className="text-center text-[0.875rem] text-ink-3">
          <span aria-hidden>You will be signed out in <span className="tabular font-bold">{Math.max(0, left)}</span> seconds.</span>
          <span className="sr-only">You will be signed out 10 seconds after this page opens.</span>
        </p>
      </>) : (<>
        <Button to="/vote" variant="primary" size="lg" full arrow>Go to my ballots</Button>
        <Link to="/" onClick={() => { void signOut(); }} className="inline-flex min-h-11 items-center justify-center text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline">Sign out</Link>
      </>)}
    </div>
  );
}

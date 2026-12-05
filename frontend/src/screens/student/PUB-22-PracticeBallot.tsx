// PUB-22 · Practice ballot · /practice · P1
// Purpose: let anyone try the ballot with sample candidates. Nothing is counted or stored.
// Permission: anyone. API: practiceBallot (reads and writes nothing).
import { useEffect, useRef, useState } from 'react';
import { Button, SkeletonTile } from '@/components/ui';
import { ErrorState } from '@/components/patterns';
import { ConfirmSubmitDialog, isBlank, PositionStep, ReviewList, SubmissionView, type Selections } from '@/components/patterns/ballot';
import { BallotActions } from '@/components/patterns/student/ballotFlow';
import { useApi } from '@/lib/useApi';
import { Link, navigate } from '@/lib/router';
import { practiceBallot, useSession } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

const textLink = 'inline-flex min-h-11 items-center justify-center text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline';

export default function PracticeBallot(_: ScreenProps) {
  const q = useApi(() => practiceBallot(), [], { live: false });
  const { user } = useSession();
  // position index, or n = review, n + 1 = "checking", n + 2 = done
  const [step, setStep] = useState(0);
  const [sel, setSel] = useState<Selections>({});           // component state only
  const [open, setOpen] = useState(false);
  const [fromReview, setFromReview] = useState(false);
  const n = q.data?.positions.length ?? 0;
  const moved = useRef(false);

  useEffect(() => {
    if (!moved.current) { moved.current = step > 0; if (!moved.current) return; }
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>('main h1')?.focus();
  }, [step]);
  // Show the same "checking" moment a real ballot has, so it is no surprise on voting day.
  useEffect(() => {
    if (!n || step !== n + 1) return;
    const id = setTimeout(() => setStep(n + 2), 1600);
    return () => clearTimeout(id);
  }, [step, n]);

  if (q.status === 'error') return <div data-screen="PUB-22"><ErrorState error={q.error} onRetry={q.reload} /></div>;
  if (!q.data) return <div data-screen="PUB-22" className="mx-auto max-w-[640px]"><SkeletonTile lines={5} /></div>;
  const { election, positions } = q.data;
  const e = { id: election.id, name: 'Practice ballot', short_name: 'practice' };
  const actions = <BallotActions exitLabel="Exit practice" onExit={() => navigate(user ? '/me' : '/')} />;
  const blanks = positions.filter((p) => isBlank(sel[p.position.id])).length;
  const toReview = () => { setFromReview(false); setStep(n); };
  return (
    <div data-screen="PUB-22">
      {step < n && (
        <PositionStep key={step} mode="practice" election={e} entry={positions[step]} index={step} total={n} value={sel[positions[step].position.id]}
          context="Sample candidates" headerAction={actions}
          nextLabel={fromReview ? 'Back to review' : undefined} hideBack={fromReview || step === 0}
          onChange={(v) => setSel((s) => ({ ...s, [positions[step].position.id]: v }))} onBack={() => setStep(step - 1)} onNext={() => (fromReview ? toReview() : setStep(step + 1))} />
      )}
      {step === n && (<>
        <ReviewList mode="practice" election={e} entries={positions} selections={sel} headerAction={actions}
          onChange={(i) => { setFromReview(true); setStep(i); }} onBack={() => setStep(n - 1)} onSubmit={() => setOpen(true)} submitLabel="Submit practice ballot" />
        <ConfirmSubmitDialog open={open} onClose={() => setOpen(false)} election={e} mode="practice"
          summary={`${positions.length - blanks} positions with a choice, ${blanks} left blank.`}
          onConfirm={() => { setOpen(false); setStep(n + 1); return true; }} />
      </>)}
      {step === n + 1 && <SubmissionView mode="practice" state="checking" electionName="practice" />}
      {step > n + 1 && (
        <SubmissionView mode="practice" state="recorded" electionName="practice" practiceNote
          action={
            <div className="flex flex-col gap-2">
              <Button to={user ? '/vote' : '/signin'} variant="primary" size="lg" full arrow>{user ? 'Go to voting' : 'Sign in to vote'}</Button>
              <Button variant="tonal" size="lg" full onClick={() => { setSel({}); setStep(0); }}>Practice again</Button>
              <Link to="/guide" className={textLink}>Read the voter guide</Link>
            </div>
          } />
      )}
    </div>
  );
}

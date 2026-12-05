// POL-04 · Kiosk ballot · /kiosk/ballot · P1
// Purpose: the walk-in voter fills every ballot they're eligible for, then the kiosk forgets them.
// Permission: only with an active kiosk session (from POL-03). Steps live in memory, never in the URL, so Back can't reopen a ballot.
// Never optimistic: "Checking your vote…" until the status poll confirms. Idle: warning at 2:00, cleared at 3:00.
// API: getKioskState, kioskOpenBallot, getBallotContent, kioskSubmitBallot, getKioskSubmissionStatus, kioskClear, kioskFinish.
import { useEffect, useRef, useState } from 'react';
import { Accessibility, CircleCheck } from 'lucide-react';
import { Button, Spinner } from '@/components/ui';
import { ConfirmDialog, Dialog, ErrorState, useToast } from '@/components/patterns';
import { ballotMemory, ClosingBanner, ConfirmSubmitDialog, isBlank, PositionStep, ReviewList, SubmissionView, useBallotSelections, useSubmissionPolling } from '@/components/patterns/ballot';
import { forgetKioskVoter, KioskCard, kioskEdges, KioskFrame, kioskMemoryKey, KioskMessage, KioskSteps, kioskTitle } from '@/components/patterns/voting/kiosk';
import { useStable } from '@/components/patterns/voting/ReasonedAction';
import { useApi } from '@/lib/useApi';
import { navigate } from '@/lib/router';
import {
  getBallotContent, getKioskState, getKioskSubmissionStatus, kioskClear, kioskFinish, kioskOpenBallot, kioskSubmitBallot,
  type BallotContent, type KioskBallot as Ballot, type KioskState,
} from '@/mock/api';

type Step =
  | { kind: 'overview' }
  | { kind: 'position'; eid: string; index: number; fromReview?: boolean }
  | { kind: 'review'; eid: string }
  | { kind: 'sent'; eid: string; submissionId: string };

export default function KioskBallotScreen() {
  const q = useApi(() => getKioskState(), []);
  const d = q.data;
  const hasSession = !!d?.session;
  useEffect(() => { if (d && !d.session) navigate('/kiosk', { replace: true }); }, [d]);
  // Browser Back stays on this screen while a voter is here.
  useEffect(() => {
    if (!hasSession) return;
    window.history.pushState({ kiosk: true }, '');
    const hold = () => { if (window.location.hash.startsWith('#/kiosk/ballot')) window.history.pushState({ kiosk: true }, ''); };
    window.addEventListener('popstate', hold);
    return () => window.removeEventListener('popstate', hold);
  }, [hasSession]);

  return (
    <div data-screen="POL-04">
      <KioskFrame k={d}>
        {q.status === 'error' && !d ? <ErrorState error={q.error} onRetry={q.reload} />
          : !d?.session ? <KioskCard className="items-center"><Spinner className="size-9 text-green" label="Loading" /><h1 tabIndex={-1} className={kioskTitle}>One moment…</h1></KioskCard>
          : <Booth d={d} session={d.session} />}
      </KioskFrame>
    </div>
  );
}

function Booth({ d, session }: { d: KioskState; session: NonNullable<KioskState['session']> }) {
  const toast = useToast();
  const [step, setStep] = useState<Step>({ kind: 'overview' });
  const [contents, setContents] = useState<Record<string, BallotContent>>({});
  const [opening, setOpening] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [leave, setLeave] = useState(false);
  const ids = session.ballots.map((b) => b.election_id);
  const closeConfirm = useStable(() => setConfirm(false));
  const closeLeave = useStable(() => setLeave(false));

  const stepKey = step.kind === 'position' ? `${step.eid}-${step.index}` : step.kind === 'overview' ? 'overview' : `${step.kind}-${step.eid}`;
  useEffect(() => { window.scrollTo(0, 0); document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true }); }, [stepKey]);

  const forget = async (how: 'clear' | 'finish') => {
    forgetKioskVoter(ids);
    await (how === 'clear' ? kioskClear() : kioskFinish());
    navigate('/kiosk', { replace: true });
  };
  const open = async (eid: string) => {
    setOpening(eid);
    const o = await kioskOpenBallot({ election_id: eid });
    const c = o.ok ? await getBallotContent(eid, session.college_id) : o;
    setOpening(null);
    if (!c.ok) { toast({ title: "The ballot didn't open", body: c.error.message, tone: 'error' }); return; }
    setContents((m) => ({ ...m, [eid]: c.data as BallotContent }));
    setStep({ kind: 'position', eid, index: 0 });
  };

  const idle = <IdleGuard warnMs={d.timers.warn_ms} clearMs={d.timers.clear_ms} onClear={() => forget('clear')} />;

  if (step.kind === 'sent') {
    const ballot = session.ballots.find((b) => b.election_id === step.eid)!;
    const next = session.ballots.find((b) => b.election_id !== step.eid && !b.recorded);
    return <Sent key={step.submissionId} d={d} ballot={ballot} next={next} submissionId={step.submissionId} idle={idle} opening={!!opening}
      onNext={() => next && open(next.election_id)} onFinish={() => forget('finish')} />;
  }

  if (d.voting === 'paused') {
    return (<>{idle}<KioskMessage title="On-site voting is paused">Please wait for the officer. Nothing has been submitted yet; your choices stay on this screen for a short while.</KioskMessage></>);
  }

  if (step.kind === 'overview' || !contents[step.eid]) {
    const todo = session.ballots.filter((b) => !b.recorded);
    return (
      <>
        {idle}
        <KioskCard>
          <KioskSteps current={2} />
          <div className="text-center">
            <h1 tabIndex={-1} className={kioskTitle}>{todo.length ? `You have ${todo.length} ${todo.length === 1 ? 'ballot' : 'ballots'}` : 'Your ballots are recorded'}</h1>
            <p className="mt-2 text-[19px] leading-7 text-ink-2">{todo.length ? 'Pick names or leave a position blank. You check everything before it is sent.' : 'There is nothing left to fill.'}</p>
          </div>
          {session.assisted && <p className="flex items-center justify-center gap-2 text-center text-[17px] font-semibold text-ink-2"><Accessibility className="size-6 shrink-0 text-green" aria-hidden />Assisted voting: your helper keeps your choices secret.</p>}
          <ol className="divide-y-2 divide-[#D1D1D6] border-y-2 border-[#D1D1D6]">
            {session.ballots.map((b) => {
              const when = b.recorded ? 'Done' : b.election_id === todo[0]?.election_id ? 'Now' : 'Next';
              return (
                <li key={b.election_id} className="flex min-h-20 items-center gap-4 py-3">
                  <p className="w-16 shrink-0 text-[18px] font-extrabold text-ink">{when}</p>
                  <div className="min-w-0 flex-1">
                    <p className="text-[22px] leading-7 font-extrabold tracking-[-0.02em] text-ink">{b.short_name} ballot</p>
                    <p className="tabular text-[16px] text-ink-2">{b.recorded ? `Already recorded · reference ${b.recorded.reference}` : `${b.positions} positions`}</p>
                  </div>
                  {b.recorded && <CircleCheck className="size-8 shrink-0 text-green" aria-hidden />}
                </li>
              );
            })}
          </ol>
          {todo.length
            ? <Button size="lg" full arrow className="min-h-16 text-[20px]!" loading={!!opening} loadingText="Opening…" onClick={() => open(todo[0].election_id)}>Open the {todo[0].short_name} ballot</Button>
            : <Button size="lg" full className="min-h-16 text-[20px]!" onClick={() => forget('finish')}>Finish</Button>}
          {todo.length > 0 && <Button variant="text" onClick={() => setLeave(true)}>Stop and clear this screen</Button>}
        </KioskCard>
        <ConfirmDialog open={leave} onClose={closeLeave} title="Stop voting now?" body="Anything not submitted is erased and your code stops working. The officer can give you a new one." confirmLabel="Stop and clear" cancelLabel="Keep voting" tone="destructive"
          onConfirm={async () => { await forget('clear'); return true; }} />
      </>
    );
  }

  const content = contents[step.eid];
  const mk = kioskMemoryKey(step.eid);
  const total = content.positions.length;
  const banner = <ClosingBanner closesAt={d.closes_at} />;

  return (
    <>
      {idle}
      <Choosing key={step.eid} mk={mk}>
        {(selections) => step.kind === 'position' ? (
          <div className={kioskEdges.position} data-read>
          <PositionStep key={step.index} mode="kiosk" election={content.election} entry={content.positions[step.index]} index={step.index} total={total}
            value={selections[content.positions[step.index].position.id]} banner={banner}
            onChange={(v) => ballotMemory.setSelection(mk, content.positions[step.index].position.id, v)}
            onBack={() => setStep(step.fromReview ? { kind: 'review', eid: step.eid } : step.index > 0 ? { kind: 'position', eid: step.eid, index: step.index - 1 } : { kind: 'overview' })}
            onNext={() => setStep(step.fromReview || step.index === total - 1 ? { kind: 'review', eid: step.eid } : { kind: 'position', eid: step.eid, index: step.index + 1 })}
            nextLabel={step.fromReview ? 'Back to review' : undefined} />
          </div>
        ) : (
          <div className={`flex flex-col gap-4 ${kioskEdges.review}`} data-read>
            {banner}
            <ReviewList mode="kiosk" election={content.election} entries={content.positions} selections={selections}
              onChange={(i) => setStep({ kind: 'position', eid: step.eid, index: i, fromReview: true })}
              onBack={() => setStep({ kind: 'position', eid: step.eid, index: total - 1 })}
              onSubmit={() => setConfirm(true)} />
            <ConfirmSubmitDialog open={confirm} onClose={closeConfirm} election={content.election} mode="kiosk"
              onConfirm={async () => {
                // An undecided position is sent as an explicit blank.
                const picked = ballotMemory.selections(mk);
                const all = Object.fromEntries(content.positions.map((e) => [e.position.id, isBlank(picked[e.position.id]) ? ['blank'] : picked[e.position.id]]));
                const r = await kioskSubmitBallot({ election_id: step.eid, selections: all, idempotency_key: ballotMemory.key(mk) });
                if (!r.ok) return r.error.message;
                setStep({ kind: 'sent', eid: step.eid, submissionId: r.data.submission_id });
                return true;
              }} />
          </div>
        )}
      </Choosing>
    </>
  );
}

function Choosing({ mk, children }: { mk: string; children: (selections: Record<string, string[]>) => React.ReactNode }) {
  const selections = useBallotSelections(mk);
  return <>{children(selections)}</>;
}

function Sent({ d, ballot, next, submissionId, idle, opening, onNext, onFinish }: {
  d: KioskState; ballot: Ballot; next: Ballot | undefined; submissionId: string; idle: React.ReactNode; opening: boolean; onNext: () => void; onFinish: () => void;
}) {
  const poll = useSubmissionPolling(submissionId, getKioskSubmissionStatus);
  const [resubmitting, setResubmitting] = useState(false);
  const toast = useToast();
  const mk = kioskMemoryKey(ballot.election_id);
  const [skip, setSkip] = useState(false);
  const closeSkip = useStable(() => setSkip(false));
  useEffect(() => { if (poll.state === 'recorded') ballotMemory.dropChoices(mk); window.scrollTo(0, 0); document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true }); }, [poll.state, mk]);

  const again = async () => {
    setResubmitting(true);
    const picked = ballotMemory.selections(mk);
    const r = await kioskSubmitBallot({ election_id: ballot.election_id, selections: picked, idempotency_key: ballotMemory.key(mk) });
    setResubmitting(false);
    if (!r.ok) { toast({ title: 'Not submitted', body: r.error.message, tone: 'error' }); return; }
    poll.restart();
  };

  const recorded = poll.state === 'recorded';
  return (
    <div data-read data-submission={poll.state} className={kioskEdges.status}>
      {/* No idle clearing while we're checking; the countdown below takes over when everything is done. */}
      {(poll.state === 'not_recorded' || poll.state === 'unconfirmed' || (recorded && next)) && idle}
      <SubmissionView mode="kiosk" state={poll.state} electionName={ballot.short_name} reference={poll.reference} recordedAt={poll.recorded_at}
        onCheckAgain={poll.checkAgain} checkingAgain={poll.checkingAgain} onSubmitAgain={again} resubmitting={resubmitting}
        action={recorded && (next ? (
          <div className="flex flex-col gap-2">
            <Button size="lg" full arrow className="min-h-16 text-[20px]!" loading={opening} loadingText="Opening…" onClick={onNext}>Next ballot: {next.short_name}</Button>
            <Button variant="text" onClick={() => setSkip(true)}>Finish without it</Button>
          </div>
        ) : <ResetCountdown ms={d.timers.reset_ms} onDone={onFinish} />)} />
      {next && (
        <ConfirmDialog open={skip} onClose={closeSkip} title={`Finish without the ${next.short_name} ballot?`} confirmLabel="Yes, finish" cancelLabel="Go back"
          body={`You have not voted on the ${next.short_name} ballot. To vote on it later, ask the officer for a new code while voting is open.`}
          onConfirm={() => { onFinish(); return true; }} />
      )}
    </div>
  );
}

function ResetCountdown({ ms, onDone }: { ms: number; onDone: () => void }) {
  const [left, setLeft] = useState(Math.ceil(ms / 1000));
  const done = useStable(onDone);
  useEffect(() => {
    const end = Date.now() + ms;
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) { clearInterval(t); done(); }
    }, 250);
    return () => clearInterval(t);
  }, [ms, done]);
  return (
    <div className="flex flex-col gap-3 border-t border-hairline pt-4">
      <p className="tabular text-[18px] text-ink-2">You're done. This screen clears for the next voter in <strong>{left} s</strong>. Please step away from the kiosk.</p>
      <Button size="lg" full className="min-h-16 text-[20px]!" onClick={onDone}>Finish now</Button>
    </div>
  );
}

/** Warns after warnMs without a touch, clears at clearMs. Keeps its own state so the ballot never re-renders under the voter. */
function IdleGuard({ warnMs, clearMs, onClear }: { warnMs: number; clearMs: number; onClear: () => void }) {
  const last = useRef(Date.now());
  const [left, setLeft] = useState<number | null>(null);
  const clear = useStable(onClear);
  const stay = useStable(() => { last.current = Date.now(); setLeft(null); });
  useEffect(() => {
    last.current = Date.now();
    let done = false;
    const bump = () => { if (!done) stay(); };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const t = setInterval(() => {
      const idle = Date.now() - last.current;
      if (idle >= clearMs) { done = true; clearInterval(t); clear(); }
      else if (idle >= warnMs) setLeft(Math.ceil((clearMs - idle) / 1000));
    }, 250);
    return () => { clearInterval(t); events.forEach((e) => window.removeEventListener(e, bump)); };
  }, [warnMs, clearMs, clear, stay]);
  if (left === null) return null;
  return (
    <Dialog open onClose={stay} title="Are you still voting?" footer={<Button size="lg" full onClick={stay}>Yes, keep my ballot</Button>}>
      <p className="text-[18px] leading-7">For your privacy this ballot will be cleared in <strong className="tabular" data-testid="idle-left">{left} s</strong>. Your code will then stop working.</p>
    </Dialog>
  );
}

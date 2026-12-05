// STU-05 · Voting event start · /vote · P1
// Purpose: answer "can I vote now, and what do I do next?", then show the student's ballots in order.
// Permission: anyone (shows the right explainer for each situation). API: getMyBallots.
import { useEffect, type ReactNode } from 'react';
import { Check, Lock } from 'lucide-react';
import { Button, Callout, PageHeader, Tile } from '@/components/ui';
import { ScreenState } from '@/components/patterns';
import { ballotMemory, ClosingBanner } from '@/components/patterns/ballot';
import { AccessHelp, StepList } from '@/components/patterns/student';
import { useApi } from '@/lib/useApi';
import { Link } from '@/lib/router';
import { getMyBallots, useSession } from '@/mock/api';
import type { MyBallots } from '@/mock/api';
import { cn, fmtTime } from '@/lib/format';
import type { ScreenProps } from '@/screenRegistry';

const textLink = 'inline-flex min-h-11 items-center text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline';

/** One column on phones; the task on the left, "how it works" and help on the right on wide screens. */
function Layout({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div data-screen="STU-05" className={cn('mx-auto flex flex-col gap-6', aside ? 'max-w-[640px] lg:grid lg:max-w-[1040px] lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-10' : 'max-w-[640px]')}>
      <div className="flex min-w-0 flex-col gap-3">{children}</div>
      {aside && <aside aria-label="How voting works and help" className="flex flex-col gap-3 lg:pt-6">{aside}</aside>}
    </div>
  );
}

function HowItWorks({ signedIn, practice = true }: { signedIn: boolean; practice?: boolean }) {
  return (
    <>
      <h2 className="text-[1.0625rem] font-extrabold text-ink">How voting works</h2>
      <StepList label="How voting works" steps={[
        ...(signedIn ? [] : [{ title: 'Sign in', detail: 'With your student ID and the code we email you.' }]),
        { title: 'Vote one position at a time', detail: 'Choose a name, or leave it blank.' },
        { title: 'Check your choices', detail: 'Change any of them before you send.' },
        { title: 'Submit', detail: 'You get a reference number.' },
      ]} />
      <p className="flex flex-wrap gap-x-6">{practice && <Link to="/practice" className={textLink}>Try the practice ballot</Link>}<Link to="/guide" className={textLink}>Voter guide</Link></p>
      <AccessHelp />
    </>
  );
}

export default function VoteStart({ query }: ScreenProps) {
  const { user, is_student, phase } = useSession();
  useEffect(() => { ballotMemory.clearUnsent(); }, []);
  const q = useApi(() => (is_student ? getMyBallots() : Promise.resolve({ ok: true as const, data: null })), [is_student]);
  const idleCleared = query.get('cleared') === 'idle';

  if (!user) {
    const over = ['counting', 'results', 'archived'].includes(phase);
    return (
      <Layout aside={over ? <AccessHelp /> : <HowItWorks signedIn={false} />}>
        <PageHeader className="mb-1!" title={over ? 'Voting has closed' : 'Vote online'}
          sub={over ? 'Certified results appear after ELECOM publishes them.' : phase === 'voting' ? 'Voting is today until 5:00 PM.' : 'Voting day is Apr 29, 8:00 AM to 5:00 PM.'} />
        {over ? (
          <Tile className="flex flex-col items-start gap-1">
            <Button to="/results" variant="primary" size="lg" className="max-md:w-full">See results</Button>
            <Link to="/signin" className={textLink}>Sign in to check whether you voted</Link>
          </Tile>
        ) : (
          <Tile className="flex flex-col items-start gap-3">
            <p className="text-ink-2">Sign in to see your ballots.</p>
            <Button to="/signin" variant="primary" size="lg" arrow className="max-md:w-full">Sign in</Button>
            {phase === 'voting'
              ? <p className="text-[0.875rem] text-ink-2">Not registered for online voting? <Link to="/polling-places" className="font-bold text-green underline underline-offset-4">Find your polling place</Link></p>
              : <p className="text-[0.875rem] text-ink-2">Not registered yet? <Link to="/register" className="font-bold text-green underline underline-offset-4">Register to vote online</Link></p>}
          </Tile>
        )}
      </Layout>
    );
  }
  if (!is_student) return (
    <Layout><PageHeader title="Vote" /><Tile><p className="text-ink-2">Online voting is for students. Staff can preview the ballot in the console.</p></Tile></Layout>
  );

  if (!q.data) return <div data-screen="STU-05" className="mx-auto max-w-[640px]"><ScreenState q={q}>{() => null}</ScreenState></div>;
  const d = q.data as MyBallots;
  const total = d.ballots.length;
  const voted = d.ballots.filter((b) => b.status === 'voted').length;
  const allVoted = total > 0 && voted === total;
  const idleNote = idleCleared && !allVoted && <Callout tone="warning" title="Your ballot was cleared">Your ballot was cleared because you were away. Nothing was recorded. Start again.</Callout>;

  if (d.paper) return (
    <Layout>
      <PageHeader className="mb-1!" title="Vote at your polling place" />
      <Tile className="flex flex-col items-start gap-3">
        <p className="text-ink-2">Voting is held on paper at your college polling place.</p>
        <Button to="/polling-places" variant="primary" size="lg" className="max-md:w-full">Find your polling place</Button>
      </Tile>
    </Layout>
  );

  if (d.voting === 'open' && !d.registered && !allVoted) return (
    <Layout aside={<AccessHelp />}>
      <PageHeader className="mb-1!" title="Vote at your polling place" />
      <Tile className="flex flex-col items-start gap-3">
        <p className="text-ink-2">You haven't finished registering, so you can't vote online. Go to your college polling place with your CMU ID. It takes about 2 minutes.</p>
        <Button to="/polling-places" variant="primary" size="lg" className="max-md:w-full">Find your polling place</Button>
      </Tile>
    </Layout>
  );

  if (d.voting === 'not_open') return (
    <Layout aside={<HowItWorks signedIn practice={!d.registered} />}>
      <PageHeader className="mb-1!" title="Voting isn't open yet" sub="Voting day is Apr 29, 8:00 AM to 5:00 PM." />
      {idleNote}
      {d.registered ? (
        <Tile className="flex flex-col items-start gap-3">
          <p className="font-bold text-ink">You're ready to vote online. Nothing to do until voting day.</p>
          <Button to="/practice" variant="primary" size="lg" className="max-md:w-full">Try the practice ballot</Button>
        </Tile>
      ) : (
        <Tile className="flex flex-col items-start gap-3">
          <p className="font-bold text-ink">First, finish registering to vote online.</p>
          <p className="text-[0.9375rem] text-ink-2">{d.activation === 'not_started' ? 'Confirm your email, then show your QR code at your college desk.' : 'Show your QR code and CMU ID at your college desk.'}</p>
          <Button to={d.activation === 'not_started' ? '/register' : '/register/qr'} variant="primary" size="lg" arrow className="max-md:w-full">{d.activation === 'not_started' ? 'Register now' : 'Show my QR'}</Button>
        </Tile>
      )}
      <Tile>
        <h2 className="font-extrabold text-ink">On voting day you will have {total} {total === 1 ? 'ballot' : 'ballots'}</h2>
        <ol className="mt-2 divide-y divide-hairline">
          {d.ballots.map((b, i) => (
            <li key={b.election.id} className="flex items-baseline justify-between gap-3 py-2.5">
              <span className="font-semibold text-ink">{i + 1}. {b.election.name}</span><span className="shrink-0 text-[0.8125rem] text-ink-3">{b.positions_count} positions</span>
            </li>
          ))}
        </ol>
      </Tile>
    </Layout>
  );

  const closed = d.voting === 'closed';
  const sentIdx = d.ballots.findIndex((b) => b.status === 'not_voted' && ballotMemory.submission(b.election.id));
  const nextIdx = d.ballots.findIndex((b) => b.status === 'not_voted' && !b.locked_by_prerequisite);
  const title = allVoted ? 'All ballots submitted' : closed ? 'Voting has closed' : d.paused ? 'Voting is paused'
    : voted > 0 ? `${total - voted} ${total - voted === 1 ? 'ballot' : 'ballots'} left` : `You have ${total} ${total === 1 ? 'ballot' : 'ballots'} today`;
  const sub = allVoted ? 'Thank you for voting. Your choices are secret and are not shown anywhere.'
    : closed ? 'Voting closed at 5:00 PM. New ballots can no longer be opened.'
      : d.paused ? 'Voting is paused for everyone right now. Try again when it resumes. This page updates by itself.'
        : `About 4 minutes. Voting closes at ${fmtTime(d.closes_at)}.`;

  return (
    <Layout aside={closed || allVoted ? <AccessHelp /> : <HowItWorks signedIn />}>
      {!closed && !allVoted && <ClosingBanner closesAt={d.closes_at} />}
      <PageHeader className="mb-1!" eyebrow="General Elections 2027" title={title} sub={sub} />
      {idleNote}
      <ol aria-label="Your ballots" className="overflow-hidden rounded-tile bg-tile">
        {d.ballots.map((b, i) => {
          const done = b.status === 'voted';
          const sent = i === sentIdx;
          const locked = !done && b.locked_by_prerequisite;
          const canStart = !done && !closed && !d.paused && !locked && sentIdx < 0;
          return (
            <li key={b.election.id} className={cn('flex flex-col gap-3 p-5', i > 0 && 'border-t border-hairline')}>
              <div className="flex items-start gap-3">
                <span aria-hidden className="tabular w-5 shrink-0 pt-0.5 text-center text-[1.0625rem] font-extrabold text-ink-3">{done ? <Check className="mt-0.5 size-5 text-green" /> : i + 1}</span>
                <div className="min-w-0">
                  <h2 className="text-[1.1875rem] leading-6 font-extrabold tracking-[-0.02em] text-ink">{b.election.name}</h2>
                  {done
                    ? <p className="text-[0.875rem] text-ink-2">Voted. Recorded {fmtTime(b.recorded_at!)} · Reference <span className="tabular font-bold whitespace-nowrap">{b.reference}</span></p>
                    : <p className="text-[0.875rem] text-ink-3">{b.positions_count} positions · {sent ? 'Sent, not confirmed yet' : closed ? 'Not voted' : 'Not voted yet'}</p>}
                </div>
              </div>
              {sent && <Button to={`/vote/${b.election.id}/submitted`} variant="primary" size="lg" full arrow>Check its status</Button>}
              {canStart && (i === nextIdx
                ? <Button variant="primary" size="lg" full arrow to={`/vote/${b.election.id}/1`}>Start {b.election.short_name} ballot</Button>
                : <Link to={`/vote/${b.election.id}/1`} className={cn(textLink, 'ml-8 self-start')}>Do the {b.election.short_name} ballot first</Link>)}
              {locked && !closed && (
                <button type="button" disabled className="flex min-h-12 w-full cursor-not-allowed items-center justify-center gap-2 rounded-full border-2 border-dashed border-ink-4 px-4 text-[0.9375rem] font-bold text-ink-2">
                  <Lock className="size-4" aria-hidden />Opens after ballot 1
                </button>
              )}
            </li>
          );
        })}
      </ol>
      {allVoted && <Button to="/vote/done" variant="primary" size="lg" full>Finish</Button>}
      {closed && !allVoted && <Button to="/results" variant="primary" size="lg" full>See results</Button>}
      {d.paused && <Link to="/help" className={cn(textLink, 'self-start')}>Where to get help</Link>}
      {!closed && !allVoted && !d.paused && <p className="text-[0.875rem] text-ink-2">Don't refresh the page while voting. If you do, that ballot starts again.</p>}
    </Layout>
  );
}

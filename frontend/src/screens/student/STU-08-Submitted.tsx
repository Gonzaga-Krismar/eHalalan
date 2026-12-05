// STU-08 · Checking / Recorded · /vote/:electionId/submitted · P1
// Purpose: never lie about the result (DEC-30). Recorded only when the status endpoint says so.
// Permission: signed-in student. API: submitBallot (retry), getSubmissionStatus, getMyBallots.
import { useEffect, useState } from 'react';
import { Button, SkeletonTile } from '@/components/ui';
import { ErrorState } from '@/components/patterns';
import { ballotMemory, SubmissionView, useSubmissionPolling } from '@/components/patterns/ballot';
import { BallotStop } from '@/components/patterns/student/ballotFlow';
import { useApi } from '@/lib/useApi';
import { getMyBallots, getSubmissionStatus, submitBallot } from '@/mock/api';
import { Link, navigate } from '@/lib/router';
import type { ScreenProps } from '@/screenRegistry';

const textLink = 'inline-flex min-h-11 items-center justify-center text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline';

export default function Submitted({ params }: ScreenProps) {
  const eid = params.electionId;
  const subId = ballotMemory.submission(eid);
  const poll = useSubmissionPolling(subId, getSubmissionStatus);
  const ballots = useApi(() => getMyBallots(), []);
  const [resubmitting, setResub] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => { if (poll.state === 'recorded') ballotMemory.dropChoices(eid); }, [poll.state, eid]);

  const rows = ballots.data?.ballots ?? [];
  const row = rows.find((b) => b.election.id === eid);

  // Nothing to poll (the page was refreshed or opened again): say only what the records show.
  if (!subId) {
    if (ballots.status === 'error') return <div data-screen="STU-08"><ErrorState error={ballots.error} onRetry={ballots.reload} /></div>;
    if (!ballots.data) return <div data-screen="STU-08" className="mx-auto max-w-[560px]"><SkeletonTile lines={4} /></div>;
    if (row?.status !== 'voted') return <BallotStop screen="STU-08" title="We can't see a submission here" body="Check your ballots to see whether this one is recorded." label="Check my ballots" />;
  }

  const resubmit = async () => {
    setResub(true); setErr(null);
    const r = await submitBallot({ election_id: eid, selections: ballotMemory.selections(eid), idempotency_key: ballotMemory.key(eid) });
    setResub(false);
    if (!r.ok) { setErr(r.error.message); return; }
    ballotMemory.setSubmission(eid, r.data.submission_id);
    poll.restart();
  };
  const state = subId ? poll.state : 'recorded';
  const next = rows.find((b) => b.status === 'not_voted' && b.election.id !== eid);
  const done = rows.filter((b) => b.status === 'voted' || (b.election.id === eid && state === 'recorded')).length;

  return (
    <div data-screen="STU-08">
      <SubmissionView mode="online" state={state} electionName={row?.election.short_name ?? 'your'}
        reference={poll.reference ?? row?.reference} recordedAt={poll.recorded_at ?? row?.recorded_at}
        onCheckAgain={poll.checkAgain} checkingAgain={poll.checkingAgain} onSubmitAgain={resubmit} resubmitting={resubmitting}
        action={next ? (
          <div className="flex flex-col gap-2">
            <p className="font-bold text-ink">{done} of {rows.length} ballots recorded. One more to go.</p>
            <Button variant="primary" size="lg" full arrow to={`/vote/${next.election.id}/1`}>Next ballot: {next.election.short_name}</Button>
            <Link to="/vote" className={textLink}>Do the other ballot later</Link>
          </div>
        ) : <Button variant="primary" size="lg" full arrow to="/vote/done">Finish</Button>}
        secondary={state === 'not_recorded'
          ? <Button variant="text" onClick={() => { ballotMemory.setSubmission(eid, null); navigate(`/vote/${eid}/review`); }}>Check my choices first</Button>
          : <Link to="/help" className={textLink}>Where to get help</Link>} />
      {err && <p role="alert" className="mx-auto mt-3 max-w-[560px] text-[0.875rem] font-semibold text-danger-fg">{err}</p>}
    </div>
  );
}

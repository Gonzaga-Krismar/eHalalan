// STU-07 · Review ballot · /vote/:electionId/review · P1
// Purpose: check every position, change any, then submit.
// Permission: signed-in student. API: getBallotContent, getMyBallots, submitBallot.
import { useState } from 'react';
import { SkeletonTile } from '@/components/ui';
import { ErrorState } from '@/components/patterns';
import { BallotIdleGuard, ballotMemory, ClosingBanner, ConfirmSubmitDialog, isBlank, ReviewList, useBallotSelections } from '@/components/patterns/ballot';
import { BallotActions, BallotStop, useLeaveBallot } from '@/components/patterns/student/ballotFlow';
import { useApi } from '@/lib/useApi';
import { getBallotContent, getMyBallots, submitBallot } from '@/mock/api';
import { navigate } from '@/lib/router';
import type { ScreenProps } from '@/screenRegistry';

export default function ReviewScreen({ params }: ScreenProps) {
  const eid = params.electionId;
  const q = useApi(() => getBallotContent(eid), [eid]);
  const info = useApi(() => getMyBallots(), []);
  const sel = useBallotSelections(eid);
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const leave = useLeaveBallot(eid);

  // A ballot that was sent or recorded can never be reviewed or sent again from here (browser Back included).
  const row = info.data?.ballots.find((b) => b.election.id === eid);
  if (!sending && row?.status === 'voted') return <BallotStop screen="STU-07" title="You already voted in this election" body={`Your ${row.election.short_name} ballot is recorded. Reference ${row.reference}.`} />;
  if (!sending && ballotMemory.submission(eid)) return <BallotStop screen="STU-07" title="This ballot was already sent" body="Don't send it again. Check what happened to it." to={`/vote/${eid}/submitted`} label="See its status" />;
  if (q.status === 'error') return <div data-screen="STU-07"><ErrorState error={q.error} onRetry={q.reload} /></div>;
  if (!q.data || !info.data) return <div data-screen="STU-07" className="mx-auto max-w-[640px]"><SkeletonTile lines={6} /></div>;
  // A refresh clears memory: restart at STU-05 (rule 10)
  if (Object.keys(sel).length === 0) return <BallotStop screen="STU-07" title="Your ballot was cleared" body="We don't keep your choices when you leave or refresh this page. Nothing was recorded." label="Start again" />;

  const { election, positions } = q.data;
  const e = { id: election.id, name: election.name, short_name: election.short_name };
  const blanks = positions.filter((p) => isBlank(sel[p.position.id])).length;
  const chosen = positions.length - blanks;
  const all = info.data.ballots;
  const at = all.findIndex((b) => b.election.id === eid);
  const confirm = async (): Promise<boolean | string> => {
    setSending(true);
    const r = await submitBallot({ election_id: eid, selections: ballotMemory.selections(eid), idempotency_key: ballotMemory.key(eid) });
    if (!r.ok) { setSending(false); return r.error.message; }
    ballotMemory.setSubmission(eid, r.data.submission_id);
    navigate(`/vote/${eid}/submitted`);
    return true;
  };
  return (
    <div data-screen="STU-07">
      <ReviewList mode="online" election={e} entries={positions} selections={sel}
        context={at >= 0 && all.length > 1 ? `Ballot ${at + 1} of ${all.length} · Last step` : undefined}
        headerAction={<BallotActions onExit={leave.ask} />}
        banner={<ClosingBanner closesAt={info.data.closes_at} graceMinutes={info.data.grace_minutes} />}
        onChange={(i) => navigate(`/vote/${eid}/${i + 1}?from=review`)} onBack={() => navigate(`/vote/${eid}/${positions.length}`)} onSubmit={() => setOpen(true)} />
      <ConfirmSubmitDialog open={open} onClose={() => setOpen(false)} election={e} onConfirm={confirm}
        summary={`${chosen} ${chosen === 1 ? 'position' : 'positions'} with a choice, ${blanks} left blank.`} />
      {leave.dialog}
      <BallotIdleGuard electionId={eid} />
    </div>
  );
}

// STU-06 · Position screen · /vote/:electionId/:positionIndex · P1
// Purpose: one decision at a time. Selections live in memory only (cleared by a refresh).
// Permission: signed-in student. API: openBallot (first position), getBallotContent.
import { useEffect, useState } from 'react';
import { SkeletonTile } from '@/components/ui';
import { ErrorState } from '@/components/patterns';
import { BallotIdleGuard, ballotMemory, ClosingBanner, PositionStep, useBallotSelections } from '@/components/patterns/ballot';
import { BallotActions, BallotStop, CANT_OPEN, useLeaveBallot } from '@/components/patterns/student/ballotFlow';
import { useApi } from '@/lib/useApi';
import { getBallotContent, getMyBallots, openBallot } from '@/mock/api';
import { navigate } from '@/lib/router';
import type { ScreenProps } from '@/screenRegistry';

export default function PositionScreen({ params, query }: ScreenProps) {
  const eid = params.electionId;
  const idx = Math.max(1, parseInt(params.positionIndex, 10) || 1) - 1;
  const fromReview = query.get('from') === 'review';
  const q = useApi(() => getBallotContent(eid), [eid]);
  const info = useApi(() => getMyBallots(), []);
  const sel = useBallotSelections(eid);
  const [blocked, setBlocked] = useState<{ code: string; message: string } | null>(null);
  const [opened, setOpened] = useState(false);
  const leave = useLeaveBallot(eid);
  // Moving past position 1 always leaves a choice (or a blank) behind, so nothing at all means the page was refreshed.
  const [cleared] = useState(() => idx > 0 && Object.keys(ballotMemory.selections(eid)).length === 0);

  useEffect(() => {
    let alive = true;
    setBlocked(null); setOpened(false);
    openBallot({ election_id: eid }).then((r) => { if (!alive) return; if (r.ok) setOpened(true); else setBlocked(r.error); });
    return () => { alive = false; };
  }, [eid]);

  useEffect(() => { document.querySelector<HTMLElement>('main h1')?.focus(); }, [idx]);

  const row = info.data?.ballots.find((b) => b.election.id === eid);
  if (row?.status === 'voted') return (
    <BallotStop screen="STU-06" title="You already voted in this election" body={`Your ${row.election.short_name} ballot is recorded. Reference ${row.reference}.`} />
  );
  if (blocked) {
    const stop = CANT_OPEN[blocked.code];
    return <BallotStop screen="STU-06" title={stop?.title ?? "You can't open this ballot"} body={blocked.message} to={stop?.to} label={stop?.label} />;
  }
  if (ballotMemory.submission(eid)) return <BallotStop screen="STU-06" title="This ballot was already sent" body="Don't fill it in again. Check what happened to it." to={`/vote/${eid}/submitted`} label="See its status" />;
  if (cleared && Object.keys(sel).length === 0) return <BallotStop screen="STU-06" title="Your ballot was cleared" body="We don't keep your choices when you leave or refresh this page. Nothing was recorded." label="Start again" />;
  if (q.status === 'error') return <div data-screen="STU-06"><ErrorState error={q.error} onRetry={q.reload} /></div>;
  if (!q.data || !opened) return <div data-screen="STU-06" className="mx-auto max-w-[640px]"><SkeletonTile lines={5} /></div>;
  const { election, positions } = q.data;
  if (idx >= positions.length) { navigate(`/vote/${eid}/review`, { replace: true }); return null; }
  const entry = positions[idx];
  const e = { id: election.id, name: election.name, short_name: election.short_name };
  const go = (to: string) => navigate(to);
  const last = idx === positions.length - 1;
  const all = info.data?.ballots ?? [];
  const at = all.findIndex((b) => b.election.id === eid);
  return (
    <div data-screen="STU-06">
      <PositionStep key={entry.position.id} mode="online" election={e} entry={entry} index={idx} total={positions.length}
        value={sel[entry.position.id]} onChange={(v) => ballotMemory.setSelection(eid, entry.position.id, v)}
        context={at >= 0 && all.length > 1 ? `Ballot ${at + 1} of ${all.length}` : undefined}
        headerAction={<BallotActions onExit={leave.ask} />}
        banner={info.data ? <ClosingBanner closesAt={info.data.closes_at} graceMinutes={info.data.grace_minutes} /> : undefined}
        nextLabel={fromReview ? 'Back to review' : undefined} hideBack={fromReview}
        onBack={() => (idx === 0 ? leave.ask() : go(`/vote/${eid}/${idx}`))}
        onNext={() => (fromReview || last ? go(`/vote/${eid}/review`) : go(`/vote/${eid}/${idx + 2}`))} />
      {leave.dialog}
      <BallotIdleGuard electionId={eid} />
    </div>
  );
}

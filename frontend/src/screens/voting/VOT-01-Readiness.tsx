// VOT-01 · Readiness checklist and ballot lock · /console/voting/readiness · P1
// Purpose: turn "are we ready?" into a visible checklist (DEC-14). Unlock needs two people and only before voting.
// Permission: Voting · View. Lock and tests: Voting · Manage. Unlock: Voting · Approve + Control voting
// for the whole election, started and approved by two different people.
// Order: how many checks are left, anything waiting for approval, open checks, finished checks, the ballot lock.
// API: getReadiness, lockBallot, runTestElection, runEmailCheck, requestUnlock, approveUnlock, cancelUnlockRequest.
import { useState, type ReactNode } from 'react';
import { Check, CircleDashed, LockOpen } from 'lucide-react';
import { Button, PageHeader, Tile } from '@/components/ui';
import { ConfirmDialog, ScreenState, useToast } from '@/components/patterns';
import { ReasonedAction, useStable, type ActionSpec } from '@/components/patterns/voting/ReasonedAction';
import { useApi, useAction } from '@/lib/useApi';
import { Link } from '@/lib/router';
import { cn, fmtDateTime } from '@/lib/format';
import { approveUnlock, cancelUnlockRequest, getReadiness, lockBallot, requestUnlock, runEmailCheck, runTestElection, type Readiness, type ReadinessRow } from '@/mock/api';

export default function ReadinessScreen() {
  const q = useApi(() => getReadiness(), []);
  return (
    <div data-screen="VOT-01">
      <PageHeader eyebrow="Voting · General Elections 2027" title="Voting readiness" />
      <ScreenState q={q}>{(d) => <Body d={d} />}</ScreenState>
    </div>
  );
}

type Open = 'lock' | 'test' | 'approve' | null;

const NOBODY_ELSE = 'Nobody else holds the Control voting permission, so this request cannot be approved yet. A System Administrator can grant it to a second person under Roles.';

/** Says who could take part in an unlock, so nobody is left guessing why there is no button. */
function unlockWho(d: Readiness): string {
  const others = d.unlock_approvers;
  if (d.can.request_unlock) return others.length ? `Can approve your request: ${others.join(', ')}.` : 'Nobody else holds the Control voting permission, so an unlock cannot be approved right now. A System Administrator can grant it to a second person under Roles.';
  if (others.length >= 2) return `Only people with the Control voting permission can unlock: ${others.join(', ')}.`;
  return `Unlocking needs two people with the Control voting permission. ${others.length ? `Only ${others[0]} has it,` : 'Nobody has it,'} so the ballot cannot be unlocked right now.`;
}

const h2 = 'text-[18px] leading-6 font-extrabold tracking-[-0.02em] text-ink';
const rowLink = 'inline-flex min-h-11 items-center rounded-lg text-[15px] font-bold text-green underline-offset-4 hover:underline';

function Body({ d }: { d: Readiness }) {
  const toast = useToast();
  const [open, setOpen] = useState<Open>(null);
  const [unlockSpec, setUnlockSpec] = useState<ActionSpec | null>(null);
  const [testSteps, setTestSteps] = useState<string[] | null>(null);
  const [email, emailBusy] = useAction(runEmailCheck);
  const [cancel, cancelBusy] = useAction(cancelUnlockRequest);
  const close = useStable(() => setOpen(null));
  const left = d.total - d.done;
  const todo = d.items.filter((i) => !i.done);
  const done = d.items.filter((i) => i.done);
  const testDone = d.items.find((i) => i.key === 'test_ballot')?.done;
  // One primary button per view: the approval if it's waiting for me, otherwise the first open step.
  const primary: 'approve' | 'lock' | 'test' | null = d.can.approve_unlock ? 'approve' : !d.can.manage ? null : !d.ballot_locked ? 'lock' : !testDone ? 'test' : null;

  const askUnlock = () => setUnlockSpec({
    title: 'Ask to unlock the ballot',
    intro: 'Unlocking needs a second person. Positions and candidates stay read-only until they approve.',
    consequence: () => 'This sends an unlock request. The ballot stays locked until a different person approves it.',
    confirmLabel: 'Send request', reasonPlaceholder: 'e.g. A candidate name is misspelled',
    run: ({ reason }) => requestUnlock({ reason }),
    done: () => toast({ title: 'Unlock requested', body: 'Waiting for a second approver.', tone: 'info' }),
  });

  const checkEmail = async () => {
    const r = await email();
    if (r.ok) toast({ title: 'Email service check passed', body: 'A test message is in the Demo inbox.' });
    else toast({ title: 'Email check failed', body: r.error.message, tone: 'error' });
  };

  const rowAction = (i: ReadinessRow): ReactNode => {
    if (!d.can.manage) return null;
    const wide = i.done ? undefined : 'max-sm:w-full';
    if (i.key === 'ballot_locked' && !i.done) return <Button size="md" className={wide} variant={primary === 'lock' ? 'primary' : 'tonal'} onClick={() => setOpen('lock')}>Lock the ballot</Button>;
    if (i.key === 'test_ballot') return <Button size="md" className={wide} variant={i.done ? 'text' : primary === 'test' ? 'primary' : 'tonal'} onClick={() => setOpen('test')}>{i.done ? 'Run again' : 'Run test election'}</Button>;
    if (i.key === 'email_check') return <Button size="md" className={wide} variant={i.done ? 'text' : 'tonal'} loading={emailBusy} loadingText="Checking…" onClick={checkEmail}>{i.done ? 'Check again' : 'Run check'}</Button>;
    return null;
  };

  const row = (i: ReadinessRow) => {
    const action = rowAction(i);
    return (
      <li key={i.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
        {i.done ? <Check className="size-6 shrink-0 self-start text-green" strokeWidth={2.6} aria-hidden /> : <CircleDashed className="size-6 shrink-0 self-start text-wait-fg" aria-hidden />}
        <div className="min-w-0 flex-1 basis-[200px]">
          <p className="text-[16px] leading-6 font-bold text-ink"><span className="sr-only">{i.done ? 'Done: ' : 'To do: '}</span>{i.label}</p>
          {i.detail && <p className="text-[13px] text-ink-3">{i.detail}</p>}
          {i.key === 'test_ballot' && testSteps && (
            <details className="mt-1 text-[14px] text-ink-2">
              <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold text-success">The count matched. What the test did</summary>
              <ol className="list-decimal space-y-1 pl-5">{testSteps.map((s) => <li key={s}>{s}</li>)}<li>No real votes were touched</li></ol>
            </details>
          )}
        </div>
        {(i.link || action) && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 max-sm:w-full max-sm:pl-9">
            {i.link && <Link to={i.link.to} className={rowLink}>{i.link.label}<span className="sr-only"> for {i.label}</span></Link>}
            {action}
          </div>
        )}
      </li>
    );
  };

  const showLock = d.ballot_locked || d.voting_opened;

  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <div>
        <h2 className="text-[24px] leading-7 font-extrabold tracking-[-0.03em] text-ink" aria-live="polite">
          {d.voting_opened ? 'Voting has opened' : left === 0 ? 'Ready for voting day' : `${left} ${left === 1 ? 'check' : 'checks'} left before voting`}
        </h2>
        <p className="tabular mt-0.5 text-[15px] text-ink-3-grey">{d.done} of {d.total} checks done · voting {d.voting_opened ? 'opened' : 'opens'} {fmtDateTime(d.opens_at)}</p>
        <div className="mt-2 h-2 max-w-md overflow-hidden rounded-full bg-ink-4/30" role="progressbar" aria-valuemin={0} aria-valuemax={d.total} aria-valuenow={d.done} aria-label="Checks done">
          <div className="h-full rounded-full bg-green" style={{ width: `${(d.done / d.total) * 100}%` }} />
        </div>
        {!d.can.manage && !d.voting_opened && <p className="mt-2 text-[14px] text-ink-2"><strong className="text-ink">You can view readiness.</strong> Locking the ballot and running checks need the Voting · Manage permission.</p>}
      </div>

      {d.unlock && (
        <Tile aria-labelledby="unlock-wait" className="flex flex-col gap-2 shadow-[inset_0_0_0_2px_var(--color-wait-fg)]">
          <h2 id="unlock-wait" className={h2}>Waiting for a second approver</h2>
          <p className="text-[15px] text-ink-2">{d.unlock.by_name} asked to unlock the ballot on {fmtDateTime(d.unlock.at)}. Reason: {d.unlock.reason}</p>
          <p className="text-[14px] text-ink-2">{d.unlock_approvers.length ? `Can approve: ${d.unlock_approvers.join(', ')}.` : NOBODY_ELSE}{d.unlock.mine ? ' You started this request, so a different person has to approve it.' : ''}</p>
          {(d.can.approve_unlock || d.can.cancel_unlock) && (
            <div className="flex flex-wrap items-center gap-3">
              {d.can.approve_unlock && <Button onClick={() => setOpen('approve')} icon={<LockOpen className="size-4" />}>Approve unlock</Button>}
              {d.can.cancel_unlock && <Button variant="secondary" className="bg-field!" loading={cancelBusy} loadingText="Cancelling…" onClick={async () => { const r = await cancel(); toast(r.ok ? { title: 'Request cancelled', tone: 'info' } : { title: r.error.message, tone: 'error' }); }}>Cancel request</Button>}
            </div>
          )}
        </Tile>
      )}

      <div className="grid gap-3 md:gap-4 lg:grid-cols-12 lg:items-start">
        <div className={cn('flex min-w-0 flex-col gap-3 md:gap-4', showLock ? 'lg:col-span-8' : 'lg:col-span-12 xl:col-span-9')}>
          {todo.length > 0 && (
            <Tile>
              <h2 className={h2}>To do ({todo.length})</h2>
              <ul className="mt-1 divide-y divide-hairline">{todo.map(row)}</ul>
            </Tile>
          )}
          {done.length > 0 && (
            <Tile>
              <h2 className={h2}>Done ({done.length})</h2>
              <ul className="mt-1 divide-y divide-hairline">{done.map(row)}</ul>
            </Tile>
          )}
        </div>

        {showLock && (
          <section aria-labelledby="lock-title" className="flex flex-col items-start gap-3 lg:col-span-4 lg:px-1 lg:pt-2">
            <h2 id="lock-title" className={h2}>{d.voting_opened ? 'The ballot stays locked' : 'Ballot locked'}</h2>
            {d.voting_opened ? (
              <p className="text-[15px] text-ink-2">Voting has opened, so it can't be unlocked.</p>
            ) : (
              <>
                <p className="text-[15px] text-ink-2">Positions, candidates, order and the voter list are read-only. Unlocking needs two people and is only possible before voting opens.</p>
                {!d.unlock && <p className="text-[14px] text-ink-2">{unlockWho(d)}</p>}
                {d.can.request_unlock && <Button variant="secondary" icon={<LockOpen className="size-4" />} onClick={askUnlock}>Request unlock</Button>}
              </>
            )}
          </section>
        )}
      </div>

      <ConfirmDialog open={open === 'lock'} onClose={close} title="Lock the ballot?" confirmLabel="Lock the ballot" confirmingLabel="Locking…"
        body="Positions, candidates, their order and the voter list become read-only. Unlocking later needs two people."
        onConfirm={async () => { const r = await lockBallot(); if (!r.ok) return r.error.message; toast({ title: 'Ballot locked' }); return true; }} />
      <ConfirmDialog open={open === 'test'} onClose={close} title="Run a test election?" confirmLabel="Run test election" confirmingLabel="Running the test…"
        body="Test ballots go into a separate test box, are counted and then discarded. Real data isn't touched."
        onConfirm={async () => { const r = await runTestElection(); if (!r.ok) return r.error.message; setTestSteps(r.data.steps); toast({ title: 'Test election passed', body: 'The count matched.' }); return true; }} />
      <ConfirmDialog open={open === 'approve'} onClose={close} sensitive title="Approve unlocking the ballot?" confirmLabel="Approve unlock"
        body="The ballot becomes editable again. It has to be locked and tested again before voting opens."
        onConfirm={async () => { const r = await approveUnlock(); if (!r.ok) return r.error.message; toast({ title: 'Ballot unlocked', body: 'Approved by two people. Lock it again before voting.', tone: 'info' }); return true; }} />
      {unlockSpec && <ReasonedAction spec={unlockSpec} onClose={() => setUnlockSpec(null)} />}
    </div>
  );
}

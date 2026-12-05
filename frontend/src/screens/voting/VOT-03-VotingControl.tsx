// VOT-03 · Voting control · /console/voting/control · P1
// Purpose: the only place to pause, resume, extend or close voting, always with a reason (DEC-11, 58).
// Permission: Voting · View. Window actions need Control voting; the live tally needs Publish and a second person.
// Actions the viewer cannot take are not shown; the page says why. Every action asks for the re-confirm code.
// In recovery mode every control is off; two different permitted people reopen voting (reason + code, then code).
// Order: state now, reopening (recovery only), what needs attention, all voting, colleges (open a row to act), live tally, reports.
// API: getVotingControl, pauseVoting, resumeVoting, extendVoting, closeVoting, setLiveTally, cancelLiveTallyRequest, pauseLiveTally,
//   requestReopen, approveReopen, cancelReopenRequest.
import { useState } from 'react';
import { ChevronDown, CircleAlert, CirclePause, ExternalLink, Vote } from 'lucide-react';
import { Button, Callout, HeroTile, PageHeader, Pill, Tile, type PillTone } from '@/components/ui';
import { ConfirmDialog, ScreenState, useToast } from '@/components/patterns';
import { ReasonedAction, useStable, type ActionSpec } from '@/components/patterns/voting/ReasonedAction';
import { useApi, useAction } from '@/lib/useApi';
import { Link } from '@/lib/router';
import { cn, fmtDateTime, fmtDuration, fmtNumber, fmtTime, pct } from '@/lib/format';
import {
  approveReopen, cancelLiveTallyRequest, cancelReopenRequest, closeVoting, requestReopen, extendVoting, getVotingControl, pauseLiveTally, pauseVoting, resumeVoting, setLiveTally, useNow,
  type ScopeRow, type ScopeState, type VotingControl,
} from '@/mock/api';

const STATE_WORD: Record<ScopeState, string> = { not_open: 'Not open yet', open: 'Open', paused: 'Paused', closed: 'Closed' };
const h2 = 'text-[18px] leading-6 font-extrabold tracking-[-0.02em] text-ink';

export default function VotingControlScreen() {
  const q = useApi(() => getVotingControl(), []);
  return (
    <div data-screen="VOT-03">
      <PageHeader eyebrow="Voting · General Elections 2027" title="Voting control" sub="Changes need a reason and a code, and appear on the public timeline." />
      <ScreenState q={q}>{(d) => <Body d={d} />}</ScreenState>
    </div>
  );
}

function Countdown({ to }: { to: string }) {
  const now = useNow(1000);
  const left = Date.parse(to) - now.getTime();
  return <span className="tabular">{left > 0 ? `Online closes in ${fmtDuration(left)}` : 'Closing time has passed'}</span>;
}

function Body({ d }: { d: VotingControl }) {
  const toast = useToast();
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const [approveOpen, setApproveOpen] = useState(false);
  const [openScope, setOpenScope] = useState<string | null>(null);
  const [reopenOpen, setReopenOpen] = useState(false);
  const closeReopen = useStable(() => setReopenOpen(false));
  const closeApprove = useStable(() => setApproveOpen(false));
  const voting = d.phase === 'voting';
  const enabled = voting && !d.recovery && d.can_control;
  const all = d.scopes[0];
  const colleges = d.scopes.slice(1);
  const ownPause = (s: ScopeRow) => s.state === 'paused' && !s.paused?.inherited;
  const pausedRows = d.scopes.filter(ownPause);
  const pausedColleges = colleges.filter(ownPause);
  const otherColleges = colleges.filter((s) => !ownPause(s));
  const canApproveLive = !!d.live.request && !d.live.request.mine && d.live.can_manage && !d.recovery;
  // One primary button per view: the approval waiting for me, otherwise the first pause's Resume.
  const primaryScope = canApproveLive ? null : pausedRows[0]?.scope ?? null;
  const openCount = colleges.filter((s) => s.state === 'open').length;

  const heroTitle = d.recovery ? 'Recovery mode: voting is closed'
    : !voting ? (d.state === 'not_open' ? 'Voting has not started' : 'Voting has closed')
    : d.state === 'closed' ? 'Voting has closed'
    : d.state === 'paused' ? 'All voting is paused'
    : pausedRows.length ? `Voting is open · ${pausedRows.length === 1 ? pausedRows[0].label : `${pausedRows.length} places`} paused`
    : 'Voting is open';

  const words = (s: ScopeRow) => (s.scope === 'all' ? 'All voting' : s.label);
  /** keep the row the person is working on open after the page updates */
  const act = (s: ScopeRow, a: ActionSpec) => { if (s.scope !== 'all') setOpenScope(s.scope); setSpec(a); };

  const pause = (s: ScopeRow) => act(s, {
    title: `Pause ${s.scope === 'all' ? 'all voting' : s.label}`,
    intro: s.scope === 'all' ? 'Nobody can vote while all voting is paused.' : 'Online voting stays open. No on-site codes can be issued here while paused.',
    consequence: () => (s.scope === 'all' ? 'Online and on-site voting stop now, until you resume.' : `On-site voting at ${s.label.replace(' on-site', '')} stops now. Online voting stays open.`),
    confirmLabel: 'Pause voting',
    run: ({ reason }) => pauseVoting({ scope: s.scope, reason }),
    done: () => toast({ title: `${words(s)} paused`, body: 'Logged and shown on the public timeline.', tone: 'info' }),
  });
  const resume = (s: ScopeRow) => act(s, {
    title: `Resume ${s.scope === 'all' ? 'all voting' : s.label}`, intro: 'Voting starts again right away. If time was lost, extend the window next.',
    consequence: () => (s.scope === 'all' ? 'Online and on-site voting start again now.' : `${s.label} voting starts again now.`),
    confirmLabel: 'Resume voting', reasonPlaceholder: 'e.g. Campus internet is back',
    run: ({ reason }) => resumeVoting({ scope: s.scope, reason }),
    done: () => toast({ title: `${words(s)} resumed`, body: 'Logged and shown on the public timeline.' }),
  });
  const extend = (s: ScopeRow) => act(s, {
    title: `Extend ${s.scope === 'all' ? 'all voting' : s.label}`, intro: `Now closes ${fmtTime(s.closes_at)}. Extend by the length of the outage.`, minutes: 30,
    consequence: ({ minutes }) => `${s.scope === 'all' ? 'Voting' : s.label + ' voting'} will close at ${fmtTime(new Date(Date.parse(s.closes_at) + minutes * 60_000))} instead of ${fmtTime(s.closes_at)}.`,
    confirmLabel: 'Extend voting', reasonPlaceholder: 'e.g. Make up the time lost to the outage',
    run: ({ minutes, reason }) => extendVoting({ scope: s.scope, minutes, reason }),
    done: ({ minutes }) => toast({ title: `Extended by ${minutes} minutes`, body: `${words(s)} · shown on the public timeline.` }),
  });
  const closeEarly = (s: ScopeRow) => act(s, {
    title: `Close ${s.scope === 'all' ? 'all voting' : s.label} early`, intro: "Closing can't be undone.",
    consequence: () => (s.scope === 'all' ? `All voting closes now. Ballots already open can still be sent for ${d.grace_minutes} minutes.` : `${s.label} voting closes for good today. Online voting stays open.`),
    confirmLabel: 'Close voting', destructive: true, reasonPlaceholder: 'e.g. The polling place had to be evacuated',
    run: ({ reason }) => closeVoting({ scope: s.scope, reason }),
    done: () => toast({ title: `${words(s)} closed`, body: 'Logged and shown on the public timeline.', tone: 'info' }),
  });

  const liveSpec = (kind: 'on' | 'off' | 'pause' | 'unpause'): ActionSpec => ({
    on: {
      title: 'Turn on the live tally', intro: 'The public page will show unofficial totals under shuffled labels. A second person has to approve.',
      consequence: () => 'This asks for a second approval. Nothing changes on the public page until someone else approves.', confirmLabel: 'Request live tally',
      reasonPlaceholder: 'e.g. The Commission voted to show the count', run: ({ reason }: { reason: string }) => setLiveTally({ on: true, reason }),
      done: () => toast({ title: 'Waiting for a second approver', body: `${d.live.approvers.join(', ')} can approve.`, tone: 'info' }),
    },
    off: {
      title: 'Turn off the live tally', intro: 'The public page goes back to turnout only. Turning it on again needs two people.',
      consequence: () => 'The unofficial count disappears from the public page now.', confirmLabel: 'Turn off', destructive: true,
      reasonPlaceholder: 'e.g. The Commission decided to stop', run: ({ reason }: { reason: string }) => setLiveTally({ on: false, reason }),
      done: () => toast({ title: 'Live tally is off', tone: 'info' }),
    },
    pause: {
      title: 'Pause the live tally', intro: 'The public page hides the count until you resume it. Voting is not affected.',
      consequence: () => 'The unofficial count is hidden from the public page until it is resumed.', confirmLabel: 'Pause live tally',
      reasonPlaceholder: 'e.g. Checking an update problem', run: ({ reason }: { reason: string }) => pauseLiveTally({ paused: true, reason }),
      done: () => toast({ title: 'Live tally paused', tone: 'info' }),
    },
    unpause: {
      title: 'Resume the live tally', intro: 'The public page shows the unofficial count again.',
      consequence: () => 'The unofficial count is public again.', confirmLabel: 'Resume live tally',
      reasonPlaceholder: 'e.g. The update problem is fixed', run: ({ reason }: { reason: string }) => pauseLiveTally({ paused: false, reason }),
      done: () => toast({ title: 'Live tally resumed' }),
    },
  }[kind]);

  const askReopen = () => setSpec({
    title: 'Reopen voting', intro: 'Start this only after reconciliation has passed. A second person has to approve.',
    consequence: () => 'This asks for a second approval. Voting stays closed until a different person approves.', confirmLabel: 'Request reopening',
    reasonPlaceholder: 'e.g. Reconciliation passed after the restore', run: ({ reason }) => requestReopen({ reason }),
    done: () => toast({ title: 'Waiting for a second approver', body: d.reopen?.approvers.length ? `${d.reopen.approvers.join(', ')} can approve.` : 'Nobody else can approve yet.', tone: 'info' }),
  });
  const reopen = d.reopen;
  const nobody = reopen && !reopen.approvers.length;
  const reopenTile = reopen && (
    <Tile data-testid="reopen" className="shadow-[inset_0_0_0_2px_var(--color-wait-fg)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={h2}>{reopen.can_approve ? 'Your approval is needed: reopen voting' : 'Reopen voting'}</h2>
        {reopen.request && <Pill tone="waiting">Waiting for a second approver</Pill>}
      </div>
      <p className="mt-2 text-[15px] text-ink-2">
        {reopen.request ? `${reopen.request.by_name} asked on ${fmtDateTime(reopen.request.at)}. Reason: ${reopen.request.reason}` : 'Two different people have to agree, after reconciliation has passed.'}
      </p>
      <p className="mt-1 text-[14px] text-ink-3">
        {nobody
          ? `Nobody else has the Control voting permission for the whole election, so ${reopen.request ? 'this cannot be approved yet' : 'a request started now cannot be approved yet'}.`
          : `${reopen.request ? 'Can approve' : 'Could approve a request'}: ${reopen.approvers.join(', ')}`}
        {reopen.request?.mine ? ' You started this, so someone else has to approve.' : ''}
      </p>
      {!d.can_control && <p className="mt-1 text-[14px] text-ink-3">Reopening needs the Control voting permission for the whole election.</p>}
      {!voting && <p className="mt-1 text-[14px] text-ink-3">Voting can only be reopened during the voting stage.</p>}
      {(reopen.can_start || reopen.can_approve || reopen.can_cancel) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          {reopen.can_start && <Button className="max-sm:w-full" onClick={askReopen}>Start reopening</Button>}
          {reopen.can_approve && <Button className="max-sm:w-full" onClick={() => setReopenOpen(true)}>Approve reopening</Button>}
          {reopen.can_cancel && <CancelRequest run={cancelReopenRequest} />}
        </div>
      )}
    </Tile>
  );

  const facts = (s: ScopeRow) => (s.state === 'closed' ? (s.closed_note ?? 'Closed') : `Closes ${fmtTime(s.closes_at)}`) + (s.extended_minutes > 0 ? ` · extended ${s.extended_minutes} min` : '');
  const pauseNote = (s: ScopeRow) => s.paused && (
    <p className="text-[14px] font-semibold text-wait-fg">{s.paused.inherited ? 'Paused with all voting' : `Paused since ${fmtTime(s.paused.since)} by ${s.paused.by_name}`}{s.paused.reason && !s.paused.inherited ? ` · ${s.paused.reason}` : ''}</p>
  );
  const actionable = (s: ScopeRow) => enabled && (s.state === 'open' || s.state === 'paused');
  const actions = (s: ScopeRow) => actionable(s) && (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {ownPause(s) && <Button size="md" className="max-sm:w-full" variant={primaryScope === s.scope ? 'primary' : 'tonal'} onClick={() => resume(s)} aria-label={`Resume ${s.label}`}>Resume</Button>}
      {s.state === 'open' && <Button size="md" variant="tonal" onClick={() => pause(s)} aria-label={`Pause ${s.label}`}>Pause</Button>}
      <Button size="md" variant="tonal" onClick={() => extend(s)} aria-label={`Extend ${s.label}`}>Extend</Button>
      <Button variant="text" className="ml-auto text-danger-fg!" onClick={() => closeEarly(s)} aria-label={`Close ${s.label} early`}>Close early</Button>
    </div>
  );

  // in recovery nothing is open, whatever the schedule says
  const stateWord = (s: ScopeRow) => (d.recovery && (s.state === 'open' || s.state === 'paused') ? <span className="shrink-0 text-[14px] font-bold text-ink-3">Closed for recovery</span> : (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 text-[14px] font-bold', s.state === 'paused' ? 'text-wait-fg' : s.state === 'open' ? 'text-ink' : 'text-ink-3')}>
      {s.state === 'paused' && <CirclePause className="size-4" aria-hidden />}{STATE_WORD[s.state]}
    </span>
  ));

  /** A college row stays closed up until chosen. Rows with nothing to do are plain text. */
  const collegeRow = (s: ScopeRow) => {
    const expandable = actionable(s);
    const isOpen = openScope === s.scope;
    const line = (
      <>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-bold text-ink">{s.label.replace(' on-site', '')}</span>
          <span className="tabular block text-[13px] text-ink-3">{facts(s)}</span>
        </span>
        {stateWord(s)}
      </>
    );
    return (
      <li key={s.scope} data-scope={s.scope}>
        {expandable
          ? <button type="button" aria-expanded={isOpen} onClick={() => setOpenScope(isOpen ? null : s.scope)} className="press flex min-h-14 w-full items-center gap-3 rounded-lg py-2 text-left">{line}<ChevronDown className={cn('size-5 shrink-0 text-green transition-transform', isOpen && 'rotate-180')} aria-hidden /></button>
          : <div className="flex min-h-14 items-center gap-3 py-2">{line}</div>}
        {expandable && isOpen && <div className="pb-3">{pauseNote(s)}{actions(s)}</div>}
        {!expandable && s.paused && <div className="pb-2">{pauseNote(s)}</div>}
      </li>
    );
  };

  const livePill: Record<VotingControl['live']['state'], { tone: PillTone; label: string }> = {
    off: { tone: 'closed', label: 'Off' }, pending: { tone: 'waiting', label: 'Waiting for a second approver' }, on: { tone: 'review', label: 'On · unofficial' }, paused: { tone: 'waiting', label: 'On · paused' },
  };
  const liveOpen = voting && !d.recovery && d.live.can_manage;
  const liveTile = (
    <Tile data-testid="live-tally" className={cn(canApproveLive && 'shadow-[inset_0_0_0_2px_var(--color-wait-fg)]')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={h2}>{canApproveLive ? 'Your approval is needed: live tally' : 'Live tally'}</h2>
        <Pill tone={livePill[d.live.state].tone}>{livePill[d.live.state].label}</Pill>
      </div>
      <p className="mt-2 text-[15px] text-ink-2">
        {d.live.state === 'off' && 'Off by default. The public page shows turnout only.'}
        {d.live.state === 'pending' && d.live.request && `${d.live.request.by_name} asked on ${fmtDateTime(d.live.request.at)}. Reason: ${d.live.request.reason}`}
        {d.live.state === 'on' && `The public page shows unofficial totals under shuffled labels, updated every 30 minutes${d.live.updated_at ? ` · last ${fmtTime(d.live.updated_at)}` : ''}.`}
        {d.live.state === 'paused' && 'The count is hidden from the public page. The switch stays on.'}
      </p>
      {d.live.state === 'pending' && (
        <p className="mt-1 text-[14px] text-ink-3">{d.live.approvers.length ? `Can approve: ${d.live.approvers.join(', ')}` : 'Nobody else has the Publish permission, so this cannot be approved yet.'}{d.live.request?.mine ? ' · you started this, so someone else has to approve' : ''}</p>
      )}
      {!d.live.can_manage && <p className="mt-1 text-[14px] text-ink-3">Changing the live tally needs the Publish permission.</p>}
      {d.live.can_manage && d.live.state === 'off' && !liveOpen && <p className="mt-1 text-[14px] text-ink-3">It can only be turned on while voting is open.</p>}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {d.live.state === 'off' && liveOpen && <Button variant="tonal" onClick={() => setSpec(liveSpec('on'))}>Turn on live tally</Button>}
        {canApproveLive && <Button className="max-sm:w-full" onClick={() => setApproveOpen(true)}>Approve live tally</Button>}
        {d.live.state === 'pending' && d.live.can_manage && <CancelRequest run={cancelLiveTallyRequest} />}
        {(d.live.state === 'on' || d.live.state === 'paused') && d.live.can_manage && !d.recovery && (<>
          <Button variant="tonal" onClick={() => setSpec(liveSpec(d.live.state === 'on' ? 'pause' : 'unpause'))}>{d.live.state === 'on' ? 'Pause live tally' : 'Resume live tally'}</Button>
          <Button variant="text" className="text-danger-fg!" onClick={() => setSpec(liveSpec('off'))}>Turn off</Button>
        </>)}
        <Button variant="text" to="/live" icon={<ExternalLink className="size-4" />}>View public page</Button>
      </div>
      <p className="mt-2 text-[13px] text-ink-3">No staff screen shows which label belongs to which candidate.</p>
    </Tile>
  );

  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <HeroTile bgIcon={<Vote />} className="p-5! md:p-6!">
        <h2 className="text-[24px] leading-7 font-extrabold tracking-[-0.03em] md:text-[30px] md:leading-9" aria-live="polite">{heroTitle}</h2>
        <p className="mt-1 text-[15px] text-white/90">
          {d.recovery ? 'All controls are off until reconciliation passes and two people reopen voting.'
            : !voting ? (d.state === 'not_open' ? `Opens ${fmtDateTime(d.opens_at)}.` : 'Nothing can be paused or extended any more.')
            : d.state === 'closed' ? `Closed at ${fmtTime(d.closes_at)}.`
            : <><Countdown to={d.closes_at} />, at {fmtTime(d.closes_at)}, then {d.grace_minutes}-minute grace.</>}
        </p>
        {voting && d.turnout && <p className="tabular mt-1 text-[14px] text-white/80">{fmtNumber(d.turnout.voted)} students have voted ({pct(d.turnout.voted, d.turnout.eligible)}).</p>}
      </HeroTile>

      {reopenTile}

      {!d.can_control && !d.recovery && <Callout tone="info" title="You can look, but not control voting">Pausing, extending and closing need the Control voting permission for the whole election.</Callout>}
      {d.state === 'not_open' && !voting && <p className="text-[15px] text-ink-2">Controls appear when voting opens. <Link to="/console/voting/readiness" className="font-bold text-green underline underline-offset-2">Check readiness</Link></p>}

      <div className="grid gap-3 md:gap-4 xl:grid-cols-12 xl:items-start">
        <div className="flex min-w-0 flex-col gap-3 md:gap-4 xl:col-span-7">
          {canApproveLive && liveTile}
          {pausedColleges.length > 0 && (
            <Tile aria-labelledby="attention" className="shadow-[inset_0_0_0_2px_var(--color-wait-fg)]">
              <h2 id="attention" className={cn(h2, 'flex items-center gap-2')}><CircleAlert className="size-5 text-wait-fg" aria-hidden />Paused: needs attention</h2>
              <ul className="divide-y divide-hairline">
                {pausedColleges.map((s) => (
                  <li key={s.scope} data-scope={s.scope} className="pt-3 [&:not(:last-child)]:pb-3">
                    <p className="flex flex-wrap items-center justify-between gap-2"><span className="text-[17px] font-bold text-ink">{s.label}</span>{stateWord(s)}</p>
                    {pauseNote(s)}
                    <p className="tabular text-[13px] text-ink-3">{facts(s)}</p>
                    {actions(s)}
                  </li>
                ))}
              </ul>
            </Tile>
          )}

          <Tile data-scope={all.scope}>
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className={h2}>All voting</h2>{stateWord(all)}</div>
            <p className="text-[14px] text-ink-3">Online and every polling place. <span className="tabular">{facts(all)}.</span></p>
            {pauseNote(all)}
            {actions(all)}
          </Tile>

          {otherColleges.length > 0 && (
            <Tile>
              <h2 className={h2}>On-site voting by college</h2>
              <p className="tabular text-[14px] text-ink-3">{d.recovery ? 0 : openCount} of {colleges.length} open{enabled ? '. Choose a college to pause or extend it.' : ''}</p>
              <ul className="mt-1 divide-y divide-hairline">{otherColleges.map(collegeRow)}</ul>
            </Tile>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-3 md:gap-4 xl:col-span-5">
          {!canApproveLive && liveTile}
          <Reports d={d} />
        </div>
      </div>

      {spec && <ReasonedAction spec={spec} onClose={() => setSpec(null)} />}
      <ConfirmDialog open={reopenOpen} onClose={closeReopen} sensitive title="Approve reopening voting?" confirmLabel="Approve and reopen"
        body="Recovery mode ends and voting follows its schedule again. This appears on the public timeline."
        onConfirm={async () => { const r = await approveReopen(); if (!r.ok) return r.error.message; toast({ title: 'Voting is reopened', body: 'Approved by two people. Extend the window if time was lost.' }); return true; }} />
      <ConfirmDialog open={approveOpen} onClose={closeApprove} sensitive title="Approve the live tally?" confirmLabel="Approve and switch on"
        body="The public page will show unofficial totals under shuffled labels, marked as not certified."
        onConfirm={async () => { const r = await setLiveTally({ on: true }); if (!r.ok) return r.error.message; toast({ title: 'Live tally is on', body: 'Approved by two people.' }); return true; }} />
    </div>
  );
}

const SHOWN = 3;

/** Reports and the log of today's changes: one region, facts as rows. */
function Reports({ d }: { d: VotingControl }) {
  const [more, setMore] = useState(false);
  const link = 'inline-flex min-h-11 items-center rounded-lg text-[15px] font-bold text-green underline-offset-4 hover:underline';
  const h3 = 'text-[15px] font-bold text-ink';
  return (
    <Tile>
      <h2 className={h2}>Reports and changes</h2>
      <div className="divide-y divide-hairline">
        <div className="py-3">
          <h3 className={h3}>Zero report</h3>
          <p className="text-[14px] text-ink-3">{d.zero_report ? `Signed ${fmtTime(d.zero_report.at)} · ${d.zero_report.by_name}` : 'Published when voting opens: the ballot box starts empty.'}</p>
          {d.zero_report && <p className="text-[14px] text-ink-3">{d.zero_report.text}</p>}
        </div>
        <div className="py-3">
          <h3 className={h3}>Closing report</h3>
          <p className="tabular text-[14px] text-ink-3">{d.closing_report ? `Published ${fmtTime(d.closing_report.at)}. ${d.closing_report.text}` : `Ready after voting closes and the ${d.grace_minutes}-minute grace ends: voters compared with ballots.`}</p>
        </div>
        <div className="py-3">
          <h3 className={h3}>Today's changes</h3>
          {d.history.length ? (
            <>
              <ul>
                {(more ? d.history : d.history.slice(0, SHOWN)).map((h) => (
                  <li key={h.id} className="flex gap-3 py-1.5">
                    <span className="tabular w-[68px] shrink-0 text-[13px] font-bold text-ink">{fmtTime(h.at)}</span>
                    <span className="min-w-0"><span className="block text-[14px] font-semibold text-ink-2">{h.text}</span>{h.reason && <span className="block text-[13px] text-ink-3">{h.reason}</span>}</span>
                  </li>
                ))}
              </ul>
              {d.history.length > SHOWN && <Button variant="text" aria-expanded={more} onClick={() => setMore((m) => !m)}>{more ? 'Show fewer' : `Show all ${d.history.length}`}</Button>}
            </>
          ) : <p className="text-[14px] text-ink-3">No pauses, extensions or early closing so far.</p>}
        </div>
        <div className="flex flex-wrap gap-x-5 pt-1">
          <Link to="/status" className={link}>Public timeline</Link>
          {d.can_audit && <Link to="/console/records/audit" className={link}>Audit log</Link>}
        </div>
      </div>
    </Tile>
  );
}

function CancelRequest({ run: cancel }: { run: typeof cancelLiveTallyRequest }) {
  const toast = useToast();
  const [run, busy] = useAction(cancel);
  return <Button variant="secondary" className="bg-field!" loading={busy} loadingText="Cancelling…" onClick={async () => { const r = await run(); toast(r.ok ? { title: 'Request cancelled', tone: 'info' } : { title: r.error.message, tone: 'error' }); }}>Cancel request</Button>;
}

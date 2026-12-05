// Reusable ballot pieces for the online flow (STU-06–08), the practice ballot (PUB-22),
// the polling kiosk (POL-04) and the staff ballot preview (VOT-02).
// mode: 'online' | 'practice' | 'kiosk' (larger text and targets) | 'preview' (read-only).
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, CircleAlert, CircleDashed, Clock, Lock } from 'lucide-react';
import { Button, Callout, Spinner } from '@/components/ui';
import { Dialog, ConfirmDialog } from '../Dialog';
import { cn, fmtTime } from '@/lib/format';
import { useNow } from '@/mock/api/shared';
import type { Result } from '@/mock/core';
import { AnswerChoice, BlankChoice, CandidateChoice } from './BallotChoices';
import { BLANK, type Selections } from './memory';
import type { BallotElectionInfo, BallotEntry, BallotMode } from './ballot.types';

export const PRACTICE_LABEL = 'PRACTICE · not counted';

/** "PRACTICE · not counted" strip. Shown on every practice step. */
export function PracticeBadge({ className }: { className?: string }) {
  return <p className={cn('w-full rounded-input bg-wait-bg px-3 py-2 text-center text-[0.875rem] font-extrabold text-wait-fg', className)}>{PRACTICE_LABEL}</p>;
}

function SegmentBar({ index, total, large }: { index: number; total: number; large?: boolean }) {
  return (
    <div className="flex gap-1" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={index + 1} aria-label={`Position ${index + 1} of ${total}`}>
      {Array.from({ length: total }, (_, i) => <span key={i} className={cn('flex-1 rounded-full', large ? 'h-2' : 'h-1.5', i <= index ? 'bg-green' : 'bg-ink-4/35')} />)}
    </div>
  );
}

export const isBlank = (v: string[] | undefined) => !v || v.length === 0 || v[0] === BLANK;

/** Bar shown 15 and 5 minutes before the voting window closes, and during the grace period when `graceMinutes` is given. */
export function ClosingBanner({ closesAt, graceMinutes, className }: { closesAt: string; graceMinutes?: number; className?: string }) {
  const now = useNow(1000);
  const left = Date.parse(closesAt) - now.getTime();
  const graceEnd = Date.parse(closesAt) + (graceMinutes ?? 0) * 60_000;
  if (left <= 0 && now.getTime() < graceEnd) return (
    <Callout tone="error" className={className} icon={<Clock />} title="Voting has closed">
      You can still submit this ballot until {fmtTime(new Date(graceEnd).toISOString())}.
    </Callout>
  );
  if (left <= 0 || left > 15 * 60_000) return null;
  const mins = Math.ceil(left / 60_000);
  const urgent = left <= 5 * 60_000;
  return (
    <Callout tone={urgent ? 'error' : 'warning'} className={className} icon={<Clock />}
      title={urgent ? `Voting closes in ${mins} ${mins === 1 ? 'minute' : 'minutes'}` : `Voting closes in about ${mins} minutes`}>
      Voting closes at {fmtTime(closesAt)}. {urgent ? 'Submit your ballot now.' : 'Finish and submit your ballot before then.'}
    </Callout>
  );
}

/** Where you are: election, which ballot or step, and the way out. */
function BallotHeader({ election, context, action, large }: { election: BallotElectionInfo; context?: ReactNode; action?: ReactNode; large?: boolean }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <p className={cn('min-w-0 font-semibold text-ink-3-grey', large ? 'text-[1.125rem]' : 'text-[0.875rem] leading-5')}>
        <span className="block text-ink-2">{election.name}</span>
        {context && <span className="block font-medium">{context}</span>}
      </p>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

const title = (large: boolean) => cn('font-extrabold tracking-[-0.035em] text-ink outline-none', large ? 'text-[2.75rem] leading-[3rem]' : 'text-[1.875rem] leading-[2.125rem]');

// ───────────── One position ─────────────
export interface PositionStepProps {
  mode: BallotMode;
  election: BallotElectionInfo;
  entry: BallotEntry;
  /** 0-based */
  index: number;
  total: number;
  value: string[] | undefined;
  onChange: (value: string[]) => void;
  onBack: () => void;
  onNext: () => void;
  /** e.g. "Back to review" when the voter came from Review */
  nextLabel?: string;
  /** extra content under the title, e.g. a closing banner */
  banner?: ReactNode;
  /** e.g. "Ballot 1 of 2" */
  context?: ReactNode;
  /** e.g. the Exit button */
  headerAction?: ReactNode;
  /** hide Back when the next button already goes back (coming from Review) */
  hideBack?: boolean;
}

export function PositionStep({ mode, election, entry, index, total, value, onChange, onBack, onNext, nextLabel, banner, context, headerAction, hideBack }: PositionStepProps) {
  const { position, candidates } = entry;
  const large = mode === 'kiosk';
  const readOnly = mode === 'preview';
  const isQuestion = position.kind === 'question';
  const seats = position.seats;
  const multi = !isQuestion && seats > 1;
  const chosen = (value ?? []).filter((v) => v !== BLANK);
  const blankSel = value?.[0] === BLANK;
  const full = multi && chosen.length >= seats;
  /** the voter has made up their mind: a choice, or an explicit blank */
  const decided = !!value && value.length > 0;
  const [note, setNote] = useState('');
  const [sheet, setSheet] = useState<BallotEntry['candidates'][number] | null>(null);
  const last = index === total - 1;

  const toggle = (id: string) => {
    if (readOnly) return;
    setNote('');
    // Choose one: tapping another name switches to it, like any radio button.
    if (!multi) { onChange(chosen[0] === id ? [] : [id]); return; }
    if (chosen.includes(id)) { onChange(chosen.filter((c) => c !== id)); return; }
    if (full) { setNote('Unselect one to choose another.'); return; }
    onChange([...chosen, id]);
  };
  const toggleBlank = () => { if (!readOnly) { onChange(blankSel ? [] : [BLANK]); setNote(''); } };
  const skipOrNext = () => { if (!readOnly && isBlank(value)) onChange([BLANK]); onNext(); };
  const label = nextLabel ?? (!decided && !readOnly ? 'Skip · leave blank' : last ? 'Review my ballot' : 'Next');
  const quiet = !decided && !nextLabel && !readOnly;

  const names = chosen.map((id) => (isQuestion ? (id === 'yes' ? 'Yes' : 'No') : candidates.find((c) => c.id === id)?.name ?? id));
  const status = note || (blankSel ? 'Left blank. You can change this.'
    : multi ? `${chosen.length} of ${seats} chosen${full ? '. Unselect one to change.' : ''}`
      : names.length ? `${isQuestion ? 'Your answer' : 'Your choice'}: ${names[0]}` : 'Nothing chosen yet');

  /** arrow keys move between the choices; Space or Enter picks, so nothing is chosen by accident */
  const arrows = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const all = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[data-choice]'));
    const at = all.indexOf(e.target as HTMLElement);
    if (at < 0) return;
    e.preventDefault();
    all[(at + step + all.length) % all.length].focus();
  };

  return (
    <div className={cn('mx-auto flex w-full flex-col gap-4', large ? 'max-w-[900px] gap-5' : 'max-w-[640px]')} data-mode={mode}>
      {mode === 'practice' && <PracticeBadge />}
      <BallotHeader election={election} context={context} large={large}
        action={mode === 'preview' ? <span className="text-[0.8125rem] font-semibold text-ink-3-grey">Preview · read only</span> : headerAction} />
      <SegmentBar index={index} total={total} large={large} />
      {banner}
      <div>
        <p className={cn('tabular font-semibold text-ink-3-grey', large ? 'text-[1.125rem]' : 'text-[0.875rem]')}>Position {index + 1} of {total}</p>
        <h1 tabIndex={-1} className={title(large)}>{position.name}</h1>
        {isQuestion
          ? <p className={cn('mt-2 text-ink-2', large ? 'text-[1.375rem]' : 'text-[1.0625rem]')}>{position.question_text}</p>
          : <p className={cn('mt-1 font-semibold text-ink-2', large ? 'text-[1.25rem]' : 'text-[1rem]')}>{seats === 1 ? 'Vote for 1' : `Vote for up to ${seats}`}</p>}
      </div>

      <div role={multi ? 'group' : 'radiogroup'} aria-label={position.name} onKeyDown={arrows} className={cn('flex flex-col', large ? 'gap-4' : 'gap-3', readOnly && 'pointer-events-none')}>
        {isQuestion ? (
          <>
            <AnswerChoice label="Yes" selected={chosen[0] === 'yes'} onToggle={() => toggle('yes')} large={large} />
            <AnswerChoice label="No" selected={chosen[0] === 'no'} onToggle={() => toggle('no')} large={large} />
          </>
        ) : candidates.map((c) => (
          <CandidateChoice key={c.id} candidate={c} selected={chosen.includes(c.id)} locked={full} multi={multi} large={large}
            onToggle={() => toggle(c.id)} onPlatform={readOnly ? undefined : () => setSheet(c)} />
        ))}
        <BlankChoice selected={blankSel} onToggle={toggleBlank} multi={multi} large={large} question={isQuestion} />
      </div>

      {/* What you chose and the way forward stay in view, however long the list is. */}
      <div className={cn('flex flex-col gap-2 pt-3', !readOnly && 'sticky bottom-0 z-20 -mx-4 border-t border-ink-4/30 bg-canvas px-4 pb-[max(12px,env(safe-area-inset-bottom))]')}>
        {!readOnly && <p aria-live="polite" className={cn('tabular text-center font-semibold', large ? 'text-[1.125rem]' : 'text-[0.875rem]', note ? 'text-wait-fg' : 'text-ink-2')}>{status}</p>}
        <div className="flex flex-wrap-reverse items-center gap-x-3 gap-y-2">
          {!hideBack && <Button variant="secondary" size="lg" className={cn('shrink-0', large && 'border-2 border-[#8E8E93]')} onClick={onBack}>Back</Button>}
          <Button variant={quiet ? 'secondary' : 'primary'} size="lg" className={cn('grow basis-44', quiet && large && 'border-2 border-[#8E8E93]')} onClick={skipOrNext} arrow>{label}</Button>
        </div>
      </div>

      <Dialog open={!!sheet} onClose={() => setSheet(null)} title={sheet ? `${sheet.name}'s platform` : ''}
        footer={<Button variant="tonal" onClick={() => setSheet(null)}>Back to the ballot</Button>}>
        {sheet && (<>
          <p className="mb-3 text-ink-3">{sheet.party_name}</p>
          <ul className="list-disc space-y-1.5 pl-5">{sheet.platform_points.map((p) => <li key={p}>{p}</li>)}</ul>
          {sheet.bio && <p className="mt-3 text-ink-3">{sheet.bio}</p>}
        </>)}
      </Dialog>
    </div>
  );
}

// ───────────── Review ─────────────
export interface ReviewListProps {
  mode: BallotMode;
  election: BallotElectionInfo;
  entries: BallotEntry[];
  selections: Selections;
  /** Change link for position i (0-based) */
  onChange: (index: number) => void;
  /** opens the confirm dialog (parent owns it so it can submit) */
  onSubmit?: () => void;
  onBack?: () => void;
  submitLabel?: string;
  context?: ReactNode;
  headerAction?: ReactNode;
  banner?: ReactNode;
}
export function ReviewList({ mode, election, entries, selections, onChange, onSubmit, onBack, submitLabel, context, headerAction, banner }: ReviewListProps) {
  const large = mode === 'kiosk';
  const blanks = entries.filter((e) => isBlank(selections[e.position.id])).length;
  const names = (e: BallotEntry): string[] => {
    const v = (selections[e.position.id] ?? []).filter((x) => x !== BLANK);
    if (e.position.kind === 'question') return v.map((x) => (x === 'yes' ? 'Yes' : 'No'));
    return v.map((id) => e.candidates.find((c) => c.id === id)?.name ?? id);
  };
  return (
    <div className={cn('mx-auto flex w-full flex-col gap-4', large ? 'max-w-[900px]' : 'max-w-[640px]')}>
      {mode === 'practice' && <PracticeBadge />}
      <BallotHeader election={election} context={context ?? 'Last step: check, then submit'} action={headerAction} large={large} />
      {banner}
      <div>
        <h1 tabIndex={-1} className={title(large)}>Review your ballot</h1>
        <p className={cn('mt-1 text-ink-2', large ? 'text-[1.1875rem]' : 'text-[0.9375rem]')}>Nothing is sent until you press Submit.</p>
      </div>
      {blanks > 0 && (
        <Callout tone="warning" title={`You left ${blanks} ${blanks === 1 ? 'position' : 'positions'} blank.`}>You can still change this.</Callout>
      )}
      <ul className="overflow-hidden rounded-tile bg-tile">
        {entries.map((e, i) => {
          const n = names(e);
          const more = e.position.kind === 'race' && e.position.seats > 1 && n.length > 0 ? Math.min(e.position.seats, e.candidates.length) - n.length : 0;
          return (
            <li key={e.position.id} className={cn('flex items-center justify-between gap-3 px-4 py-2.5 md:px-5', i > 0 && 'border-t border-hairline')}>
              <div className="min-w-0">
                <h2 className={cn('font-medium text-ink-3', large ? 'text-[1.0625rem]' : 'text-[0.8125rem] leading-[1.125rem]')}>{e.position.name}</h2>
                {n.length ? n.map((x) => <p key={x} className={cn('font-bold break-words text-ink', large ? 'text-[1.375rem]' : 'text-[1.0625rem] leading-[1.375rem]')}>{x}</p>)
                  : <p className={cn('flex items-center gap-1.5 font-bold text-wait-fg', large ? 'text-[1.375rem]' : 'text-[1rem] leading-[1.375rem]')}><CircleDashed className="size-4 shrink-0" aria-hidden />Left blank</p>}
                {more > 0 && <p className={cn('text-wait-fg', large ? 'text-[1rem]' : 'text-[0.8125rem]')}>You can choose {more} more.</p>}
              </div>
              {mode !== 'preview' && <button type="button" onClick={() => onChange(i)} className={cn('press min-h-11 min-w-11 shrink-0 rounded-lg font-bold text-green underline-offset-4 hover:underline', large ? 'text-[1.25rem]' : 'text-[0.9375rem]')} aria-label={`Change ${e.position.name}`}>Change</button>}
            </li>
          );
        })}
      </ul>
      <p className={cn('flex items-start gap-2 text-ink-2', large ? 'text-[1.0625rem]' : 'text-[0.875rem]')}><Lock className="mt-0.5 size-4 shrink-0 text-green" aria-hidden />You can't change your ballot after you submit it. Your choices are secret and are never shown again.</p>
      {mode !== 'preview' && (
        <div className="flex flex-wrap-reverse items-center gap-x-3 gap-y-2">
          {onBack && <Button variant="secondary" size="lg" className={cn('shrink-0', large && 'border-2 border-[#8E8E93]')} onClick={onBack}>Back</Button>}
          <Button variant="primary" size="lg" className="grow basis-44" onClick={onSubmit}>{submitLabel ?? 'Submit my ballot'}</Button>
        </div>
      )}
    </div>
  );
}

/** "Submit your SSC ballot? You can't change it after this." */
export function ConfirmSubmitDialog({ open, onClose, onConfirm, election, mode, summary }: {
  open: boolean; onClose: () => void; election: BallotElectionInfo; mode?: BallotMode;
  onConfirm: () => Promise<boolean | string> | boolean | string;
  /** what is about to be sent, e.g. "7 positions chosen, 1 left blank." */
  summary?: ReactNode;
}) {
  return (
    <ConfirmDialog open={open} onClose={onClose} onConfirm={onConfirm}
      title={`Submit your ${election.short_name} ballot?`} body="You can't change it after this."
      confirmLabel="Submit my ballot" confirmingLabel="Submitting…" cancelLabel="Go back">
      {summary && <p className="mt-2 font-bold text-ink">{summary}</p>}
      {mode === 'practice' && <p className="mt-2 text-[0.8125rem] text-ink-3">This is a practice ballot. Nothing is counted or saved.</p>}
    </ConfirmDialog>
  );
}

// ───────────── Checking / recorded ─────────────
export type SubmissionViewState = 'checking' | 'recorded' | 'not_recorded' | 'unconfirmed';
export function SubmissionView({ mode, state, electionName, reference, recordedAt, onCheckAgain, checkingAgain, onSubmitAgain, resubmitting, action, practiceNote, secondary }: {
  mode: BallotMode; state: SubmissionViewState; electionName: string; reference?: string; recordedAt?: string;
  onCheckAgain?: () => void; checkingAgain?: boolean; onSubmitAgain?: () => void; resubmitting?: boolean;
  /** shown when recorded: Next ballot / Finish */
  action?: ReactNode; practiceNote?: boolean;
  /** quieter ways to recover, shown when not recorded or unconfirmed */
  secondary?: ReactNode;
}) {
  const large = mode === 'kiosk';
  const head = title(large);
  const body = cn('text-ink-2', large ? 'text-[1.25rem] leading-7' : 'text-[1rem] leading-6');
  const which = mode === 'practice' ? 'Practice ballot' : `${electionName === 'your' ? 'Your' : electionName} ballot`;
  return (
    <div className={cn('mx-auto flex w-full flex-col gap-4 rounded-tile bg-tile p-6 md:p-8', large ? 'max-w-[900px]' : 'max-w-[560px]')} aria-live="polite">
      {mode === 'practice' && <PracticeBadge />}
      {state === 'checking' && (<>
        <Spinner className="size-10 text-green" label="Checking your vote" />
        <div><p className="text-[0.875rem] font-semibold text-ink-3">{which}</p><h1 tabIndex={-1} className={head}>Checking your vote…</h1></div>
        <p className={body}>{mode === 'practice' ? 'On voting day, we check here that your ballot was saved. Please keep the page open.' : "Keep this page open. If the connection drops we'll check again. You can't vote twice."}</p>
      </>)}
      {state === 'unconfirmed' && (<>
        <Clock className="size-10 text-wait-fg" aria-hidden />
        <div><p className="text-[0.875rem] font-semibold text-ink-3">{which}</p><h1 tabIndex={-1} className={head}>We couldn't confirm yet. Don't submit again.</h1></div>
        <p className={body}>Your ballot may already be saved. Check again in a moment. If it still isn't confirmed, ask a poll officer or visit your college desk.</p>
        <Button variant="primary" size="lg" onClick={onCheckAgain} loading={checkingAgain} loadingText="Checking…">Check again</Button>
        {secondary}
      </>)}
      {state === 'not_recorded' && (<>
        <CircleAlert className="size-10 text-danger" aria-hidden />
        <div><p className="text-[0.875rem] font-semibold text-ink-3">{which}</p><h1 tabIndex={-1} className={head}>Your vote was not recorded</h1></div>
        <p className={body}>Nothing was saved. Your choices are still here, so you can submit again.</p>
        <Button variant="primary" size="lg" onClick={onSubmitAgain} loading={resubmitting} loadingText="Submitting…">Submit again</Button>
        {secondary}
      </>)}
      {state === 'recorded' && (<>
        <Check className="size-10 text-green" strokeWidth={2.6} aria-hidden />
        <div><p className="text-[0.875rem] font-semibold text-ink-3">{which}</p><h1 tabIndex={-1} className={head}>{practiceNote ? 'Practice complete' : 'Your vote was recorded'}</h1></div>
        {practiceNote ? (
          <p className={body}>That's how voting works. Nothing from this practice was counted or saved. Voting day is Apr 29, 8:00 AM to 5:00 PM.</p>
        ) : (<>
          <dl className="divide-y divide-ink-4/25 border-y border-ink-4/25">
            <div className="py-3"><dt className="text-[0.875rem] text-ink-3">Reference</dt><dd className={cn('tabular font-extrabold tracking-[0.04em] text-ink', large ? 'text-[2.5rem] leading-[2.875rem]' : 'text-[1.875rem] leading-9')}>{reference}</dd><dd className={cn('text-ink-3', large ? 'text-[1.0625rem]' : 'text-[0.8125rem]')}>Proves you voted. It doesn't show your choices.</dd></div>
            <div className="flex items-baseline justify-between gap-3 py-3"><dt className="text-[0.875rem] text-ink-3">Recorded at</dt><dd className={cn('tabular font-bold text-ink', large ? 'text-[1.375rem]' : 'text-[1.0625rem]')}>{recordedAt ? fmtTime(recordedAt) : ''}</dd></div>
          </dl>
          <p className={body}>Your choices are secret and are not shown here.</p>
        </>)}
        {action}
      </>)}
    </div>
  );
}

/** Polls the status endpoint every 3 s (first look after 1.5 s) for up to 60 s, then reports "unconfirmed". */
export function useSubmissionPolling(submissionId: string | null, check: (id: string) => Promise<Result<{ state: 'checking' | 'recorded' | 'not_recorded'; reference?: string; recorded_at?: string }>>, opts: { timeoutMs?: number } = {}) {
  const timeoutMs = opts.timeoutMs ?? 60_000;
  const [view, setView] = useState<{ state: SubmissionViewState; reference?: string; recorded_at?: string }>({ state: 'checking' });
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0);
  const started = useRef(Date.now());
  const checkRef = useRef(check); checkRef.current = check;

  useEffect(() => {
    if (!submissionId) return;
    started.current = Date.now();
    setView({ state: 'checking' });
    let stop = false; let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const r = await checkRef.current(submissionId);
      if (stop) return;
      if (r.ok && r.data.state === 'recorded') { setView({ state: 'recorded', reference: r.data.reference, recorded_at: r.data.recorded_at }); return; }
      if (r.ok && r.data.state === 'not_recorded') { setView({ state: 'not_recorded' }); return; }
      if (Date.now() - started.current >= timeoutMs) { setView({ state: 'unconfirmed' }); return; }
      timer = setTimeout(tick, 3000);
    };
    timer = setTimeout(tick, 1500);
    return () => { stop = true; clearTimeout(timer); };
  }, [submissionId, round, timeoutMs]);

  const checkAgain = useCallback(async () => {
    if (!submissionId) return;
    setBusy(true);
    const r = await checkRef.current(submissionId);
    setBusy(false);
    if (r.ok && r.data.state === 'recorded') setView({ state: 'recorded', reference: r.data.reference, recorded_at: r.data.recorded_at });
    else if (r.ok && r.data.state === 'not_recorded') setView({ state: 'not_recorded' });
    else setView({ state: 'unconfirmed' });
  }, [submissionId]);
  const restart = useCallback(() => setRound((n) => n + 1), []);
  return { ...view, checkAgain, checkingAgain: busy, restart };
}

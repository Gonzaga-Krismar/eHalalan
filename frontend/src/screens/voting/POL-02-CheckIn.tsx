// POL-02 · Check-in · /polling · P1
// Purpose: let walk-in voters vote without exposing anyone's choices (DEC-32, AUD-07).
// Permission: polling officer (or Voting · View in a college scope). Student IDs are masked; every look-up is logged.
// Layout: one step at a time (find, check, give the code); the polling place's other facts sit beside or below.
// API: getOfficerBoard, lookupVoter, getOnsiteCode, issueOnsiteCode, cancelOnsiteCode, handToVoter, officerDesk.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Ban, Check, ChevronDown, CircleAlert, EyeOff, Maximize2, ScanLine, Search } from 'lucide-react';
import { Avatar, Button, Callout, HeroTile, ListRow, PageHeader, RadioGroup, SkeletonTile, Switch, TextField, Tile } from '@/components/ui';
import { Dialog, ErrorState, useToast } from '@/components/patterns';
import { useStable } from '@/components/patterns/voting/ReasonedAction';
import { useLockRedirect } from '@/components/patterns/voting/useLockRedirect';
import { useApi } from '@/lib/useApi';
import { navigate } from '@/lib/router';
import { cn, fmtCountdown, fmtTime } from '@/lib/format';
import {
  cancelOnsiteCode, getOfficerBoard, getOnsiteCode, handToVoter, issueOnsiteCode, lookupVoter, officerDesk, useNow, useScenario, yearLabel,
  type ApiErrorBody, type OfficerBoard, type OnsiteCodeView, type VoterLookup,
} from '@/mock/api';

const SHOW_MS = 20_000;

export default function CheckIn() {
  const board = useApi(() => getOfficerBoard(), []);
  const locked = useLockRedirect(board);
  const d = board.data;
  return (
    <div data-screen="POL-02">
      <PageHeader eyebrow={d ? `${d.place.replace(' lobby', '')} polling place · Officer ${d.officer_name}` : 'Polling place'} title="On-site check-in"
        sub={d && <VotingLine d={d} />} />
      {locked ? <p className="text-ink-3">The screen is locked.</p>
        : board.status === 'error' && !d ? <ErrorState error={board.error} onRetry={board.reload} />
        : !d ? <div className="grid gap-3"><SkeletonTile /><SkeletonTile lines={4} /></div>
        : <Desk d={d} />}
    </div>
  );
}

/** Filled dot = going on now, hollow = not. The words carry the meaning. */
function Dot({ on, warn }: { on?: boolean; warn?: boolean }) {
  return <span aria-hidden className={cn('inline-block size-2.5 shrink-0 rounded-full', warn ? 'bg-wait-fg' : on ? 'bg-green' : 'border-2 border-ink-4')} />;
}

function VotingLine({ d }: { d: OfficerBoard }) {
  const text = d.voting === 'open' ? `On-site voting is open until ${fmtTime(d.closes_at)}.`
    : d.voting === 'paused' ? 'On-site voting is paused.'
    : d.voting === 'closed' ? 'On-site voting has closed.'
    : `Voting is not open yet. It opens ${fmtTime(d.opens_at)} on voting day.`;
  return <span className="inline-flex items-center gap-2 font-semibold text-ink-2"><Dot on={d.voting === 'open'} warn={d.voting === 'paused'} />{text}</span>;
}

function StepHead({ step, title }: { step: 1 | 2 | 3; title: string }) {
  return (
    <div className="mb-4">
      {/* Own bar: unfilled steps must stay dim in dark mode too. */}
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step} aria-label={`Step ${step} of 3: ${title}`}>
          {[1, 2, 3].map((n) => <span key={n} className={cn('h-1.5 flex-1 rounded-full', n <= step ? 'bg-green' : 'bg-ink-4/35')} />)}
        </div>
        <span className="tabular text-[13px] font-semibold whitespace-nowrap text-ink-3">Step {step} of 3</span>
      </div>
      <h2 className="mt-3 text-[26px] leading-8 font-extrabold tracking-[-0.03em] text-ink">{title}</h2>
    </div>
  );
}

function useHandOver() {
  const toast = useToast();
  return async () => { const r = await handToVoter(); if (r.ok) navigate('/kiosk'); else toast({ title: r.error.message, tone: 'error' }); };
}

function Desk({ d }: { d: OfficerBoard }) {
  const toast = useToast();
  const handOver = useHandOver();
  const [input, setInput] = useState('');
  const [found, setFound] = useState<VoterLookup | null>(officerDesk.get);
  const [error, setError] = useState<ApiErrorBody | null>(null);
  const [busy, setBusy] = useState(false);
  const [assisted, setAssisted] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [scan, setScan] = useState(false);
  const [photo, setPhoto] = useState(false);
  const closeScan = useStable(() => setScan(false));
  const closePhoto = useStable(() => setPhoto(false));
  const campusDown = useScenario('campus_down');
  const lastId = useRef('');
  const focusSearch = useRef(false);
  const sid = found?.student_id ?? '';
  const code = useApi(async () => (sid ? getOnsiteCode({ student_id: sid }) : { ok: true as const, data: null }), [sid]);
  const view = sid ? code.data ?? null : null;
  const canCode = found?.result === 'eligible' || found?.result === 'registered_online';
  const activeCode = view?.status === 'active';
  const used = view?.status === 'used';
  useEffect(() => { if (!found && focusSearch.current) { focusSearch.current = false; document.getElementById('checkin-id')?.focus(); } }, [found]);

  const show = (r: VoterLookup | null) => { officerDesk.set(r); setFound(r); };
  const run = async (id: string) => {
    if (!id.trim()) { setError({ status: 422, code: 'bad_id', message: 'Type or scan a student ID.' }); return; }
    lastId.current = id; setBusy(true); setError(null); show(null); setAssisted(false); setFresh(null);
    const r = await lookupVoter({ student_id: id });
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    setInput(''); show(r.data);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); run(input); };
  const give = async () => {
    if (!found) return;
    setIssuing(true);
    const r = await issueOnsiteCode({ student_id: found.student_id, assisted });
    setIssuing(false);
    if (!r.ok) { toast({ title: 'No code given', body: r.error.message, tone: 'error' }); return; }
    setFresh(r.data.code);
    code.reload();
  };
  const next = () => { focusSearch.current = true; show(null); setInput(''); setError(null); setFresh(null); };

  const idError = error && error.code === 'bad_id' ? error.message : null;

  return (
    <div className="grid gap-4 md:grid-cols-12">
      <div className="flex min-w-0 flex-col gap-3 md:col-span-7 lg:col-span-8">
        {d.paused && <Callout tone="warning" title={`On-site voting is paused here since ${fmtTime(d.paused.since)}`}>{d.paused.reason ? `${d.paused.reason.replace(/\.$/, '')}. ` : ''}No codes can be issued until ELECOM resumes. Online voting is not affected.</Callout>}
        {campusDown && !error && <Callout tone="warning" title="Campus network is down">Look-ups will fail until it's back. Report it so ELECOM can pause on-site voting.</Callout>}

        {!found && (
          <Tile as="section">
            <StepHead step={1} title="Find the student" />
            <form onSubmit={submit} noValidate className="flex flex-col gap-3">
              <TextField id="checkin-id" label="Student ID" placeholder="00-0-00000" inputMode="numeric" autoComplete="off" value={input} onChange={(e) => { setInput(e.target.value); setError(null); }}
                error={idError} helper="The number on their CMU ID." className="tabular h-16! text-[24px]! font-bold" />
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button type="submit" size="lg" className="sm:min-w-[220px]" icon={<Search className="size-[18px]" />} loading={busy} loadingText="Looking up…">Look up</Button>
                <Button size="lg" variant="secondary" className="bg-field!" icon={<ScanLine className="size-[18px]" />} onClick={() => setScan(true)}>Scan QR</Button>
              </div>
            </form>
            {error && !idError && (
              <Callout tone="error" className="mt-3" title={error.code === 'campus_down' ? 'Look-up failed' : "We couldn't look this up"}
                action={<Button size="sm" variant="secondary" loading={busy} loadingText="Trying…" onClick={() => run(lastId.current)}>Try again</Button>}>{error.message}</Callout>
            )}
          </Tile>
        )}

        <div aria-live="polite" className="flex flex-col gap-3">
          {busy && <SkeletonTile lines={4} />}

          {found && !canCode && <Refused found={found} onNext={next} />}

          {found && canCode && !activeCode && !used && (
            <Tile>
              <StepHead step={2} title="Check it's them" />
              <div className="flex flex-wrap items-center gap-4">
                <Avatar initials={found.initials ?? '?'} shape="photo" size={96} />
                <div className="min-w-[180px] flex-1">
                  <h3 className="text-[28px] leading-8 font-extrabold tracking-[-0.03em] text-ink">{found.short_name}</h3>
                  <p className="text-[17px] text-ink-2">{found.college_name} · {yearLabel(found.year_level)}</p>
                  <p className="tabular text-[15px] text-ink-3">ID {found.masked}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4">
                <p className="text-[16px] font-semibold text-ink">Compare their face with their CMU ID.</p>
                <Button variant="text" icon={<Maximize2 className="size-4" />} onClick={() => setPhoto(true)}>Compare photo</Button>
              </div>

              <div className="mt-3 border-t border-hairline pt-4">
                <p className="flex items-center gap-2 text-[22px] leading-7 font-extrabold text-ink"><Check className="size-7 shrink-0 text-green" strokeWidth={3} aria-hidden />Eligible to vote</p>
                <dl className="mt-2 divide-y divide-hairline text-[15px]">
                  <Fact term="Ballots" value={found.ballots?.join(' + ') ?? ''} />
                  <Fact term="Voting" value={found.voted_some?.length ? `${found.voted_some.join(', ')} already voted` : 'Has not voted'} />
                  <Fact term="Online registration" value={found.result === 'registered_online' ? 'Registered: may vote on their phone, or here with a code' : 'Not registered online'} />
                </dl>
              </div>

              <div className="mt-4 flex flex-col gap-3 border-t border-hairline pt-4">
                <Switch checked={assisted} onChange={setAssisted} label="Assisted voting" description="Turn on if a helper joins at the kiosk. Only the count is logged." />
                {view?.status === 'expired' && <Callout tone="warning" title="That code expired">Give a new one when the student is ready.</Callout>}
                {view?.status === 'cancelled' && <p className="text-[14px] text-ink-3">The last code was cancelled. You can give a new one.</p>}
                {d.voting === 'open'
                  ? <Button size="lg" full className="h-16! text-[19px]!" onClick={give} loading={issuing} loadingText="Getting a code…">{view ? 'Give new code' : 'Give on-site code'}</Button>
                  : <p className="text-[15px] font-semibold text-ink">{d.voting === 'paused' ? 'No code can be given while voting is paused.' : d.voting === 'closed' ? 'No code can be given: on-site voting has closed.' : `Codes can be given from ${fmtTime(d.opens_at)} on voting day.`}</p>}
                <Button variant="text" className="self-start" onClick={next}>Next voter</Button>
              </div>
            </Tile>
          )}

          {found && view && activeCode && (
            <>
              <Tile>
                <StepHead step={3} title={`Tell ${found.first_name ?? 'the student'} the code`} />
                <CodeCard key={view.code} view={view} studentId={found.student_id} fresh={fresh === view.code} onChanged={code.reload} />
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <Button size="lg" className="sm:min-w-[220px]" onClick={next}>Next voter</Button>
                  <Button size="lg" variant="secondary" className="bg-field!" onClick={handOver}>Hand to voter</Button>
                </div>
                <p className="mt-2 text-[14px] text-ink-3">Hand to voter turns this tablet into the voting screen. Your PIN brings it back.</p>
              </Tile>
            </>
          )}

          {found && used && (
            <Tile className="flex flex-col items-start gap-3">
              <Callout tone="success" className="w-full" title="Code used at a kiosk">{found.short_name} is voting. Wait until the kiosk resets before the next voter uses it.</Callout>
              <Button size="lg" onClick={next}>Next voter</Button>
            </Tile>
          )}
        </div>
      </div>

      <PlaceInfo d={d} currentSid={sid} onOpen={run} onHandOver={activeCode ? undefined : handOver} />

      <Dialog open={scan} onClose={closeScan} title="Scan the student's ID"
        footer={<><Button variant="secondary" className="bg-field!" onClick={closeScan}>Close</Button><Button onClick={() => { setScan(false); run('23-1-02158'); }}>Demo: scan a walk-in ID</Button></>}>
        <div className="flex flex-col items-center gap-3 rounded-input bg-field px-6 py-10 text-center">
          <ScanLine className="size-14 stroke-[1.4] text-green" aria-hidden />
          <p>Hold the QR code or the CMU ID in front of the camera.</p>
          <p className="text-[13px] text-ink-3">The camera isn't used in this prototype.</p>
        </div>
      </Dialog>
      <Dialog open={photo} onClose={closePhoto} title="Compare photo" footer={<Button onClick={closePhoto}>Done</Button>}>
        <div className="flex flex-col items-center gap-3 text-center">
          <Avatar initials={found?.initials ?? '?'} shape="photo" size={200} />
          <p className="font-bold text-ink">{found?.short_name} · {found?.college_name}</p>
          <p>Check that the person in front of you matches the photo on their CMU ID. Real photos aren't part of the demo data.</p>
        </div>
      </Dialog>
    </div>
  );
}

function Fact({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-2">
      <dt className="text-ink-3">{term}</dt>
      <dd className="font-bold text-ink">{value}</dd>
    </div>
  );
}

/** Everything about the place that is not the current voter, in one region. */
function PlaceInfo({ d, currentSid, onOpen, onHandOver }: { d: OfficerBoard; currentSid: string; onOpen: (sid: string) => void; onHandOver?: () => void }) {
  const [recentOpen, setRecentOpen] = useState(false);
  const waiting = d.active_codes.filter((c) => c.student_id !== currentSid);
  const h = 'text-[15px] font-extrabold text-ink';
  return (
    <aside aria-label="This polling place" className="flex min-w-0 flex-col gap-3 md:col-span-5 lg:col-span-4">
      <Tile className="divide-y divide-hairline" pad="none">
        <div className="px-5 py-4">
          <h2 className={h}>Kiosks</h2>
          <ul className="mt-1">
            {d.kiosks.map((k) => (
              <li key={k.name} className="flex min-h-9 items-center justify-between gap-3 text-[15px]">
                <span className="font-semibold text-ink-2">{k.name}</span>
                <span className="inline-flex items-center gap-2 font-bold text-ink">
                  <Dot on={d.voting === 'open' && !k.busy} warn={d.voting === 'paused' || (d.voting === 'open' && k.busy)} />
                  {d.voting === 'paused' ? 'Paused' : d.voting !== 'open' ? 'Closed' : k.busy ? 'In use' : 'Free'}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {waiting.length > 0 && (
          <div className="px-5 py-4">
            <h2 className={h}>Codes waiting to be used</h2>
            <ul>
              {waiting.map((c) => (
                <li key={c.student_id}><ListRow label={<span className="tabular">{c.masked}</span>} sub={`Expires ${fmtTime(c.expires_at)}`} value={<span className="text-green">Open</span>} onClick={() => onOpen(c.student_id)} chevron={false} /></li>
              ))}
            </ul>
          </div>
        )}

        <div className="px-5 py-1">
          <button type="button" aria-expanded={recentOpen} aria-controls="recent-list" onClick={() => setRecentOpen((o) => !o)} className="press flex min-h-12 w-full items-center justify-between gap-3 rounded-lg text-left">
            <span className={h}>Recent check-ins</span>
            <span className="tabular flex items-center gap-2 text-[14px] font-semibold text-ink-3">{d.checkins_today} today<ChevronDown className={cn('size-5 text-green transition-transform', recentOpen && 'rotate-180')} aria-hidden /></span>
          </button>
          {recentOpen && (
            <div id="recent-list" className="pb-3">
              {d.recent.length ? (
                <ul className="divide-y divide-hairline">
                  {d.recent.map((c, i) => (
                    <li key={i} className="tabular flex min-h-11 flex-wrap items-center gap-x-3 text-[14px]">
                      <span className="flex-1 font-bold text-ink">{c.masked}</span>
                      {c.assisted && <span className="text-ink-3">assisted</span>}
                      <span className="text-ink-3">{c.kiosk} · {fmtTime(c.at)}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="py-2 text-[14px] text-ink-3">No check-ins to list yet on this tablet.</p>}
              {d.assisted_today > 0 && <p className="tabular mt-2 text-[13px] text-ink-3">Assisted voting today on this tablet: {d.assisted_today}</p>}
            </div>
          )}
        </div>

        {onHandOver && (
          <div className="px-5 py-1">
            <ListRow label="Hand to voter" sub="Turns this tablet into the voting screen. Your PIN brings it back." onClick={onHandOver} />
          </div>
        )}
      </Tile>
      <p className="flex items-center gap-2 px-2 text-[14px] text-ink-3-grey"><EyeOff className="size-5 shrink-0 text-green" aria-hidden />This screen never shows how anyone voted.</p>
    </aside>
  );
}

function Refused({ found, onNext }: { found: VoterLookup; onNext: () => void }) {
  const text = {
    already_voted: { title: 'Already voted', body: 'No code can be given.' },
    not_on_list: { title: 'Not on the voter list', body: 'Send the student to their college desk to fix it. Officers can\'t override eligibility.' },
    other_college: { title: `Belongs to ${found.college_name}`, body: `Send them to the ${found.place ?? 'polling place of their college'}.` },
    not_eligible: { title: 'Not eligible to vote', body: 'The voter list shows this student as not enrolled. Send them to their college desk.' },
    eligible: { title: '', body: '' }, registered_online: { title: '', body: '' },
  }[found.result];
  return (
    <Tile className="flex flex-col items-start gap-3" data-result={found.result}>
      {found.result === 'already_voted' ? <Ban className="size-12 text-danger" aria-hidden /> : <CircleAlert className="size-12 text-wait-fg" aria-hidden />}
      <div>
        <h2 className="text-[28px] leading-8 font-extrabold tracking-[-0.03em] text-ink">{text.title}</h2>
        <p className="tabular text-[15px] text-ink-3">ID {found.masked}{found.short_name ? ` · ${found.short_name}` : ''}</p>
      </div>
      <p className="text-[18px] leading-7 text-ink-2">{text.body}</p>
      <Button size="lg" className="w-full sm:w-auto sm:min-w-[220px]" onClick={onNext}>Next voter</Button>
    </Tile>
  );
}

const CANCEL_REASONS = [
  { value: 'The student left', label: 'The student left' },
  { value: 'Someone else may have seen the code', label: 'Someone else may have seen the code' },
  { value: 'Looked up the wrong student', label: 'Looked up the wrong student' },
  { value: 'other', label: 'Another reason' },
];

function CodeCard({ view, studentId, fresh, onChanged }: { view: OnsiteCodeView; studentId: string; fresh: boolean; onChanged: () => void }) {
  const [until, setUntil] = useState(() => (fresh ? Date.now() + SHOW_MS : 0));
  const [cancel, setCancel] = useState(false);
  const now = useNow(500);
  const visible = Date.now() < until;
  const left = Date.parse(view.expires_at) - now.getTime();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (fresh) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [fresh]);
  useEffect(() => { if (left <= 0) onChanged(); }, [left <= 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = useStable(() => setCancel(false));
  const digits = 'tabular text-[56px] leading-[64px] font-extrabold tracking-[.08em] whitespace-nowrap md:text-[72px] md:leading-[80px]';
  return (
    <div ref={ref} data-testid="onsite-code">
      <HeroTile className="text-center">
        <p className="text-[16px] font-bold text-white/90">Say it to them. Don't write it down.</p>
        {visible
          ? <p className={cn(digits, 'mt-1')}>{view.code}</p>
          : <p className={cn(digits, 'mt-1')}><span aria-hidden>••• •••</span><span className="sr-only">Code hidden</span></p>}
        <p className="mt-2 text-[22px] leading-7 font-extrabold">Send them to {view.kiosk}</p>
        <p className="tabular mt-1 text-[15px] text-white/90">One use · expires in {view.minutes}, at {fmtTime(view.expires_at)} · {fmtCountdown(left)} left{view.assisted ? ' · Assisted voting' : ''}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {!visible && <Button variant="onHero" onClick={() => setUntil(Date.now() + SHOW_MS)}>Show again</Button>}
          <Button variant="onHeroGhost" onClick={() => setCancel(true)}>Cancel code</Button>
        </div>
        <p className="tabular mt-2 text-[13px] text-white/80">{visible ? `Hides in ${Math.max(1, Math.ceil((until - Date.now()) / 1000))} s` : 'Hidden so nobody else can read it.'}</p>
      </HeroTile>
      {cancel && <CancelCode studentId={studentId} onClose={close} onDone={onChanged} />}
    </div>
  );
}

function CancelCode({ studentId, onClose, onDone }: { studentId: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [choice, setChoice] = useState<string | null>(null);
  const [other, setOther] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    const reason = choice === 'other' ? other.trim() : choice ?? '';
    if (reason.length < 4) { setError(choice === 'other' ? 'Write the reason.' : 'Choose a reason.'); return; }
    setBusy(true);
    const r = await cancelOnsiteCode({ student_id: studentId, reason });
    setBusy(false);
    if (!r.ok) { setError(r.error.message); return; }
    toast({ title: 'Code cancelled', body: 'It no longer works. The cancellation is logged.', tone: 'info' });
    onClose(); onDone();
  };
  return (
    <Dialog open onClose={onClose} title="Cancel this code?"
      footer={<><Button variant="secondary" className="bg-field!" onClick={onClose}>Keep the code</Button><Button variant="destructive" onClick={submit} loading={busy} loadingText="Cancelling…">Cancel code</Button></>}>
      <p className="mb-3">The code stops working right away. You can give a new one afterwards.</p>
      <RadioGroup name="cancel-reason" label="Reason" options={CANCEL_REASONS} value={choice} onChange={(v) => { setChoice(v); setError(null); }} />
      {choice === 'other' && <TextField label="Write the reason" value={other} onChange={(e) => setOther(e.target.value)} wrapClassName="mt-2" />}
      {error && <p role="alert" className="mt-2 text-[14px] font-semibold text-danger-fg">{error}</p>}
    </Dialog>
  );
}

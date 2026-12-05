// REG-04 · Desk mode · /console/registry/desk · P1
// Purpose: approve a student in about 10 seconds after seeing them and their CMU ID (DEC-24). One student at a time, never in bulk (BR-18).
// Layout: one thing at a time. Either the scanner (waiting for a student) or that student's card, always at the top.
// Permission: Registry · Approve (🔒 approve_activations). API: scanActivationQr, approveActivation, undoApproval, rejectActivation, sendReminders, getDeskToday.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, CameraOff, ChevronDown, Send, TriangleAlert } from 'lucide-react';
import { PageHeader, Tile, Button, Callout, Avatar, RadioGroup, ListRow, ListGroup } from '@/components/ui';
import { ScreenState, Dialog, ConfirmDialog, useToast } from '@/components/patterns';
import { ActivationPill } from '@/components/patterns/registry/ActivationPill';
import { useApi } from '@/lib/useApi';
import { fmtNumber, cn } from '@/lib/format';
import { getDeskToday, scanActivationQr, approveActivation, undoApproval, rejectActivation, sendReminders, listExceptions, REJECT_REASONS, type ScanResult } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

const shortName = (full: string) => { const p = full.trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : full; };
const initialsOf = (full: string) => full.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

function CameraFrame({ blocked }: { blocked: boolean }) {
  return (
    <div className="relative flex h-40 w-full items-end justify-center overflow-hidden rounded-card bg-[linear-gradient(160deg,#1E3A2D_0%,#10241B_60%,#0A1812_100%)] p-3 md:h-56">
      <style>{`@keyframes reg-scan{0%,100%{transform:translateY(0)}50%{transform:translateY(56px)}}@media (prefers-reduced-motion:reduce){.reg-scan-line{animation:none!important}}`}</style>
      {blocked ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-6 text-center text-white">
          <CameraOff className="size-8 text-white/80" aria-hidden />
          <p className="text-[16px] font-bold">Camera is blocked</p>
          <p className="text-[13px] text-white/80">Allow camera access in your browser, or type the code or student ID below.</p>
        </div>
      ) : (
        <>
          <div className="absolute top-4 left-1/2 h-20 w-36 -translate-x-1/2 md:top-10 md:h-28 md:w-48" aria-hidden>
            <span className="absolute top-0 left-0 h-7 w-7 rounded-tl-xl border-t-[3px] border-l-[3px] border-white" />
            <span className="absolute top-0 right-0 h-7 w-7 rounded-tr-xl border-t-[3px] border-r-[3px] border-white" />
            <span className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-xl border-b-[3px] border-l-[3px] border-white" />
            <span className="absolute right-0 bottom-0 h-7 w-7 rounded-br-xl border-r-[3px] border-b-[3px] border-white" />
            <span className="reg-scan-line absolute top-3 right-3 left-3 h-0.5 animate-[reg-scan_2.4s_ease-in-out_infinite] rounded-full bg-[#7EE2A8]" />
          </div>
          <p className="relative text-[14px] font-bold text-white">Hold the student’s QR code in the frame</p>
        </>
      )}
    </div>
  );
}

export default function DeskMode(_props: ScreenProps) {
  const toast = useToast();
  const dq = useApi(() => getDeskToday(), []);
  const ex = useApi(() => listExceptions(), []);
  const [text, setText] = useState('');
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [scanning, setScanning] = useState(false);
  const [approving, setApproving] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  const [cameraBlocked, setCameraBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reject, setReject] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [remind, setRemind] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLHeadingElement>(null);
  const shownAt = useRef(0);
  // Move to the new card so a screen reader reads the name and Enter can approve it.
  useEffect(() => {
    if (!scan) return;
    shownAt.current = Date.now();
    window.scrollTo({ top: 0 });
    cardRef.current?.focus({ preventScroll: true });
  }, [scan]);

  const doScan = useCallback(async (code: string) => {
    const value = code.trim();
    if (!value) { setError('Type the desk code or student ID first.'); return; }
    setError(null); setScanning(true);
    const looksLikeId = /^\d{2}-\d-\d{5}$/.test(value);
    const r = await scanActivationQr(looksLikeId ? { student_id: value } : { code: value });
    setScanning(false);
    if (!r.ok) { setScan(null); setError(r.error.message); return; }
    setScan(r.data); setPick(r.data.primary_id ?? null);
  }, []);

  const backToScanning = useCallback(() => { setScan(null); setText(''); setPick(null); setError(null); setTimeout(() => inputRef.current?.focus(), 0); }, []);

  const approve = useCallback(async () => {
    if (!scan || scan.state !== 'card' || !pick || approving) return;
    const name = scan.voter!.name;
    setApproving(true);
    const r = await approveActivation({ request_id: pick });
    setApproving(false);
    if (!r.ok) {
      if (r.error.code === 'already_approved') { void doScan(scan.voter!.student_id); return; }
      setError(r.error.message); return;
    }
    backToScanning();
    toast({
      title: `${shortName(name)} approved`, body: r.data.cancelled ? 'The other request was cancelled.' : 'They can vote online now.',
      undo: {
        seconds: 10,
        onUndo: async () => {
          const u = await undoApproval({ request_id: r.data.request_id });
          toast(u.ok ? { title: `${shortName(name)} is Waiting again`, body: 'Both requests are back.' } : { title: "Couldn't undo", body: u.error.message, tone: 'error' });
        },
      },
    });
  }, [scan, pick, approving, backToScanning, doScan, toast]);

  // Enter approves when a card is showing and focus is not on a control.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A held or doubled Enter from typing the code must never approve a card nobody has looked at.
      if (e.key !== 'Enter' || e.repeat || reject || remind || Date.now() - shownAt.current < 700) return;
      const t = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT', 'A'].includes(t.tagName)) return;
      if (scan?.state === 'card') { e.preventDefault(); void approve(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [scan, reject, remind, approve]);

  const submitReject = async () => {
    if (!pick || !reason) return;
    setRejecting(true);
    const r = await rejectActivation({ request_id: pick, reason });
    setRejecting(false);
    if (!r.ok) { toast({ title: "Couldn't save", body: r.error.message, tone: 'error' }); return; }
    setReject(false); setReason(null); backToScanning();
    toast({ title: 'Not approved', body: 'The reason is saved in the log.', tone: 'info' });
  };

  const v = scan?.voter;
  const primary = scan?.requests.find((r) => r.id === pick);
  const others = scan?.requests.filter((r) => r.id !== pick) ?? [];

  const demo = (code: string) => { setText(code); void doScan(code); };

  return (
    <div data-screen="REG-04">
      <Button variant="text" to="/console/registry" icon={<ArrowLeft className="size-4" aria-hidden />}>Exit desk mode</Button>
      <PageHeader eyebrow={dq.data ? `${dq.data.college_name} desk` : 'Voter Registry'} title="Desk mode"
        sub={<span aria-live="polite">{dq.data ? <><span className="tabular font-extrabold text-ink">{fmtNumber(dq.data.approved_today)}</span> approved today, <span className="tabular font-extrabold text-ink">{fmtNumber(dq.data.waiting)}</span> still waiting.</> : 'Loading the desk…'}</span>} />
      <ScreenState q={dq}>{(d) => (
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-5">
          <div className="flex min-w-0 flex-col gap-3">
            {d.closed && <Callout tone="info" title="Registration is closed">Students can vote on-site on election day. Approvals are off.</Callout>}

            {!scan ? (
              <Tile pad="sm" className="md:p-5">
                <CameraFrame blocked={cameraBlocked} />
                <form className="mt-4" onSubmit={(e) => { e.preventDefault(); void doScan(text); }}>
                  <label htmlFor="desk-code" className="mb-1.5 block text-[14px] font-bold text-ink">{cameraBlocked ? 'Type the desk code or student ID' : 'No QR code? Type the desk code or student ID'}</label>
                  <div className="flex gap-2">
                    <input id="desk-code" ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" autoFocus placeholder="K7Q-4PX or 21-1-04834"
                      aria-invalid={!!error || undefined} aria-describedby={error ? 'desk-err' : undefined}
                      className="h-[52px] min-w-0 flex-1 rounded-input bg-field px-4 text-[16px] text-ink outline-none placeholder:text-ink-4 focus-visible:ring-[3px] focus-visible:ring-green" />
                    <Button type="submit" size="lg" loading={scanning} loadingText="Finding…">Find</Button>
                  </div>
                  {error && <p id="desk-err" role="alert" className="mt-2 text-[14px] font-semibold text-danger-fg">{error}</p>}
                </form>
                <p className="mt-3 text-[14px] text-ink-3">Next, look at the student and their CMU ID, then approve.</p>
                <details className="group mt-1 border-t border-hairline">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-[14px] font-semibold text-ink-3 [&::-webkit-details-marker]:hidden">Demo shortcuts<ChevronDown className="size-4 group-open:rotate-180" aria-hidden /></summary>
                  <div className="flex flex-wrap gap-2 pb-1">
                    <Button variant="secondary" size="sm" className="bg-field" onClick={() => demo('M3D-8RT')}>Demo: scan Juan</Button>
                    <Button variant="secondary" size="sm" className="bg-field" onClick={() => demo('K7Q-4PX')}>Demo: scan Lea</Button>
                    <Button variant="secondary" size="sm" className="bg-field" onClick={() => setCameraBlocked((b) => !b)}>{cameraBlocked ? 'Demo: camera allowed' : 'Demo: block camera'}</Button>
                  </div>
                </details>
              </Tile>
            ) : scan.state === 'card' && v ? (
              <Tile aria-labelledby="student-name">
                <div className="flex items-center gap-4">
                  <Avatar initials={initialsOf(v.name)} size={80} shape="photo" className="shrink-0" />
                  <div className="min-w-0">
                    <h2 id="student-name" ref={cardRef} tabIndex={-1} className="text-[26px] leading-8 font-extrabold tracking-[-0.035em] text-ink outline-none md:text-[30px] md:leading-9">{v.name}</h2>
                    <p className="tabular text-[15px] text-ink-2">{v.masked_id} · {v.college_name}</p>
                    <p className="text-[14px] text-ink-3">{v.program}, year {v.year_level}</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] font-semibold">
                  <ActivationPill status={v.activation_status} />
                  <span className={cn('inline-flex items-center gap-1.5', v.in_latest_file ? 'text-ink-2' : 'text-wait-fg')}>
                    {v.in_latest_file ? <Check className="size-4 text-green" aria-hidden /> : <TriangleAlert className="size-4" aria-hidden />}{v.in_latest_file ? 'On the voter list' : 'Not in latest list'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-ink-2"><Check className="size-4 text-green" aria-hidden />Email verified</span>
                </div>
                {others.length > 0 && (
                  <Callout tone="warning" title="Another email also tried to activate this ID" className="mt-4">
                    {others.map((o) => o.email_masked).join(', ')}. Check the CMU ID photo. Approving cancels the other request.
                  </Callout>
                )}
                {scan.requests.length > 1 && (
                  <div className="mt-4">
                    <RadioGroup name="desk-request" label="Which email did the student show you?" value={pick} onChange={setPick}
                      options={scan.requests.map((r) => ({ value: r.id, label: r.email_masked }))} />
                  </div>
                )}
                {primary && scan.requests.length === 1 && <p className="mt-3 text-[14px] text-ink-3">Registered with {primary.email_masked}</p>}
                <p className="mt-3 text-[15px] font-semibold text-ink">Does the face match the CMU ID?</p>
                {error && <Callout tone="error" className="mt-2">{error}</Callout>}
                {/* Stays in reach at the bottom of the screen however long the warnings are. */}
                <div className="sticky bottom-0 z-20 -mx-5 mt-2 flex flex-col gap-2 bg-tile px-5 pt-2 pb-3 md:static md:mx-0 md:flex-row md:px-0 md:pb-0">
                  <Button size="lg" full icon={<Check className="size-5" aria-hidden />} loading={approving} loadingText="Approving…" disabled={d.closed} onClick={() => void approve()}>
                    Approve <kbd className="ml-1 hidden rounded-md bg-black/25 px-1.5 py-0.5 text-[11px] font-bold md:inline">Enter</kbd>
                  </Button>
                  <Button size="lg" variant="destructive" className="w-full md:w-auto md:shrink-0" onClick={() => setReject(true)}>Can’t approve</Button>
                </div>
                <Button variant="text" className="mt-1" onClick={backToScanning}>Scan someone else</Button>
              </Tile>
            ) : (
              <Tile>
                {v && (
                  <div className="mb-4 flex items-center gap-4">
                    <Avatar initials={initialsOf(v.name)} size={56} shape="photo" />
                    <div className="min-w-0"><p className="text-[20px] font-extrabold tracking-[-0.03em] text-ink">{scan.state === 'other_college' ? shortName(v.name) : v.name}</p>
                      <p className="tabular text-[14px] text-ink-3">{v.masked_id} · {v.college_name}</p></div>
                  </div>
                )}
                <h2 ref={cardRef} tabIndex={-1} className="sr-only">Result</h2>
                <Callout tone={scan.state === 'already_approved' ? 'success' : scan.state === 'no_request' ? 'info' : scan.state === 'not_found' ? 'error' : 'warning'}
                  title={{ card: '', not_found: 'Not found', closed: 'Registration is closed', other_college: 'Different college', already_approved: 'Already approved', no_request: 'No registration yet' }[scan.state]}>
                  {scan.state === 'already_approved' ? `Already approved by ${scan.approved_by}. Nothing more to do.` : scan.message}
                </Callout>
                <Button size="lg" className="mt-4 w-full md:w-auto" onClick={backToScanning}>Scan next</Button>
              </Tile>
            )}
          </div>

          <Tile pad="sm" className="md:p-5" aria-labelledby="queue-h">
            <h2 id="queue-h" className="px-1 text-[16px] font-extrabold text-ink">{d.college_name} so far</h2>
            <ListGroup className="mt-1 px-1">
              <ListRow className="rounded-none!" label="Approved" value={<span className="tabular">{fmtNumber(d.approved)}</span>} />
              <ListRow className="rounded-none!" label="Waiting for the desk" value={<span className="tabular">{fmtNumber(d.waiting)}</span>} />
              <ListRow className="rounded-none!" label="Not started" value={<span className="tabular">{fmtNumber(d.not_started)}</span>} />
              {(ex.data?.groups ?? []).map((g) => <ListRow className="rounded-none!" key={g.key} to="/console/registry/exceptions" label={<span className="text-danger-fg">{g.name}</span>} sub="Needs attention" value={<span className="tabular">{g.count}</span>} />)}
            </ListGroup>
            <Button variant="tonal" full className="mt-3" icon={<Send className="size-4" aria-hidden />} disabled={d.closed || d.waiting === 0} onClick={() => setRemind(true)}>Remind {fmtNumber(d.waiting)} waiting</Button>
          </Tile>

          <Dialog open={reject} onClose={() => setReject(false)} title="Why can’t you approve?"
            footer={<><Button variant="secondary" className="bg-field" onClick={() => setReject(false)}>Keep this student</Button><Button variant="destructive" disabled={!reason} loading={rejecting} loadingText="Saving…" onClick={() => void submitReject()}>Don’t approve</Button></>}>
            <RadioGroup name="reject-reason" label="Pick the reason. It is saved in the log." value={reason} onChange={setReason} options={REJECT_REASONS.map((r) => ({ value: r.value, label: r.label }))} />
          </Dialog>
          <ConfirmDialog open={remind} onClose={() => setRemind(false)} title={`Remind ${fmtNumber(d.waiting)} students?`}
            body={`They get an email to bring their QR code and CMU ID to the ${d.college_name} desk.`} confirmLabel="Send reminders" confirmingLabel="Sending…"
            onConfirm={async () => {
              const r = await sendReminders({ group: 'waiting', college_id: d.college_id });
              if (!r.ok) return r.error.message;
              toast({ title: `${fmtNumber(r.data.sent)} reminders sent`, body: 'See the emails in the Demo inbox.' });
              return true;
            }} />
        </div>
      )}</ScreenState>
    </div>
  );
}

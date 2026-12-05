// POL-03 · Kiosk start · /kiosk · P1
// Purpose: a walk-in voter starts with their student ID and the officer's one-use code. Nothing else is on screen.
// Permission: any (the kiosk itself). 3 wrong codes → "ask the officer". Fields are empty every time.
// API: getKioskState, kioskStart.
import { useEffect, useState, type FormEvent } from 'react';
import { Clock, EyeOff, Lock, RefreshCw, TriangleAlert, WifiOff } from 'lucide-react';
import { Button, Callout, CodeInput, Spinner } from '@/components/ui';
import { ErrorState } from '@/components/patterns';
import { forgetKioskVoter, KioskCard, KioskFrame, KioskMessage, KioskSteps, kioskTitle } from '@/components/patterns/voting/kiosk';
import { useApi } from '@/lib/useApi';
import { Link, navigate } from '@/lib/router';
import { cn, fmtDateTime, fmtTime } from '@/lib/format';
import { getKioskState, kioskStart, type KioskState } from '@/mock/api';

export default function KioskStart() {
  const q = useApi(() => getKioskState(), []);
  const d = q.data;
  const inSession = !!d?.session;
  // A voter is already checked in on this device: only the ballot may be shown.
  useEffect(() => { if (inSession) navigate('/kiosk/ballot', { replace: true }); }, [inSession]);
  return (
    <div data-screen="POL-03">
      <KioskFrame k={d}>
        {q.status === 'error' && !d ? <ErrorState error={q.error} onRetry={q.reload} />
          : !d || inSession ? <KioskCard className="items-center"><Spinner className="size-9 text-green" label="Getting the kiosk ready" /><h1 tabIndex={-1} className={kioskTitle}>Getting the kiosk ready</h1></KioskCard>
          : <Start d={d} retry={q.reload} />}
        {d?.handover && (
          <p className="mt-4 text-center"><Link to="/polling/signin?locked=1" className="inline-flex min-h-11 items-center gap-2 text-[14px] font-bold text-green underline-offset-4 hover:underline"><Lock className="size-4" aria-hidden />Return to officer (PIN needed)</Link></p>
        )}
      </KioskFrame>
    </div>
  );
}

function Start({ d, retry }: { d: KioskState; retry: () => void }) {
  if (!d.connected) return <KioskMessage icon={<WifiOff />} title="This kiosk is offline" action={<Button size="lg" variant="tonal" icon={<RefreshCw className="size-5" />} onClick={retry}>Try again</Button>}>It can't reach the server. Please tell the officer.</KioskMessage>;
  if (d.recovery) return <KioskMessage icon={<TriangleAlert />} title="Voting is paused">The system is being restored. Please wait for the officer.</KioskMessage>;
  if (d.voting === 'paused') {
    return (
      <KioskMessage title="On-site voting is paused">
        <p>Please wait for the officer. Online voting may still be open on your own phone.</p>
        {d.paused_reason && <p className="mt-2 text-[17px] text-ink-3">Reason: {d.paused_reason.replace(/\.$/, '')}.</p>}
      </KioskMessage>
    );
  }
  if (d.voting === 'closed') return <KioskMessage icon={<Lock />} title="On-site voting has closed">It closed at {fmtTime(d.closes_at)}.</KioskMessage>;
  if (d.voting !== 'open') return <KioskMessage icon={<Clock />} title="Voting is not open yet">On-site voting opens {fmtDateTime(d.opens_at)}.</KioskMessage>;
  return <StartForm d={d} />;
}

const formatId = (v: string) => {
  const n = v.replace(/\D/g, '').slice(0, 8);
  return [n.slice(0, 2), n.slice(2, 3), n.slice(3)].filter(Boolean).join('-');
};

function StartForm({ d }: { d: KioskState }) {
  const [sid, setSid] = useState('');
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { clear_ms } = d.timers;
  const idle = clear_ms >= 60_000 ? `${Math.round(clear_ms / 60_000)} minutes` : `${Math.round(clear_ms / 1000)} seconds`;

  // Half-typed details never stay on an unattended kiosk.
  useEffect(() => {
    if (!sid && !code) return;
    const t = setTimeout(() => { setSid(''); setCode(''); setErrors({}); setMessage(null); }, clear_ms);
    return () => clearTimeout(t);
  }, [sid, code, clear_ms]);
  // A new code from the officer unlocks the kiosk: drop the old message.
  useEffect(() => { if (!d.locked_out) setMessage((m) => (m?.startsWith('Too many') ? null : m)); }, [d.locked_out]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrors({}); setMessage(null);
    const r = await kioskStart({ student_id: sid, code });
    setBusy(false);
    if (!r.ok) {
      setErrors(r.error.fields ?? {});
      if (r.error.code !== 'invalid') setMessage(r.error.message);
      if (r.error.code === 'wrong_code' || r.error.code === 'ask_officer') setCode('');
      if (r.error.code === 'ask_officer') setSid('');
      return;
    }
    const s = await getKioskState();
    if (s.ok) forgetKioskVoter(s.data.session?.ballots.map((b) => b.election_id) ?? []);
    navigate('/kiosk/ballot', { replace: true });
  };

  return (
    <KioskCard>
      <KioskSteps current={1} />
      <div className="text-center">
        <h1 tabIndex={-1} className={kioskTitle}>Start your ballot</h1>
        <p className="mt-2 text-[19px] leading-7 text-ink-2">Type your student ID and the code the officer told you.</p>
      </div>
      {d.notice === 'cleared' && !d.locked_out && <Callout tone="warning" className="text-[17px] leading-6" title="This ballot was cleared. Ask the officer for a new code." />}
      {d.locked_out ? (
        <Callout tone="error" className="text-[18px] leading-7" title="Please ask the officer for help.">There were 3 wrong tries. The officer can give you a new code.</Callout>
      ) : (
        <form onSubmit={submit} noValidate autoComplete="off" className="flex flex-col gap-5">
          <div>
            <label htmlFor="kiosk-id" className="block text-[19px] font-bold text-ink">Student ID</label>
            <p id="kiosk-id-help" className="mb-2 text-[16px] text-ink-2">The number printed on your CMU ID.</p>
            <input id="kiosk-id" value={sid} onChange={(e) => { setSid(formatId(e.target.value)); setMessage(null); }} inputMode="numeric" autoComplete="off" spellCheck={false}
              aria-invalid={!!errors.student_id || undefined} aria-describedby={errors.student_id ? 'kiosk-id-err' : 'kiosk-id-help'}
              className="tabular h-[72px] w-full rounded-[20px] border-2 border-[#8E8E93] bg-tile px-5 text-[30px] font-extrabold tracking-[.06em] text-ink outline-none focus:border-green focus:shadow-[inset_0_0_0_2px_var(--color-green)] aria-[invalid]:border-danger" />
            {errors.student_id && <p id="kiosk-id-err" role="alert" className="mt-1 text-[16px] font-semibold text-danger-fg">{errors.student_id}</p>}
          </div>
          <div>
            <p className="mb-2 text-[19px] font-bold text-ink" aria-hidden>6-digit code from the officer</p>
            <div className={cn('[&_input]:border-2 [&_[role=group]]:gap-1.5 sm:[&_[role=group]]:gap-2', errors.code ? '[&_input]:border-danger' : '[&_input]:border-[#8E8E93] [&_input]:bg-tile')}>
              <CodeInput value={code} onChange={(v) => { setCode(v); setMessage(null); setErrors({}); }} label="On-site code" large error={!!errors.code} />
            </div>
            {errors.code && !message && <p role="alert" className="mt-1 text-[16px] font-semibold text-danger-fg">{errors.code}</p>}
          </div>
          {message && <p role="alert" className="text-center text-[18px] font-semibold text-danger-fg">{message}</p>}
          <Button type="submit" size="lg" full arrow loading={busy} loadingText="Checking…" className="min-h-16 text-[20px]!">Start my ballot</Button>
        </form>
      )}
      <p className="flex items-center justify-center gap-2 text-center text-[15px] text-ink-2"><EyeOff className="size-5 shrink-0 text-green" aria-hidden />This screen clears when you finish, or after {idle} without a touch.</p>
    </KioskCard>
  );
}

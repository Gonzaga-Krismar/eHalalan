// POL-01 · Officer sign-in and PIN unlock · /polling/signin · P1
// Purpose: staff sign-in on the trusted tablet, then a 6-digit PIN that unlocks it after "Lock screen" or "Hand to voter".
// Permission: anyone can open it; only a polling officer gets past it. 5 wrong PINs need a full sign-in again.
// API: getOfficerState, officerUnlock, setOfficerPin, lockOfficerScreen, staffSignIn, verifyStaffCode, staffSignInAs, signOut.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { Button, Callout, CodeInput, PageHeader, TextField, Tile } from '@/components/ui';
import { ScreenState, useToast } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { navigate } from '@/lib/router';
import { getOfficerState, lockOfficerScreen, officerUnlock, setOfficerPin, signOut, staffSignIn, staffSignInAs, useSession, verifyStaffCode, type OfficerState } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

export default function OfficerSignIn({ query }: ScreenProps) {
  const lockNow = query.get('locked') === '1';
  // "Lock screen" in the officer header lands here with ?locked=1; remember it in the session, then tidy the address.
  useEffect(() => { if (lockNow) lockOfficerScreen().then(() => navigate('/polling/signin', { replace: true })); }, [lockNow]);
  const q = useApi(() => getOfficerState(), []);
  const [kicked, setKicked] = useState(false);
  return (
    <div data-screen="POL-01" className="mx-auto w-full max-w-[440px] md:pt-8">
      <ScreenState q={q} loading={<><PageHeader eyebrow="Polling place tablet" title="Officer sign-in" /><Tile><p className="text-ink-3">Loading…</p></Tile></>}>
        {(d) => !d.officer ? <FullSignIn d={d} kicked={kicked || d.full_signin_required} />
          : d.has_pin ? <EnterPin d={d} onKicked={() => setKicked(true)} />
          : <SetPin d={d} />}
      </ScreenState>
    </div>
  );
}

function DemoHint({ children }: { children: ReactNode }) {
  return <p className="mt-4 rounded-input bg-[#E9E9ED] px-4 py-3 text-[13px] text-[#3A3A3F]"><span className="font-bold">Demo: </span>{children}</p>;
}

const pinCls = 'tabular h-16! text-center text-[28px]! tracking-[.4em]';
const digitsOnly = (v: string) => v.replace(/\D/g, '');

function EnterPin({ d, onKicked }: { d: OfficerState; onKicked: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pin.length < 6) { setError('Type all 6 digits.'); return; }
    setBusy(true); setError(null);
    const r = await officerUnlock({ pin });
    setBusy(false);
    if (r.ok) { navigate('/polling', { replace: true }); return; }
    setPin('');
    if (r.error.code === 'full_signin') { onKicked(); return; }
    setError(r.error.message);
  };
  return (
    <>
      {d.locked && <Lock className="mb-3 size-10 text-green" aria-hidden />}
      <PageHeader eyebrow={d.place} title={d.locked ? 'Screen locked' : 'Enter your PIN'} sub={`${d.officer!.name} · polling officer`} />
      <Tile as="form" onSubmit={submit} className="flex flex-col gap-4">
        <TextField label="6-digit PIN" type="password" inputMode="numeric" autoComplete="off" maxLength={6} autoFocus value={pin}
          onChange={(e) => { setPin(digitsOnly(e.target.value)); setError(null); }} error={error} className={pinCls} />
        {d.tries_left < 5 && <p className="tabular text-[14px] font-semibold text-wait-fg">{d.tries_left} of 5 tries left. After that you sign in again with your email.</p>}
        <Button type="submit" size="lg" full loading={busy} loadingText="Unlocking…">Unlock</Button>
      </Tile>
      <Button variant="text" className="mt-2" onClick={() => { signOut(); }}>Not {d.officer!.short_name}? Sign out</Button>
      {d.demo_pin && <DemoHint>this officer's PIN is <span className="tabular font-bold">{d.demo_pin}</span>.</DemoHint>}
    </>
  );
}

function SetPin({ d }: { d: OfficerState }) {
  const toast = useToast();
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const short: Record<string, string> = {};
    if (pin.length < 6) short.pin = 'Type 6 digits.';
    if (confirm.length < 6) short.confirm = 'Type the same 6 digits again.';
    if (Object.keys(short).length) { setErrors(short); return; }
    setBusy(true); setErrors({});
    const r = await setOfficerPin({ pin, confirm });
    setBusy(false);
    if (!r.ok) { setErrors(r.error.fields ?? { pin: r.error.message }); return; }
    toast({ title: 'PIN saved', body: 'Use it to unlock this tablet.' });
    navigate('/polling', { replace: true });
  };
  return (
    <>
      <PageHeader eyebrow={d.place} title="Set your PIN" sub={`${d.officer!.name}, choose 6 digits to unlock this tablet.`} />
      <Tile as="form" onSubmit={submit} className="flex flex-col gap-4">
        <TextField label="New PIN" type="password" inputMode="numeric" autoComplete="off" maxLength={6} autoFocus value={pin} onChange={(e) => { setPin(digitsOnly(e.target.value)); setErrors({}); }} error={errors.pin} helper="6 digits. Don't use 123456." className={pinCls} />
        <TextField label="Repeat the PIN" type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={confirm} onChange={(e) => { setConfirm(digitsOnly(e.target.value)); setErrors({}); }} error={errors.confirm} className={pinCls} />
        <Button type="submit" size="lg" full loading={busy} loadingText="Saving…">Save PIN and open check-in</Button>
      </Tile>
    </>
  );
}

function FullSignIn({ d, kicked }: { d: OfficerState; kicked: boolean }) {
  const { user } = useSession();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const sendEmail = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrors({}); setMessage(null);
    const r = await staffSignIn({ email, password });
    setBusy(false);
    if (!r.ok) { setErrors(r.error.fields ?? {}); setMessage(r.error.message); return; }
    setStep('code');
  };
  const verify = async (e: FormEvent) => {
    e.preventDefault();
    if (code.length < 6) { setMessage('Type all 6 digits of the code.'); return; }
    setBusy(true); setMessage(null);
    const r = await verifyStaffCode({ code });
    setBusy(false);
    if (!r.ok) { setMessage(r.error.message); setCode(''); }
  };
  const demo = async () => { setBusy(true); const r = await staffSignInAs('p-jun'); setBusy(false); if (!r.ok) setMessage(r.error.message); };

  return (
    <>
      <PageHeader eyebrow={d.place} title="Polling place sign-in" sub={step === 'email' ? 'Use your staff account. Next time you only need your PIN.' : 'We emailed you a 6-digit code.'} />
      {kicked && <Callout tone="warning" className="mb-3" title="Sign in again">5 wrong PINs were entered, so the tablet signed you out.</Callout>}
      {user && <Callout tone="info" className="mb-3">You're signed in as {user.display_name}, who isn't a polling officer. Sign in with an officer account.</Callout>}
      {step === 'email' ? (
        <form onSubmit={sendEmail} noValidate><Tile className="flex flex-col gap-4">
          <TextField label="Work email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
          <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} helper="At least 12 characters." />
          {message && !errors.email && !errors.password && <p role="alert" className="text-[14px] font-semibold text-danger-fg">{message}</p>}
          <Button type="submit" size="lg" full loading={busy} loadingText="Checking…">Send my sign-in code</Button>
          <p className="text-[13px] text-ink-3">This is a trusted polling tablet. Every sign-in is logged.</p>
        </Tile></form>
      ) : (
        <Tile as="form" onSubmit={verify} className="flex flex-col gap-4">
          <CodeInput value={code} onChange={(v) => { setCode(v); setMessage(null); }} label="Sign-in code" autoFocus error={!!message} />
          {message && <p role="alert" className="text-[14px] font-semibold text-danger-fg">{message}</p>}
          <Button type="submit" size="lg" full loading={busy} loadingText="Signing in…">Sign in</Button>
          <p className="text-[13px] text-ink-3">Demo: the code is in the Demo inbox.</p>
          <Button variant="text" className="self-start" onClick={() => { setStep('email'); setMessage(null); }}>Back</Button>
        </Tile>
      )}
      <DemoHint><button type="button" onClick={demo} className="min-h-11 font-bold underline underline-offset-2">sign in as Jun T., College C polling officer</button></DemoHint>
    </>
  );
}

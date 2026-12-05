// STF-01 · Staff sign-in · /console/signin · P1
// Purpose: protect the most powerful accounts (DEC-60): email + password (12+), then a 6-digit code or a backup code.
// Permission: anyone. API: staffSignIn, verifyStaffCode, staffSignInAs.
import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Lock } from 'lucide-react';
import { TextField, Button, Callout, CodeInput, Checkbox, Tile, ListGroup, ListRow } from '@/components/ui';
import { useScenario, staffSignIn, verifyStaffCode, staffSignInAs, getLockState } from '@/mock/api';
import { navigate } from '@/lib/router';
import { cn, fmtCountdown } from '@/lib/format';

const DEMO_ACCOUNTS = [
  ['p-maria', 'Maria', 'SSC ELECOM head'], ['p-jose', 'Jose', 'Head, canvassing'], ['p-ana', 'Ana', 'College C ELECOM head'], ['p-rina', 'Rina', 'College C desk'],
  ['p-lito', 'Lito', 'SSC screener'], ['p-rico', 'Rico', 'System administrator'], ['p-paolo', 'Paolo', 'Party watcher (read only)'],
] as const;

export default function StaffSignIn() {
  const emailDown = useScenario('email_down');
  const [step, setStep] = useState<'creds' | 'code'>('creds');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [backup, setBackup] = useState(false);
  const [trust, setTrust] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [lockedUntil, setLockedUntil] = useState(() => getLockState().locked_until);
  const [tick, setTick] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setTick(Date.now()), 1000); return () => clearInterval(id); }, []);
  const [demo, setDemo] = useState(false);
  const left = Math.max(0, lockedUntil - tick);
  const locked = left > 0;

  const done = (personId: string) => { void personId; navigate('/console'); };
  const fail = (r: { error: { code: string; message: string; fields?: Record<string, string> } }) => {
    setErrors(r.error.fields ?? {}); setMsg(r.error.message);
    if (r.error.code === 'locked') setLockedUntil(getLockState().locked_until);
  };
  const submitCreds = async (e: React.FormEvent) => {
    e.preventDefault(); if (locked) return;
    setBusy(true); setErrors({}); setMsg(null);
    const r = await staffSignIn({ email, password });
    setBusy(false);
    if (r.ok) { setStep('code'); setCode(''); } else fail(r);
  };
  const submitCode = async (e?: React.FormEvent) => {
    e?.preventDefault(); if (locked) return;
    setBusy(true); setErrors({}); setMsg(null);
    const r = await verifyStaffCode({ code, backup });
    setBusy(false);
    if (r.ok) done(r.data.person_id); else fail(r);
  };
  const chip = async (id: string) => {
    setBusy(true);
    const r = await staffSignInAs(id);
    setBusy(false);
    if (r.ok) done(id); else fail(r);
  };

  return (
    <div data-screen="STF-01" className="flex flex-col gap-3">
      <Tile pad="lg">
        <p className="text-[14px] font-semibold text-ink-3">Staff console</p>
        <h1 tabIndex={-1} className="text-[28px] leading-8 font-extrabold tracking-[-0.03em] text-ink outline-none">{step === 'creds' ? 'Staff sign-in' : backup ? 'Use a backup code' : 'Enter your code'}</h1>
        <p className="mt-1 text-[15px] text-ink-3">{step === 'creds' ? 'For ELECOM officers, college representatives, watchers and administrators.' : backup ? 'Each backup code works once.' : 'We sent a 6-digit code to your email. It works for 10 minutes.'}</p>

        <div className="mt-4 flex flex-col gap-3" aria-live="polite">
          {locked && <Callout tone="error" title="Sign-in is locked"><span className="tabular">Try again in {fmtCountdown(left)}.</span> Too many wrong tries. This protects your account.</Callout>}
          {!locked && msg && <Callout tone="error">{msg}</Callout>}
          {emailDown && step === 'code' && !backup && <Callout tone="warning" title="Email is delayed" action={<Button size="sm" variant="tonal" onClick={() => { setBackup(true); setCode(''); }}>Use a backup code</Button>}>We could not send your code. Use a backup code instead.</Callout>}
        </div>

        {step === 'creds' ? (
          <form onSubmit={submitCreds} className="mt-4 flex flex-col gap-4" noValidate>
            <TextField label="Work email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} placeholder="maria.reyes@cmu.edu.ph" disabled={locked} />
            <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} helper="At least 12 characters." disabled={locked} />
            <Checkbox checked={trust} onChange={setTrust} label="Trust this device for today" description="Useful for polling officers on voting day." />
            <Button size="lg" full type="submit" loading={busy} loadingText="Checking…" disabled={locked || !email || !password}>Continue</Button>
          </form>
        ) : (
          <form onSubmit={submitCode} className="mt-4 flex flex-col gap-4">
            {backup ? (
              <TextField label="Backup code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} error={errors.code} placeholder="7KQ4-P2XM" helper="Demo backup codes: 7KQ4-P2XM, 9TR2-L5NW, B3HD-8VCJ" autoFocus disabled={locked} />
            ) : (
              <div>
                <CodeInput value={code} onChange={setCode} label="Sign-in code" autoFocus error={!!errors.code} disabled={locked} />
                <p className="mt-2 text-[13px] text-ink-3">Demo: open the Demo inbox to read the code.</p>
              </div>
            )}
            <Button size="lg" full type="submit" loading={busy} loadingText="Checking…" disabled={locked || (backup ? code.length < 8 : code.length < 6)}>Sign in</Button>
            <div className="flex justify-between">
              <Button variant="text" onClick={() => { setBackup(!backup); setCode(''); setMsg(null); setErrors({}); }}>{backup ? 'Use the 6-digit code' : 'Use a backup code'}</Button>
              <Button variant="text" onClick={() => { setStep('creds'); setMsg(null); }}>Start over</Button>
            </div>
          </form>
        )}
        <p className="mt-4 flex items-center gap-1.5 text-[13px] text-ink-3"><Lock className="size-4 text-green" aria-hidden />Five wrong tries lock sign-in for 15 minutes.</p>
      </Tile>

      <div>
        <button type="button" aria-expanded={demo} aria-controls="demo-accounts" onClick={() => setDemo((o) => !o)} className="press flex min-h-11 w-full items-center justify-center gap-1.5 text-[14px] font-bold text-green">
          Demo accounts<ChevronDown className={cn('size-4', demo && 'rotate-180')} aria-hidden />
        </button>
        {demo && (
          <Tile pad="sm" id="demo-accounts">
            <p className="px-1 text-[13px] text-ink-3">Demo only. Signs in without the password and code.</p>
            <ListGroup className="mt-1 px-1">
              {DEMO_ACCOUNTS.map(([id, n, role]) => <ListRow className="rounded-none!" key={id} label={n} sub={role} chevron={false} onClick={() => { if (!busy) void chip(id); }} value={<ChevronRight className="size-4 text-ink-4" aria-hidden />} />)}
            </ListGroup>
          </Tile>
        )}
      </div>
    </div>
  );
}

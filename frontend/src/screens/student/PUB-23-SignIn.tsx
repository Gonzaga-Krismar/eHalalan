// PUB-23 · Sign in · /signin · P1
// Purpose: sign a registered student in with student ID + emailed 6-digit code.
// Permission: anyone. API: requestStudentCode, verifyStudentCode, resendCode.
import { useState } from 'react';
import { ChevronDown, TriangleAlert } from 'lucide-react';
import { Button, Callout, CodeInput, Tile } from '@/components/ui';
import { AccessHelp, StudentIdField, useCountdown } from '@/components/patterns/student';
import { Link, navigate } from '@/lib/router';
import { requestStudentCode, verifyStudentCode, resendCode, setActor, useScenario, useSession, useNow } from '@/mock/api';
import { STUDENT_ID_RE } from '@/mock/api';
import { cn } from '@/lib/format';
import type { ScreenProps } from '@/screenRegistry';

const SHORTCUTS = [
  { id: 'p-lea', label: 'Lea' }, { id: 'p-juan', label: 'Juan' }, { id: 'p-kim', label: 'Kim' }, { id: 'p-carlo', label: 'Carlo' },
];
const textLink = 'inline-flex min-h-11 items-center text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline';

export default function SignIn(_: ScreenProps) {
  const emailDown = useScenario('email_down');
  const { phase } = useSession();
  const now = useNow(30_000);
  const closed = phase === 'voting' && now.getHours() >= 17;
  const [step, setStep] = useState<'id' | 'code'>('id');
  const [sid, setSid] = useState('');
  const [idErr, setIdErr] = useState<string | null>(null);
  const [notRegistered, setNotRegistered] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [codeErr, setCodeErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [lockedUntil, setLockedUntil] = useState(0);
  const resend = useCountdown(60);
  const lock = useCountdown(900);

  const send = async () => {
    setIdErr(null); setNotRegistered(false);
    if (!STUDENT_ID_RE.test(sid)) { setIdErr('Use the format 21-1-04834.'); return; }
    setBusy(true);
    const r = await requestStudentCode({ student_id: sid });
    setBusy(false);
    if (!r.ok) { setIdErr(r.error.message); setNotRegistered(r.error.code === 'not_registered'); return; }
    setSentTo(r.data.sent_to); setStep('code'); setCode(''); setHelp(false); resend.start();
  };
  const verify = async (value: string) => {
    setBusy(true); setCodeErr(null);
    const r = await verifyStudentCode({ student_id: sid, code: value });
    setBusy(false);
    if (!r.ok) {
      setCodeErr(r.error.message); setCode('');
      if (r.error.code === 'locked') { lock.start(900); setLockedUntil(Date.now() + 900_000); }
      return;
    }
    navigate('/me');
  };
  const doResend = async () => {
    const r = await resendCode({ purpose: 'signin', student_id: sid });
    if (!r.ok) { setCodeErr(r.error.message); return; }
    setCodeErr(null); setCode(''); resend.start();
  };
  const locked = lockedUntil > Date.now() && lock.left > 0;
  const demo = (id: string) => { setActor(id); navigate('/me'); };

  return (
    <div data-screen="PUB-23" className="flex flex-col gap-4">
      <header className="mt-2">
        <p className="text-[0.875rem] font-semibold text-ink-3-grey">Step {step === 'id' ? 1 : 2} of 2</p>
        <h1 tabIndex={-1} className="text-[2rem] leading-9 font-extrabold tracking-[-0.035em] text-ink outline-none">Sign in</h1>
        <p className="mt-1 text-[0.9375rem] text-ink-3-grey">{step === 'id' ? "Type your student ID. We'll email you a 6-digit code." : 'Type the 6-digit code from your email.'}</p>
      </header>

      {emailDown && <Callout tone="warning" icon={<TriangleAlert />} title="Email is delayed">Email codes are delayed. You can vote at your college polling place now.</Callout>}
      {closed && <Callout tone="info" title="Voting has closed">You can still sign in to see your status.</Callout>}

      <Tile pad="lg" className="flex flex-col gap-4">
        {step === 'id' ? (
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void send(); }} noValidate>
            <StudentIdField label="Student ID" value={sid} onChange={setSid} error={idErr} helper="It's on your CMU ID. Example: 21-1-04834" autoFocus />
            {notRegistered && <p className="-mt-2 text-[0.875rem]">Not registered yet? <Link to="/register" className="font-bold text-green underline underline-offset-4">Register to vote online</Link></p>}
            <Button variant="primary" size="lg" full type="submit" loading={busy} loadingText="Sending…">Send code</Button>
          </form>
        ) : (
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-[0.9375rem] text-ink-2">We sent a code to <b className="text-ink">{sentTo}</b>. It works for 10 minutes.</p>
              <p className="mt-1 text-[0.8125rem] text-ink-3">Demo: open the Demo inbox to read the code.</p>
            </div>
            <CodeInput value={code} onChange={(v) => { setCode(v); if (v.length === 6) void verify(v); }} error={!!codeErr} label="Sign-in code" autoFocus disabled={busy || locked} />
            {locked ? <p role="alert" className="text-[0.875rem] font-semibold text-danger-fg">Too many tries. Try again in {lock.label}.</p>
              : codeErr ? <p role="alert" className="text-[0.875rem] font-semibold text-danger-fg">{codeErr}</p>
                : <p role="status" className="text-[0.875rem] text-ink-3">{busy ? 'Checking the code…' : "You'll be signed in as soon as the sixth number is typed."}</p>}
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <button type="button" disabled={resend.left > 0 || locked} onClick={doResend} className={cn(textLink, 'disabled:text-ink-3 disabled:no-underline')}>{resend.left > 0 ? `Resend in ${resend.label}` : 'Resend code'}</button>
              <button type="button" onClick={() => { setStep('id'); setCodeErr(null); }} className={textLink}>Use a different ID</button>
            </div>
            <div className="border-t border-hairline pt-1">
              <button type="button" aria-expanded={help} onClick={() => setHelp((h) => !h)} className={cn(textLink, 'gap-1.5')}>Didn't get a code?<ChevronDown className={cn('size-4 transition-transform', help && 'rotate-180')} aria-hidden /></button>
              {help && (
                <ul className="list-disc space-y-1 pb-1 pl-5 text-[0.875rem] text-ink-2">
                  <li>Check your spam or junk folder.</li>
                  <li>Wait 1 minute, then use Resend code.</li>
                  <li>Still stuck? Visit your college desk with your CMU ID, or <Link to="/help" className="font-bold text-green underline underline-offset-4">get help</Link>.</li>
                </ul>
              )}
            </div>
          </div>
        )}
      </Tile>

      <p className="text-[0.9375rem] text-ink-2">First time here? <Link to="/register" className="font-bold text-green underline underline-offset-4">Register to vote online</Link></p>
      <AccessHelp />
      <Link to="/" className={cn(textLink, 'self-start')}>Back to home</Link>

      <div className="border-t border-ink-4/30 pt-2">
        <button type="button" aria-expanded={demoOpen} onClick={() => setDemoOpen((o) => !o)} className="press inline-flex min-h-11 items-center gap-1.5 text-[0.8125rem] font-semibold text-ink-3-grey">
          Demo: sign in as a sample student<ChevronDown className={cn('size-4 transition-transform', demoOpen && 'rotate-180')} aria-hidden />
        </button>
        {demoOpen && <div className="mt-1 flex flex-wrap gap-2">{SHORTCUTS.map((s) => <Button key={s.id} variant="tonal" size="md" onClick={() => demo(s.id)}>{s.label}</Button>)}</div>}
      </div>
    </div>
  );
}

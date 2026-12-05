// STU-01 · Register step 1 · /register · P1
// Purpose: online part of registration (about 1 minute): student ID, email, code.
// Permission: anyone. API: startActivation, verifyActivationCode, changeActivationEmail, resendCode.
import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button, Callout, CodeInput, PageHeader, TextField, Tile } from '@/components/ui';
import { AccessHelp, StepList, StudentIdField, useCountdown } from '@/components/patterns/student';
import { Link, navigate } from '@/lib/router';
import { startActivation, verifyActivationCode, resendCode, changeActivationEmail, useScenario, useSession, STUDENT_ID_RE } from '@/mock/api';
import { cn } from '@/lib/format';
import type { ScreenProps } from '@/screenRegistry';

const textLink = 'inline-flex min-h-11 items-center text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline';
const taskTitle = 'text-[1.25rem] leading-7 font-extrabold tracking-[-0.02em] text-ink';

/** Form on the left, "the whole path and what you need" beside it on wide screens and below it on phones. */
function Layout({ children, aside }: { children: ReactNode; aside: ReactNode }) {
  return (
    <div data-screen="STU-01" className="mx-auto flex max-w-[560px] flex-col gap-6 lg:grid lg:max-w-[960px] lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)] lg:items-start lg:gap-10">
      <div className="min-w-0">{children}</div>
      <aside aria-label="What happens next and help" className="flex flex-col gap-3 lg:pt-8">{aside}</aside>
    </div>
  );
}

export default function Register(_: ScreenProps) {
  const { phase } = useSession();
  const emailDown = useScenario('email_down');
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [sid, setSid] = useState('');
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [errs, setErrs] = useState<{ sid?: string; email?: string; code?: string }>({});
  const [already, setAlready] = useState(false);
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);
  const resend = useCountdown(60);
  const closed = ['voting', 'counting', 'results', 'archived'].includes(phase);

  if (closed) {
    return (
      <Layout aside={<AccessHelp />}>
        <PageHeader title="Registration is closed" />
        <Tile className="flex flex-col items-start gap-3">
          <p className="text-ink-2">Registration closed on Apr 28. You can still vote on-site at your college polling place on election day. Bring your CMU ID.</p>
          <Button to="/polling-places" variant="primary" size="lg" className="max-md:w-full">Find your polling place</Button>
          <Link to="/" className={textLink}>Back to home</Link>
        </Tile>
      </Layout>
    );
  }

  const next1 = () => {
    if (!STUDENT_ID_RE.test(sid)) { setErrs({ sid: 'Use the format 21-1-04834.' }); return; }
    setErrs({}); setAlready(false); setStep(2);
  };
  const sendCode = async () => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setErrs({ email: 'Enter a valid email address.' }); return; }
    setBusy(true); setErrs({});
    const r = step === 3 ? await changeActivationEmail({ student_id: sid, email }) : await startActivation({ student_id: sid, email });
    setBusy(false);
    if (!r.ok) {
      if (r.error.code === 'not_on_list' || r.error.code === 'already_activated') { setStep(1); setAlready(r.error.code === 'already_activated'); setErrs({ sid: r.error.message }); }
      else setErrs({ email: r.error.message });
      return;
    }
    setSentTo(r.data.sent_to); setCode(''); setHelp(false); setStep(3); resend.start();
  };
  const verify = async (value: string) => {
    setBusy(true); setErrs({});
    const r = await verifyActivationCode({ student_id: sid, code: value });
    setBusy(false);
    if (!r.ok) { setErrs({ code: r.error.message }); setCode(''); return; }
    navigate('/register/qr');
  };
  const doResend = async () => {
    const r = await resendCode({ purpose: 'register', student_id: sid, email });
    if (!r.ok) { setErrs({ code: r.error.message }); return; }
    setErrs({}); setCode(''); resend.start();
  };

  return (
    <Layout aside={<>
      <h2 className="text-[1.0625rem] font-extrabold text-ink">The whole process</h2>
      <StepList label="Registration and voting steps" steps={[
        { title: 'Confirm your email online', detail: 'About 1 minute. You need your CMU ID number and an email you can open now.', state: 'now' },
        { title: 'Show a QR code at your college desk', detail: 'A short visit. Bring your CMU ID.', state: 'next' },
        { title: 'Vote online on Apr 29', detail: '8:00 AM to 5:00 PM.', state: 'next' },
      ]} />
      <AccessHelp />
    </>}>
      <PageHeader eyebrow="Step 1 of 2 · Online, about 1 minute" title="Register to vote online" sub="You need your CMU ID number and an email you can open now. Later, a short visit to your college desk." />
      {emailDown && <Callout tone="warning" className="mb-3" title="Email is delayed">Email codes are delayed. You can vote at your college polling place on election day.</Callout>}
      <Tile pad="lg" className="flex flex-col gap-4">
        {step === 1 && (
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); next1(); }} noValidate>
            <h2 className={taskTitle}>Your student ID</h2>
            <StudentIdField label="Student ID" value={sid} onChange={setSid} error={errs.sid} helper="It's on your CMU ID. Example: 21-1-04834" autoFocus />
            {(errs.sid && !already) && <p className="-mt-2 text-[0.875rem] text-ink-2">If this looks wrong, visit your college desk to fix it.</p>}
            {already && <p className="-mt-2 text-[0.875rem]">Already registered? <Link to="/signin" className="font-bold text-green underline underline-offset-4">Sign in</Link></p>}
            <Button variant="primary" size="lg" full type="submit" arrow>Continue</Button>
          </form>
        )}
        {step === 2 && (
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void sendCode(); }} noValidate>
            <h2 className={taskTitle}>Your email</h2>
            <TextField label="Your email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errs.email} helper="Any email you can open now. We'll send a 6-digit code." autoFocus />
            <p className="text-[0.8125rem] text-ink-3">We use your ID and email only to confirm you can vote. <Link to="/privacy" className="font-semibold text-green underline underline-offset-2">Privacy notice</Link></p>
            <Button variant="primary" size="lg" full type="submit" loading={busy} loadingText="Sending…">Send code</Button>
            <button type="button" onClick={() => { setErrs({}); setStep(1); }} className={cn(textLink, 'self-start')}>Back to student ID</button>
          </form>
        )}
        {step === 3 && (
          <div className="flex flex-col gap-4">
            <h2 className={taskTitle}>Type the code we emailed you</h2>
            <div>
              <p className="text-[0.9375rem] text-ink-2">We sent a code to <b className="text-ink">{sentTo}</b>. It works for 10 minutes.</p>
              <p className="mt-1 text-[0.8125rem] text-ink-3">Demo: open the Demo inbox to read the code.</p>
            </div>
            <CodeInput value={code} onChange={(v) => { setCode(v); if (v.length === 6) void verify(v); }} error={!!errs.code} label="Email code" autoFocus disabled={busy} />
            {errs.code ? <p role="alert" className="text-[0.875rem] font-semibold text-danger-fg">{errs.code}</p>
              : <p role="status" className="text-[0.875rem] text-ink-3">{busy ? 'Checking the code…' : 'We check it as soon as the sixth number is typed.'}</p>}
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <button type="button" disabled={resend.left > 0} onClick={doResend} className={cn(textLink, 'disabled:text-ink-3 disabled:no-underline')}>{resend.left > 0 ? `Resend in ${resend.label}` : 'Resend code'}</button>
              <button type="button" onClick={() => { setStep(2); setErrs({}); }} className={textLink}>Wrong email? Change it</button>
            </div>
            <div className="border-t border-hairline pt-1">
              <button type="button" onClick={() => setHelp((h) => !h)} aria-expanded={help} className={cn(textLink, 'gap-1.5')}>I didn't get the code<ChevronDown className={cn('size-4 transition-transform', help && 'rotate-180')} aria-hidden /></button>
              {help && <ul className="list-disc space-y-1 pl-5 text-[0.875rem] text-ink-2"><li>Check your spam or junk folder.</li><li>Make sure {sentTo} is the right address.</li><li>Wait 1 minute, then use Resend code.</li><li>Still stuck? Visit your college desk with your CMU ID.</li></ul>}
            </div>
          </div>
        )}
      </Tile>
      <p className="mt-3 text-[0.9375rem] text-ink-2">Already registered? <Link to="/signin" className="font-bold text-green underline underline-offset-4">Sign in</Link></p>
    </Layout>
  );
}

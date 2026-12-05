// STU-02 · Register QR / Waiting for desk check · /register/qr · P1
// Purpose: show the QR + fallback code at the college desk; updates when the desk approves.
// Permission: signed-in student. API: getMyQr (polled every 10 s).
import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Button, Callout, PageHeader, Pill, Tile } from '@/components/ui';
import { ScreenState, useToast } from '@/components/patterns';
import { AccessHelp, FakeQr, StepList } from '@/components/patterns/student';
import { useApi } from '@/lib/useApi';
import { getMyQr, useNow } from '@/mock/api';
import { Link, navigate } from '@/lib/router';
import type { ScreenProps } from '@/screenRegistry';

const SLOT = 10 * 60_000;
const textLink = 'inline-flex min-h-11 items-center text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline';

export default function RegisterQr(_: ScreenProps) {
  const q = useApi(() => getMyQr(), []);
  const toast = useToast();
  const [installHidden, setInstallHidden] = useState(false);
  const now = useNow(1000);
  const reload = q.reload;
  useEffect(() => { const id = setInterval(() => reload(), 10_000); return () => clearInterval(id); }, [reload]);

  const status = q.data?.status;
  const redirected = useRef(false);
  useEffect(() => {
    if (status === 'approved' && !redirected.current) {
      redirected.current = true;
      toast({ title: "You're ready to vote online", body: 'The desk approved your registration.', tone: 'success' });
      navigate('/me');
    }
  }, [status, toast]);

  return (
    <div data-screen="STU-02" className="mx-auto max-w-[600px] lg:max-w-[960px]">
      <ScreenState q={q}>{(d) => {
        const slot = Math.floor(now.getTime() / SLOT);
        const left = (slot + 1) * SLOT - now.getTime();
        const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
        const over = ['voting', 'counting', 'results', 'archived'].includes(d.phase);
        if (over && d.status !== 'approved') return (
          <div className="mx-auto max-w-[600px]">
            <PageHeader title="Registration is closed" />
            <Tile className="flex flex-col items-start gap-3">
              <p className="text-ink-2">Registration is closed. You can still vote at your college polling place on election day. Bring your CMU ID.</p>
              <Button to="/polling-places" variant="primary" size="lg" className="max-md:w-full">Find your polling place</Button>
              <Link to="/me" className={textLink}>Go to My status</Link>
            </Tile>
          </div>
        );
        if (d.status === 'not_started') return (
          <div className="mx-auto max-w-[600px]">
            <PageHeader title="Register to vote online" />
            <Tile className="flex flex-col items-start gap-3">
              <p className="text-ink-2">You haven't started yet. Confirm your email first, then come back for your QR code.</p>
              <Button to="/register" variant="primary" size="lg" arrow className="max-md:w-full">Start registration</Button>
            </Tile>
          </div>
        );
        const attention = d.status === 'needs_attention';
        return (
          <>
            <PageHeader eyebrow="Step 2 of 2 · Email confirmed" title="Show this QR code at your college desk" sub={`Take it to the ${d.desk_place} with your CMU ID.`} />
            {attention && (
              <Callout tone="error" className="mb-3" title={d.attention_reason === 'email_bounced' || !d.attention_reason ? "We couldn't reach your email" : 'Your registration needs a fix'}>
                Visit your college desk with your CMU ID. They will fix it with you.
              </Callout>
            )}
            <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)] lg:items-start lg:gap-10">
              <div className="flex flex-col gap-3">
                <Tile pad="lg" className="flex flex-col items-center gap-4 text-center">
                  <FakeQr seed={`${d.token}:${slot}`} />
                  <p className="text-[0.8125rem] text-ink-3">New code in <span className="tabular font-semibold text-ink-2">{mm}:{String(ss).padStart(2, '0')}</span></p>
                  <div>
                    <p className="text-[0.875rem] text-ink-3">Can't scan? Give the desk this code</p>
                    <p className="tabular text-[2.125rem] leading-10 font-extrabold tracking-[0.08em] text-ink">{d.short_code}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Pill tone={attention ? 'problem' : 'waiting'}>{attention ? 'Needs attention' : 'Waiting for desk check'}</Pill>
                  </div>
                  <p className="flex gap-6">
                    <button type="button" className={textLink} onClick={() => toast({ title: 'Saved to Photos', body: 'Your QR code is in your photo library.', tone: 'success' })}>Save to Photos</button>
                    <button type="button" className={`${textLink} min-w-11 justify-center`} onClick={() => toast({ title: 'Share sheet opened', tone: 'info' })}>Share</button>
                  </p>
                </Tile>
                <p className="text-[0.875rem] text-ink-2">This page updates by itself when the desk approves you.</p>
              </div>
              <div className="flex flex-col gap-4">
                <Tile>
                  <h2 className="text-[1.0625rem] font-extrabold text-ink">Desk details</h2>
                  <dl className="mt-1 divide-y divide-hairline text-[0.9375rem]">
                    <div className="py-2.5"><dt className="text-[0.8125rem] text-ink-3">Place</dt><dd className="font-bold text-ink">{d.desk_place}</dd><dd className="text-ink-2">{d.college_name} desk</dd></div>
                    <div className="py-2.5"><dt className="text-[0.8125rem] text-ink-3">Desk hours</dt><dd className="font-bold text-ink">{d.desk_hours}</dd></div>
                    <div className="py-2.5"><dt className="text-[0.8125rem] text-ink-3">Bring</dt><dd className="font-bold text-ink">Your CMU ID</dd><dd className="text-ink-2">The desk checks it matches your student ID.</dd></div>
                  </dl>
                  <p className="text-[0.8125rem] text-ink-3">Registration closes Apr 28, 5:00 PM.</p>
                </Tile>
                <StepList label="Registration and voting steps" steps={[
                  { title: 'Confirm your email online', state: 'done' },
                  { title: 'Show a QR code at your college desk', state: 'now' },
                  { title: 'Vote online on Apr 29', detail: '8:00 AM to 5:00 PM.', state: 'next' },
                ]} />
                <p className="flex flex-wrap gap-x-6"><Link to="/me" className={textLink}>Go to My status</Link><Link to="/register" className={textLink}>Wrong email? Change it</Link></p>
                <AccessHelp />
                {!installHidden && (
                  <div className="flex items-center justify-between gap-3 border-t border-ink-4/30 pt-2">
                    <p className="text-[0.875rem] text-ink-2">Open your QR code faster next time. <button type="button" className="min-h-11 font-bold text-green underline underline-offset-4" onClick={() => { toast({ title: 'Added to your home screen', tone: 'success' }); setInstallHidden(true); }}>Install app</button></p>
                    <button type="button" aria-label="Dismiss" onClick={() => setInstallHidden(true)} className="press inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-3"><X className="size-5" /></button>
                  </div>
                )}
              </div>
            </div>
          </>
        );
      }}</ScreenState>
    </div>
  );
}

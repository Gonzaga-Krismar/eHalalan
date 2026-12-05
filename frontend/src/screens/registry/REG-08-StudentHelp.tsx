// REG-08 · Student help · /console/registry/help/:studentId · P2
// Purpose: help one student whose code or email did not work.
// Permission: Registry · Manage. API: getStudentHelp, changeStudentEmail, resendStudentCode, resetStudentActivation.
import { useState } from 'react';
import { ArrowLeft, Mail } from 'lucide-react';
import { PageHeader, Tile, Button, TextField, TextArea, Checkbox, Callout } from '@/components/ui';
import { ScreenState, Dialog, ConfirmDialog, useToast } from '@/components/patterns';
import { ActivationPill } from '@/components/patterns/registry/ActivationPill';
import { useApi } from '@/lib/useApi';
import { cn, fmtDateTime } from '@/lib/format';
import { getStudentHelp, changeStudentEmail, resendStudentCode, resetStudentActivation } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

const DELIVERY: Record<string, string> = { sent: 'Sent', delivered: 'Delivered', bounced: 'Bounced' };

export default function StudentHelp({ params }: ScreenProps) {
  const sid = params.studentId;
  const q = useApi(() => getStudentHelp(sid), [sid]);
  const toast = useToast();
  const [change, setChange] = useState(false);
  const [reset, setReset] = useState(false);
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [checked, setChecked] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);

  const submitChange = async () => {
    setBusy(true);
    const r = await changeStudentEmail({ student_id: sid, new_email: email, id_checked: checked, reason });
    setBusy(false);
    if (!r.ok) { setErrs(r.error.fields ?? { form: r.error.message }); return; }
    setChange(false); setEmail(''); setReason(''); setChecked(false);
    toast({ title: 'Email changed', body: `A new code was sent to ${r.data.email_masked}.` });
  };
  const resend = async () => {
    setResending(true);
    const r = await resendStudentCode({ student_id: sid });
    setResending(false);
    toast(r.ok ? { title: 'Code sent', body: `Sent to ${r.data.to}. See the Demo inbox.` } : { title: "Couldn't send", body: r.error.message, tone: 'error' });
  };

  return (
    <div data-screen="REG-08">
      <Button variant="text" to="/console/registry" icon={<ArrowLeft className="size-4" aria-hidden />}>Voter list</Button>
      <PageHeader eyebrow="Student help" title={q.data?.voter.name ?? 'Student help'} sub={q.data ? <span className="tabular">{q.data.voter.masked_id} · {q.data.voter.college_name} · {q.data.voter.program}, year {q.data.voter.year_level}</span> : undefined} />
      <ScreenState q={q}>{(d) => {
        const hasEmail = !!d.email_masked;
        const likely = d.bounced || !hasEmail ? 'change' : 'resend';
        const options = [
          { key: 'change', title: 'The email is wrong', text: 'Check their CMU ID, then change the email. A new code is sent.', button: <Button variant={likely === 'change' ? 'primary' : 'tonal'} className="w-full md:w-auto" onClick={() => { setErrs({}); setChange(true); }}>Change email</Button> },
          { key: 'resend', title: 'The code did not arrive', text: hasEmail ? `Send the code again to ${d.email_masked}.` : 'There is no email yet, so there is nothing to send.', button: <Button variant={likely === 'resend' ? 'primary' : 'tonal'} className="w-full md:w-auto" loading={resending} loadingText="Sending…" onClick={() => void resend()} disabled={!hasEmail}>Resend code</Button> },
          { key: 'reset', title: 'Start over', text: d.voter.activation_status === 'not_started' ? 'They have not started registering.' : 'Cancels their requests. They must register again.', button: <Button variant="destructive" className="w-full md:w-auto" onClick={() => { setErrs({}); setReason(''); setReset(true); }} disabled={d.voter.activation_status === 'not_started'}>Reset activation</Button> },
        ].sort((x, y) => Number(y.key === likely) - Number(x.key === likely));
        return (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-5">
            <Tile aria-labelledby="help-h">
              <ActivationPill status={d.voter.activation_status} />
              <h2 id="help-h" className="mt-3 text-[20px] font-extrabold tracking-[-0.02em] text-ink">What is the problem?</h2>
              {d.bounced && <Callout tone="error" title="The last code bounced" className="mt-3">The email address may be wrong. Check their CMU ID, then change the email.</Callout>}
              <p className="mt-2 flex items-center gap-2 text-[15px] text-ink-2"><Mail className="size-[18px] text-green" aria-hidden />{d.email_masked ?? 'No email yet'}</p>
              <ul className="mt-2 divide-y divide-hairline">
                {options.map((o) => (
                  <li key={o.key} className="flex flex-col gap-2 py-3.5 md:flex-row md:items-center md:justify-between md:gap-4">
                    <div className="min-w-0"><p className="font-bold text-ink">{o.title}</p><p className="text-[14px] text-ink-3">{o.text}</p></div>
                    <div className="shrink-0">{o.button}</div>
                  </li>
                ))}
              </ul>
            </Tile>
            <Tile aria-labelledby="sent-h">
              <h2 id="sent-h" className="text-[18px] font-extrabold tracking-[-0.02em] text-ink">Emails sent</h2>
              {d.deliveries.length === 0 ? <p className="mt-1 text-[14px] text-ink-3">No emails sent yet.</p> : (
                <ul className="mt-1 divide-y divide-hairline">
                  {d.deliveries.map((x, i) => (
                    <li key={i} className="py-3 text-[14px]">
                      <p className="flex justify-between gap-3"><span className="font-semibold text-ink">{x.kind}</span><span className={cn('font-bold', x.status === 'bounced' ? 'text-danger-fg' : 'text-ink-2')}>{DELIVERY[x.status]}</span></p>
                      <p className="tabular text-[13px] text-ink-3">{x.to} · {fmtDateTime(x.at)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Tile>
          </div>
        );
      }}</ScreenState>
      <Dialog open={change} onClose={() => setChange(false)} title="Change email"
        footer={<><Button variant="secondary" className="bg-field" onClick={() => setChange(false)}>Cancel</Button><Button loading={busy} loadingText="Saving…" onClick={() => void submitChange()}>Change and send code</Button></>}>
        <div className="flex flex-col gap-4">
          <Checkbox checked={checked} onChange={setChecked} label="I checked their CMU ID" />
          {errs.id_checked && <p role="alert" className="-mt-2 text-[13px] font-semibold text-danger-fg">{errs.id_checked}</p>}
          <TextField label="New email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errs.new_email} />
          <TextArea label="Reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} error={errs.reason} />
          {errs.form && <Callout tone="error">{errs.form}</Callout>}
        </div>
      </Dialog>
      <ConfirmDialog open={reset} onClose={() => setReset(false)} title="Reset this student’s registration?" body="Their pending and approved requests are cancelled and they must register again. The reason goes in the incident note."
        confirmLabel="Reset activation" tone="destructive" confirmingLabel="Resetting…"
        onConfirm={async () => { const r = await resetStudentActivation({ student_id: sid, reason: reason || 'Reset at the desk' }); if (!r.ok) return r.error.message; toast({ title: 'Registration reset' }); return true; }}>
        <TextArea label="Reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
      </ConfirmDialog>
    </div>
  );
}

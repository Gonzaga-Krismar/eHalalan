// CAN-05 · Wizard 4 of 5 Contact details + 5 of 5 Review and submit + receipt · /me/candidacy/file/contact · /review · P1
// Purpose: last details, review, file, and show the receipt. Permission: signed-in student. API: getMyApplication, saveDraft, submitApplication.
import { useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Button, Callout, PageHeader, Segmented, Tile, TextField } from '@/components/ui';
import { ConfirmDialog } from '@/components/patterns';
import { StepList } from '@/components/patterns/student';
import { FilingGate, WizardFrame, useAutosave, stepPath, type MyApp } from '@/components/patterns/candidacy/Wizard';
import { Link, navigate } from '@/lib/router';
import { saveDraft, submitApplication } from '@/mock/api';
import type { ScreenProps } from '@/screenRegistry';

type Receipt = { reference: string; text: string };

function Contact({ d }: { d: MyApp }) {
  const a = d.application;
  const [mobile, setMobile] = useState(a?.contact.mobile ?? '');
  const [pref, setPref] = useState<'email' | 'mobile'>(a?.contact.preferred ?? 'email');
  const [err, setErr] = useState<string | null>(null);
  const patch = { contact: { mobile: mobile.trim() || undefined, preferred: pref } };
  const save = useAutosave(patch, JSON.stringify(patch));
  const next = async () => {
    if (pref === 'mobile' && !/^(\+63|0)9\d{9}$/.test(mobile.replace(/[\s-]/g, ''))) { setErr('Enter a mobile number like 0917 123 4567, or choose email.'); document.getElementById('can-mobile')?.focus(); return; }
    await saveDraft({ ...patch, draft_step: 5 });
    navigate(stepPath(5));
  };
  return (
    <WizardFrame id="CAN-05" step={4} eyebrow="Certificate of candidacy" title="Contact details" save={save} back={stepPath(3)} next={{ label: 'Save and continue', onClick: next }}>
      <Tile className="flex flex-col gap-4">
        <p className="text-[0.875rem] text-ink-2">Only ELECOM sees these. They are never shown on your public profile.</p>
        <div>
          <p className="mb-1.5 text-[0.875rem] font-bold text-ink">How should ELECOM contact you?</p>
          <Segmented label="How should ELECOM contact you?" value={pref} onChange={(v) => { setPref(v); setErr(null); }} options={[{ value: 'email', label: 'Email' }, { value: 'mobile', label: 'Mobile' }]} />
        </div>
        <TextField id="can-mobile" label="Mobile number" optional={pref !== 'mobile'} inputMode="tel" autoComplete="tel" value={mobile} onChange={(e) => { setMobile(e.target.value); setErr(null); }} error={err} helper="Example: 0917 123 4567" />
      </Tile>
    </WizardFrame>
  );
}

function Section({ title, step, children }: { title: string; step: number; children: ReactNode }) {
  return (
    <section className="py-3.5 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[0.875rem] font-semibold text-ink-3">{title}</h2>
        <Link to={stepPath(step)} aria-label={`Change ${title.toLowerCase()}`} className="inline-flex min-h-11 min-w-11 items-center justify-end text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline">Change</Link>
      </div>
      <div className="text-[0.9375rem] break-words text-ink">{children}</div>
    </section>
  );
}

function Review({ d, onFiled }: { d: MyApp; onFiled: (r: Receipt) => void }) {
  const a = d.application ?? { documents: [], profile: { bio: '', platform: '', photo_ready: false }, contact: { preferred: 'email' as const, mobile: undefined }, position_id: '' };
  const [open, setOpen] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const missingDocs = d.requirements.filter((r) => r.required && (a.documents.find((x) => x.requirement_id === r.id)?.status ?? 'missing') === 'missing');
  const problems = [
    !a.position_id && { step: 1, text: 'Choose a position.' },
    !a.profile.bio.trim() && { step: 2, text: 'Write a short bio.' },
    missingDocs.length > 0 && { step: 3, text: `Upload ${missingDocs.length} more ${missingDocs.length > 1 ? 'documents' : 'document'}: ${missingDocs.map((r) => r.name).join(', ')}.` },
  ].filter(Boolean) as Array<{ step: number; text: string }>;
  const first = problems[0];
  const points = a.profile.platform.split(';').map((s) => s.trim()).filter(Boolean);
  const doSubmit = async () => {
    const r = await submitApplication();
    if (!r.ok) { setErrs(r.error.fields ?? {}); return r.error.message; }
    onFiled(r.data);
    return true;
  };
  return (
    <WizardFrame id="CAN-05" step={5} eyebrow="Certificate of candidacy" title="Review and submit" back={stepPath(4)}
      next={first ? { label: `Go to step ${first.step}`, onClick: () => navigate(stepPath(first.step)) } : { label: 'Submit', onClick: () => setOpen(true) }}>
      {first && (
        <Callout tone="warning" title="Finish these before you submit">
          <ul className="list-disc pl-5">{problems.map((p) => <li key={p.step}>Step {p.step}: {p.text}</li>)}</ul>
        </Callout>
      )}
      {Object.values(errs).map((m) => <Callout key={m} tone="error">{m}</Callout>)}
      <Tile>
        <div className="divide-y divide-hairline">
          <Section title="Position and party" step={1}><p className="font-bold">{d.position?.name ?? 'Not chosen'}</p><p>{d.party?.name ?? 'Independent'}</p></Section>
          <Section title="Profile" step={2}>
            <p>{a.profile.bio || 'Bio not written'}</p>
            {points.length > 0 && <ul className="mt-1.5 list-disc pl-5">{points.map((p) => <li key={p}>{p}</li>)}</ul>}
            <p className="mt-1.5 text-ink-3">{a.profile.photo_ready ? 'Photo added' : 'No photo added'}</p>
          </Section>
          <Section title="Documents" step={3}>
            <p className="font-bold">{d.requirements.length - missingDocs.length} of {d.requirements.length} uploaded</p>
            <ul className="mt-1">{d.requirements.map((r) => {
              const has = (a.documents.find((x) => x.requirement_id === r.id)?.status ?? 'missing') !== 'missing';
              return <li key={r.id} className="flex items-start gap-2">{has ? <Check className="mt-1 size-4 shrink-0 text-green" aria-hidden /> : <span aria-hidden className="w-4 shrink-0 text-center">–</span>}<span>{r.name}{!has && <span className="font-semibold text-wait-fg"> · missing</span>}</span></li>;
            })}</ul>
          </Section>
          <Section title="Contact details" step={4}><p>ELECOM contacts you by <b>{a.contact.preferred === 'mobile' ? 'mobile' : 'email'}</b>.</p>{a.contact.mobile && <p>Mobile: <span className="tabular">{a.contact.mobile}</span></p>}</Section>
        </div>
      </Tile>
      <p className="text-[0.875rem] text-ink-2">After you submit, ELECOM reviews your documents. Filing is not approval.</p>
      <ConfirmDialog open={open} onClose={() => setOpen(false)} title="Submit your application?" body="ELECOM will start reviewing it, and you can't change your answers unless they ask you to fix something." confirmLabel="Submit" confirmingLabel="Submitting…" onConfirm={doSubmit} />
    </WizardFrame>
  );
}

export default function ContactReview({ path }: ScreenProps) {
  const isReview = path.endsWith('/review');
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  if (receipt) {
    return (
      <div data-screen="CAN-05" className="mx-auto max-w-[640px]">
        <PageHeader eyebrow="Certificate of candidacy" title="Application filed" />
        <Tile pad="lg" className="flex flex-col gap-4">
          <Check className="size-10 text-green" strokeWidth={2.6} aria-hidden />
          <p className="text-[1.375rem] leading-7 font-extrabold tracking-[-0.02em] text-ink" role="status">{receipt.text}</p>
          <p className="text-ink-2">Keep this reference. ELECOM tells you what happens in your tracker and by email.</p>
          <StepList label="What happens next" steps={[
            { title: 'ELECOM reviews your documents' },
            { title: 'If something needs fixing, your tracker shows what and by when' },
            { title: 'After online approval, you bring your hardcopy to ELECOM' },
          ]} />
          <Button size="lg" full arrow to="/me/candidacy">Track my application</Button>
        </Tile>
      </div>
    );
  }
  return <FilingGate holdRedirect={false}>{(d) => (isReview ? <Review d={d} onFiled={setReceipt} /> : <Contact d={d} />)}</FilingGate>;
}

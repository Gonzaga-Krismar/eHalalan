// STU-04 · Report a problem with my info · /me/correction · P2
// Purpose: ask the desk to fix college, program/year, or a missing name. One open request at a time.
// Permission: signed-in student. API: submitCorrection, getMyCorrection, getMyStatus.
import { useState } from 'react';
import { Button, PageHeader, Pill, RadioGroup, TextArea, Tile, type PillTone } from '@/components/ui';
import { ScreenState, useToast } from '@/components/patterns';
import { StepList } from '@/components/patterns/student';
import { useApi } from '@/lib/useApi';
import { Link } from '@/lib/router';
import { getMyCorrection, getMyStatus, submitCorrection } from '@/mock/api';
import { fmtDateTime } from '@/lib/format';
import type { Correction } from '@/data/types';
import type { ScreenProps } from '@/screenRegistry';

const TYPES: Array<{ value: Correction['type']; label: string; description: string }> = [
  { value: 'wrong_college', label: 'Wrong college', description: 'My college on the voter list is not correct.' },
  { value: 'wrong_program_year', label: 'Wrong program or year', description: 'My program or year level is not correct.' },
  { value: 'not_on_list', label: "I'm not on the list", description: 'I am enrolled but my name is missing.' },
];
const STATUS: Record<Correction['status'], { tone: PillTone; label: string }> = {
  submitted: { tone: 'review', label: 'Submitted' }, reviewed: { tone: 'review', label: 'Reviewed' }, second_approval: { tone: 'review', label: 'Waiting for a second check' },
  applied: { tone: 'ready', label: 'Fixed' }, rejected: { tone: 'problem', label: 'Not changed' },
};

/** What the voter list says today, so the student can compare before asking for a change. */
function OnTheList() {
  const q = useApi(() => getMyStatus(), []);
  if (!q.data) return null;
  const { voter, person } = q.data;
  return (
    <Tile>
      <h2 className="text-[1.0625rem] font-extrabold text-ink">What the voter list says now</h2>
      <dl className="mt-1 divide-y divide-hairline">
        {[['College', voter ? `College ${voter.college_id.replace('col-', '').toUpperCase()}` : 'Not listed'], ['Program', person.program ?? 'Not listed'], ['Year', person.year_level ? `Year ${person.year_level}` : 'Not listed']].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 py-2.5 text-[0.9375rem]"><dt className="text-ink-3">{k}</dt><dd className="text-right font-bold text-ink">{v}</dd></div>
        ))}
      </dl>
    </Tile>
  );
}

export default function CorrectionScreen(_: ScreenProps) {
  const q = useApi(() => getMyCorrection(), []);
  const toast = useToast();
  const [type, setType] = useState<Correction['type'] | null>(null);
  const [details, setDetails] = useState('');
  const [typeErr, setTypeErr] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!type) { setTypeErr('Choose what is wrong.'); document.querySelector<HTMLInputElement>('input[name="ctype"]')?.focus(); return; }
    setBusy(true); setErr(null); setTypeErr(null);
    const r = await submitCorrection({ type, details });
    setBusy(false);
    if (!r.ok) { setErr(r.error.message); return; }
    toast({ title: 'Request sent', body: 'Bring your COR to your college desk.', tone: 'success' }); q.reload();
  };
  return (
    <div data-screen="STU-04" className="mx-auto max-w-[640px] lg:max-w-[960px]">
      <PageHeader eyebrow="Your voter record" title="Report a problem with my info" />
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6">
        <ScreenState q={q}>{(open) => open ? (
          <Tile className="flex flex-col items-start gap-3">
            <div className="flex w-full items-center justify-between gap-3"><h2 className="font-bold text-ink">{TYPES.find((t) => t.value === open.type)?.label}</h2><Pill tone={STATUS[open.status].tone}>{STATUS[open.status].label}</Pill></div>
            <p className="text-ink-2">{open.details}</p>
            <p className="text-[0.8125rem] text-ink-3">Sent {fmtDateTime(open.created_at)}.{open.reason ? ` ${open.reason}` : ''}</p>
            <p className="font-bold text-ink">Next: bring your COR (Certificate of Registration) to your college desk so they can check it.</p>
            <Button to="/me" variant="primary" size="lg" className="max-md:w-full">Back to My status</Button>
          </Tile>
        ) : (
          <Tile pad="lg" className="flex flex-col gap-4">
            <div>
              <RadioGroup name="ctype" label="What is wrong?" options={TYPES} value={type} onChange={(v) => { setType(v); setTypeErr(null); }} />
              {typeErr && <p role="alert" className="mt-1 text-[0.8125rem] font-semibold text-danger-fg">{typeErr}</p>}
            </div>
            <TextArea label="Tell us more" value={details} onChange={(e) => setDetails(e.target.value)} error={err} helper="At least 10 characters. For example: my college should be College C." />
            <Button variant="primary" size="lg" full loading={busy} loadingText="Sending…" onClick={submit}>Send to the desk</Button>
            <Link to="/me" className="inline-flex min-h-11 items-center justify-center text-[0.9375rem] font-bold text-green underline-offset-4 hover:underline">Cancel</Link>
          </Tile>
        )}</ScreenState>
        <div className="flex flex-col gap-4">
          <OnTheList />
          <StepList label="What happens next" steps={[
            { title: 'Send your request here' },
            { title: 'Bring your COR to your college desk', detail: 'COR means Certificate of Registration.' },
            { title: 'The desk checks it', detail: 'This page shows where your request is. The decision comes as a notice.' },
          ]} />
        </div>
      </div>
    </div>
  );
}

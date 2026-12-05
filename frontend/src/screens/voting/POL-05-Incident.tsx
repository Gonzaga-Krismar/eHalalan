// POL-05 · Incident report · /polling/incident · P2
// Purpose: log anything unusual at the polling place; it appears in Records → Cases (REC-01) as an incident.
// Permission: polling officer. API: reportIncident, listPlaceIncidents.
import { useState, type FormEvent } from 'react';
import { ArrowLeft, CircleCheck } from 'lucide-react';
import { Button, CASE_STEP_LABEL, ErrorSummary, PageHeader, SelectField, TextArea, TextField, Tile } from '@/components/ui';
import { ScreenState } from '@/components/patterns';
import { useLockRedirect } from '@/components/patterns/voting/useLockRedirect';
import { useApi } from '@/lib/useApi';
import { Link } from '@/lib/router';
import { fmtDateTime } from '@/lib/format';
import { INCIDENT_TYPES, listPlaceIncidents, reportIncident, useNow } from '@/mock/api';

const SHOWN = 3;

export default function Incident() {
  const list = useApi(() => listPlaceIncidents(), []);
  const locked = useLockRedirect(list);
  const [all, setAll] = useState(false);
  return (
    <div data-screen="POL-05">
      <Link to="/polling" className="mb-1 inline-flex min-h-11 items-center gap-2 rounded-lg text-[15px] font-bold text-green"><ArrowLeft className="size-[18px]" aria-hidden />Back to check-in</Link>
      <PageHeader eyebrow="Polling place" title="Report an incident" sub="ELECOM sees it right away." />
      {!locked && (
        <div className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-7"><Form /></div>
          <section aria-labelledby="reported" className="min-w-0 md:col-span-5">
            <h2 id="reported" className="mb-2 text-[18px] font-extrabold tracking-[-0.02em] text-ink">Reported from this place</h2>
            <ScreenState q={list} empty={(d) => d.length === 0} emptyView={<p className="text-[15px] text-ink-3-grey">Nothing reported yet. A report you send appears here with its reference number.</p>}>
              {(rows) => (
                <>
                  <ul className="divide-y divide-hairline rounded-tile bg-tile px-5">
                    {(all ? rows : rows.slice(0, SHOWN)).map((r) => (
                      <li key={r.id} className="py-3">
                        <p className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="tabular text-[15px] font-extrabold text-ink">{r.reference}</span><span className="text-[14px] font-bold text-ink-2">{CASE_STEP_LABEL[r.step]}</span></p>
                        <p className="mt-1 text-[15px] break-words text-ink-2">{r.description}</p>
                        <p className="tabular text-[13px] text-ink-3">Sent {fmtDateTime(r.at)}</p>
                      </li>
                    ))}
                  </ul>
                  {rows.length > SHOWN && <Button variant="text" aria-expanded={all} onClick={() => setAll((a) => !a)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</Button>}
                </>
              )}
            </ScreenState>
          </section>
        </div>
      )}
    </div>
  );
}

function Form() {
  const now = useNow(60_000);
  const hhmm = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Manila' });
  const [type, setType] = useState('');
  const [description, setDescription] = useState('');
  const [time, setTime] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrors({}); setMessage(null);
    const r = await reportIncident({ type, description, time: time ?? hhmm });
    setBusy(false);
    if (!r.ok) { setErrors(r.error.fields ?? {}); if (!r.error.fields) setMessage(r.error.message); return; }
    setSent(r.data.reference); setType(''); setDescription(''); setTime(null);
  };

  if (sent) {
    return (
      <Tile aria-live="polite" className="flex flex-col items-start gap-3">
        <CircleCheck className="size-12 text-green" aria-hidden />
        <h2 className="text-[26px] leading-8 font-extrabold tracking-[-0.03em] text-ink">Report sent</h2>
        <p className="text-[17px] text-ink-2">Reference <span className="tabular font-extrabold text-ink">{sent}</span></p>
        <p className="text-[15px] text-ink-2">It is now in the ELECOM case list as an incident.</p>
        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <Button size="lg" to="/polling">Back to check-in</Button>
          <Button size="lg" variant="secondary" className="bg-field!" onClick={() => setSent(null)}>Report another</Button>
        </div>
      </Tile>
    );
  }
  return (
    <Tile as="form" onSubmit={submit} className="flex flex-col gap-4">
      <ErrorSummary errors={Object.entries(errors).map(([k, message]) => ({ id: `inc-${k}`, message }))} />
      <SelectField id="inc-type" label="What happened" value={type} onChange={(e) => setType(e.target.value)} error={errors.type}>
        <option value="">Choose one</option>
        {INCIDENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
      </SelectField>
      <TextArea id="inc-description" label="Description" value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description}
        helper="At least 10 characters. Don't write full student ID numbers, or how you think anyone voted." />
      <TextField id="inc-time" label="Time it happened" type="time" value={time ?? hhmm} onChange={(e) => setTime(e.target.value)} error={errors.time} helper="Today. Filled in with the time now." wrapClassName="sm:max-w-[260px]" />
      {message && <p role="alert" className="text-[14px] font-semibold text-danger-fg">{message}</p>}
      <Button type="submit" size="lg" className="sm:self-start sm:min-w-[220px]" loading={busy} loadingText="Sending…">Send report</Button>
    </Tile>
  );
}

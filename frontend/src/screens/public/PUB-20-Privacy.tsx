// PUB-20 · Privacy and DPO request · /privacy · P3. API: submitPrivacyRequest.
// The notice is reading text; the request form is the one region you act in.
import { useState } from 'react';
import { Button, Callout, ErrorSummary, PageHeader, RadioGroup, TextArea, TextField, Tile } from '@/components/ui';
import { useToast } from '@/components/patterns';
import { GroupTitle } from '@/components/patterns/public';
import { submitPrivacyRequest } from '@/mock/api';

export default function Privacy() {
  const toast = useToast();
  const [type, setType] = useState<'access' | 'correction' | 'deletion'>('access');
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [details, setDetails] = useState('');
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [ref, setRef] = useState<string | null>(null);
  const send = async () => {
    setBusy(true);
    const r = await submitPrivacyRequest({ type, name, email, details });
    setBusy(false);
    if (r.ok) { setRef(r.data.reference); setErr({}); toast({ title: 'Request received', body: `Reference ${r.data.reference}`, tone: 'success' }); }
    else setErr(r.error.fields ?? { form: r.error.message });
  };
  const again = () => { setRef(null); setDetails(''); setType('access'); };
  return (
    <div data-screen="PUB-20">
      <PageHeader eyebrow="Your data" title="Privacy" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        <section className="lg:col-span-6">
          <GroupTitle className="mb-3">How we use your data</GroupTitle>
          <ul className="flex max-w-[68ch] list-disc flex-col gap-3 pl-5 text-[16px] leading-6 text-ink-2">
            <li>We keep the voter list, your email for codes, and a record that you voted.</li>
            <li>We never record which candidates you chose. Your ballot cannot be linked to you.</li>
            <li>Data is used only to run the election and kept for the period in the Election Code.</li>
            <li>You may ask to see, correct, or delete your data. The Data Protection Officer (DPO) replies within 15 days.</li>
          </ul>
        </section>
        <Tile className="lg:col-span-6">
          <GroupTitle className="mb-3">Ask the Data Protection Officer</GroupTitle>
          {ref ? (
            <>
              <Callout tone="success" title="Request received">Your reference is <b className="tabular">{ref}</b>. We sent a confirmation to your email (see the Demo inbox).</Callout>
              <Button variant="text" className="mt-2" onClick={again}>Send another request</Button>
            </>
          ) : (
            <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); send(); }} noValidate>
              <ErrorSummary errors={Object.entries(err).map(([id, message]) => ({ id: `priv-${id}`, message }))} />
              <RadioGroup name="dpo-type" label="What do you need?" value={type} onChange={setType} options={[{ value: 'access', label: 'See my data' }, { value: 'correction', label: 'Correct my data' }, { value: 'deletion', label: 'Delete my data' }]} />
              <TextField id="priv-name" label="Your name" value={name} onChange={(e) => setName(e.target.value)} error={err.name} />
              <TextField id="priv-email" label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={err.email} />
              <TextArea label="Details" optional value={details} onChange={(e) => setDetails(e.target.value)} />
              <Button type="submit" loading={busy} loadingText="Sending…" className="self-start">Send request</Button>
            </form>
          )}
        </Tile>
      </div>
    </div>
  );
}

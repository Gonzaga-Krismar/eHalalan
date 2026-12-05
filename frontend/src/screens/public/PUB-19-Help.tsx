// PUB-19 · Help and report a problem · /help (?topic=access opens accessibility help) · P3.
// Organised by what the person is stuck on; details open on demand. No sign-in needed.
// API: getHelpState, listColleges, getMyStatus, submitHelpReport.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button, Callout, ErrorSummary, PageHeader, SelectField, TextArea, TextField, Tile } from '@/components/ui';
import { useToast } from '@/components/patterns';
import { GroupTitle } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { getHelpState, getMyStatus, listColleges, submitHelpReport, useSession } from '@/mock/api';
import { Link } from '@/lib/router';
import type { ScreenProps } from '@/screenRegistry';

// domain-rules §5
const LADDER = ['Wait 2 minutes. Emails can be slow.', 'Check your spam or junk folder.', 'Check that you typed your email correctly.', 'Ask for a new code. The old one stops working.', 'Still nothing? Visit your college desk with your CMU ID. They can help you in person.'];

const linkCls = 'flex min-h-11 w-fit items-center font-bold text-green underline underline-offset-2';

function Topic({ id, title, line, open, onToggle, children }: { id: string; title: string; line: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div id={`topic-${id}`}>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={`panel-${id}`} onClick={onToggle} className="press flex min-h-16 w-full items-center justify-between gap-3 rounded-xl px-2 py-3 text-left">
          <span><span className="block text-[17px] font-extrabold text-ink">{title}</span><span className="block text-[14px] font-normal text-ink-3">{line}</span></span>
          <ChevronDown className={`size-5 shrink-0 text-green transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
        </button>
      </h3>
      {open && <div id={`panel-${id}`} className="px-2 pt-1 pb-4 text-[16px] text-ink-2">{children}</div>}
    </div>
  );
}

export default function Help({ query }: ScreenProps) {
  const toast = useToast();
  const wanted = query.get('topic');
  const [open, setOpen] = useState<Record<string, boolean>>(() => (wanted ? { [wanted]: true } : {}));
  const first = useRef(true);
  useEffect(() => {
    if (!wanted) return;
    setOpen((o) => ({ ...o, [wanted]: true }));
    // Coming from a link to one topic: bring it into view (after the page's own focus handling).
    const t = setTimeout(() => {
      const el = document.getElementById(`topic-${wanted}`);
      el?.scrollIntoView({ block: 'start' });
      el?.querySelector('button')?.focus({ preventScroll: true });
    }, first.current ? 150 : 0);
    first.current = false;
    return () => clearTimeout(t);
  }, [wanted]);
  const toggle = (id: string) => setOpen((o) => ({ ...o, [id]: !o[id] }));

  const state = useApi(() => getHelpState(), []);
  const colleges = useApi(() => listColleges(), []);
  const { user, is_student } = useSession();
  const me = useApi(() => getMyStatus(), [user?.id]);
  const desk = is_student && me.data ? colleges.data?.find((c) => c.id === user?.college_id) : undefined;

  const [topic, setTopic] = useState('code');
  const [details, setDetails] = useState('');
  const [contact, setContact] = useState('');
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [ref, setRef] = useState<string | null>(null);
  const send = async () => {
    setBusy(true);
    const r = await submitHelpReport({ topic, details, contact });
    setBusy(false);
    if (r.ok) { setRef(r.data.reference); setErr({}); toast({ title: 'Report sent', body: `Reference ${r.data.reference}`, tone: 'success' }); }
    else setErr(r.error.fields ?? { form: r.error.message });
  };
  const again = () => { setRef(null); setDetails(''); setTopic('code'); };

  return (
    <div data-screen="PUB-19">
      <PageHeader eyebrow="ELECOM" title="Help" sub="What do you need help with? You don't need to sign in." />
      {state.data?.email_delayed && <Callout tone="warning" className="mb-3" title="Email codes are delayed">You can vote at your college polling place now.</Callout>}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:items-start lg:gap-4">
        <Tile pad="sm">
          <div className="divide-y divide-hairline">
            <Topic id="code" title="My code didn't arrive" line="Five things to try, in order." open={!!open.code} onToggle={() => toggle('code')}>
              <ol className="flex flex-col gap-3">{LADDER.map((s, i) => <li key={s} className="flex gap-3"><span className="tabular w-4 shrink-0 font-extrabold text-green" aria-hidden>{i + 1}</span>{s}</li>)}</ol>
            </Topic>
            <Topic id="access" title="Accessibility help" line="Seeing, hearing, reading or using the screen." open={!!open.access} onToggle={() => toggle('access')}>
              <ul className="flex flex-col gap-3">
                <li><b className="block text-ink">Need help to vote?</b>At a polling place, tell the officer. Assisted voting is available, and the voting screen there has larger text and can read aloud.</li>
                <li><b className="block text-ink">Using a screen reader or keyboard?</b>The online ballot works with both.</li>
                <li><b className="block text-ink">Want larger text or to listen to the steps?</b>The Voter guide has both.<Link to="/guide" className={linkCls}>Open the Voter guide</Link></li>
                {user && is_student && <li><b className="block text-ink">Larger text on every page</b>Turn it on in your account.<Link to="/me/account" className={linkCls}>Open Account</Link></li>}
              </ul>
            </Topic>
            <Topic id="person" title="Talk to someone" line="ELECOM office or your college desk." open={!!open.person} onToggle={() => toggle('person')}>
              <p><b className="block text-ink">ELECOM Office</b>Student Center, Room 2 · 8 AM – 5 PM</p>
              <p className="mt-3"><b className="block text-ink">Your college desk</b>{desk ? `${desk.polling_place} · ${desk.desk_hours}` : 'Every college has a help desk in its lobby. Bring your CMU ID.'}</p>
              <Link to="/polling-places" className={linkCls}>See all college desks</Link>
            </Topic>
          </div>
        </Tile>
        <Tile>
          <GroupTitle className="mb-3">Report a problem</GroupTitle>
          {ref ? (
            <>
              <Callout tone="success" title="We got your report">Your reference is <b className="tabular">{ref}</b>. Keep it if you contact us again.</Callout>
              <Button variant="text" className="mt-2" onClick={again}>Send another report</Button>
            </>
          ) : (
            <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); send(); }} noValidate>
              <ErrorSummary errors={Object.entries(err).map(([id, message]) => ({ id: id === 'details' ? 'help-details' : id, message }))} />
              <SelectField label="What is it about?" value={topic} onChange={(e) => setTopic(e.target.value)}>
                <option value="code">A code or email</option><option value="register">Registering</option><option value="vote">Voting</option><option value="site">This website</option><option value="other">Something else</option>
              </SelectField>
              <TextArea id="help-details" label="What happened?" value={details} onChange={(e) => setDetails(e.target.value)} error={err.details} />
              <TextField label="How can we reach you?" optional value={contact} onChange={(e) => setContact(e.target.value)} helper="Email or phone. Leave blank to stay anonymous." />
              <p className="text-[13px] text-ink-3">We use what you write only to help you.</p>
              <Link to="/privacy" className="-mt-2 flex min-h-11 w-fit items-center text-[13px] font-bold text-green underline underline-offset-2">Read about privacy</Link>
              <Button type="submit" loading={busy} loadingText="Sending…" className="self-start">Send report</Button>
            </form>
          )}
        </Tile>
      </div>
    </div>
  );
}

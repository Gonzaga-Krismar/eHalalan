// PUB-16 · Voter guide and FAQ · /guide · P2
// Purpose: a first-time voter understands the two ways to vote, their own next step,
// and where to get help, without reading everything. Permission: anyone.
// API: getSiteState, listElections, listColleges, getMyStatus (signed-in student).
import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, Square, Type, Volume2 } from 'lucide-react';
import { Button, Callout, PageHeader } from '@/components/ui';
import { BoothArt, PhoneArt } from '@/components/patterns/guide/art';
import { Journey, journey, type StepGroup, type Way } from '@/components/patterns/guide/steps';
import { useApi } from '@/lib/useApi';
import { getMyStatus, getSiteState, listColleges, listElections, useSession, type MyStatus } from '@/mock/api';
import { Link, setQuery } from '@/lib/router';
import { cn, fmtDay, fmtTime } from '@/lib/format';
import type { ScreenProps } from '@/screenRegistry';

const FAQ: Array<[string, ReactNode]> = [
  ["My code didn't arrive", <ol className="list-decimal space-y-1 pl-5"><li>Wait 2 minutes. Emails can be slow.</li><li>Check your spam or junk folder.</li><li>Check that you typed your email correctly.</li><li>Ask for a new code. The old one stops working.</li><li>Still nothing? Visit your college desk with your CMU ID.</li></ol>],
  ["My student ID isn't on the list", 'Visit your college desk. They can file a correction with you.'],
  ["I didn't register. Can I still vote?", 'Yes. Vote at your college polling place on voting day with your CMU ID.'],
  ['Can I vote both online and at a polling place?', 'No. You get one ballot for each election. If you already voted online, the polling place will tell you.'],
  ['Can I leave a position blank?', 'Yes. You can leave any position blank.'],
  ['Can I change my vote after submitting?', 'No. That is why you check your choices before you submit.'],
  ['Is my vote secret?', 'Yes. The system records that you voted, never who you chose.'],
  ['Who can vote?', 'Enrolled undergraduate students on the voter list. A college election is only for students of that college.'],
];

const SECTIONS = [{ id: 'steps', label: 'Steps' }, { id: 'practice', label: 'Practice' }, { id: 'help', label: 'Help' }];
const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });

export default function Guide(props: ScreenProps) {
  const { is_student } = useSession();
  return is_student ? <ForStudent {...props} /> : <View {...props} me={null} />;
}
function ForStudent(props: ScreenProps) {
  const q = useApi(() => getMyStatus(), []);
  return <View {...props} me={q.data ?? null} />;
}

function View({ query, me }: ScreenProps & { me: MyStatus | null }) {
  const site = useApi(() => getSiteState(), []);
  const elections = useApi(() => listElections(), []);
  const colleges = useApi(() => listColleges(), []);
  const { user, is_student } = useSession();

  const phase = site.data?.phase ?? 'campaign';
  const paper = !!site.data?.paper_mode;
  const regAt = elections.data?.find((e) => e.id === 'el-ssc-2027')?.milestones.find((m) => m.key === 'registration_closes')?.at;
  const regCloses = regAt ? fmtDay(regAt) : 'Apr 28';
  const voteDay = site.data ? fmtDay(site.data.event.opens_at) : 'Apr 29';
  const hours = site.data ? `${fmtTime(site.data.event.opens_at)} to ${fmtTime(site.data.event.closes_at)}` : '8:00 AM to 5:00 PM';
  const college = is_student ? colleges.data?.find((c) => c.id === user?.college_id) : undefined;
  const registered = me?.voter?.activation_status === 'approved';
  const votingNow = phase === 'voting';
  const over = ['counting', 'results', 'archived'].includes(phase);
  const canRegister = !votingNow && !over;

  const fallback: Way = paper || (votingNow && me && !registered) ? 'place' : 'online';
  const way: Way = paper ? 'place' : ((query.get('way') as Way | null) ?? fallback);
  const groups = journey(way, { regCloses, voteDay, hours, lobby: college?.polling_place ?? null, deskHours: college?.desk_hours ?? null, registered, canRegister });

  return (
    <div data-screen="PUB-16">
      <PageHeader eyebrow="Voter guide · General Elections 2027" title="How to vote"
        sub={over ? 'Voting has closed.' : <><b className="text-ink">Voting day is {voteDay}</b>, {hours}.</>} />

      <NextStep me={me} phase={phase} regCloses={regCloses} paper={paper} />
      <ReadingAids groups={groups} />

      <section id="ways" aria-labelledby="ways-h" className="scroll-mt-4">
        <h2 id="ways-h" className="text-[22px] font-extrabold tracking-[-0.03em] text-ink">{paper ? 'How voting works this year' : 'There are two ways to vote'}</h2>
        {paper ? (
          <Callout tone="info" className="mt-3" title="Voting is held on paper">Go to your college polling place with your CMU ID.</Callout>
        ) : (
          <>
            <p className="mt-0.5 text-[15px] text-ink-3-grey">Tap one to see its steps. You vote only once.</p>
            <div role="radiogroup" aria-labelledby="ways-h" className="mt-3 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 md:gap-4">
              <WayOption on={way === 'online'} onPick={() => setQuery({ way: 'online' })} art={<PhoneArt className="size-12 md:size-14" />} title="Online"
                line="On your phone or computer" need={votingNow ? `Only if you registered by ${regCloses}` : `Register first, by ${regCloses}`} />
              <WayOption on={way === 'place'} onPick={() => setQuery({ way: 'place' })} art={<BoothArt className="size-12 md:size-14" />} title="At a polling place"
                line="In your college lobby" need="No registration. Bring your CMU ID" />
            </div>
          </>
        )}
      </section>

      {/* Jumps sit after the choice, so the two ways to vote fit on the first phone screen. */}
      <nav aria-label="On this page" className="mt-3 flex flex-wrap items-center gap-x-5 border-b border-ink-4/30">
        <span className="text-[14px] text-ink-3-grey">Jump to</span>
        {SECTIONS.map((s) => <button key={s.id} type="button" onClick={() => scrollToId(s.id)} className="min-h-11 min-w-11 text-[14px] font-semibold text-ink-3-grey underline underline-offset-4 hover:text-ink">{s.label}</button>)}
      </nav>

      <section id="steps" aria-labelledby="steps-h" className="mt-6 scroll-mt-4">
        <h2 id="steps-h" className="mb-4 text-[22px] font-extrabold tracking-[-0.03em] text-ink" aria-live="polite">{way === 'online' ? 'Voting online, step by step' : 'Voting at a polling place, step by step'}</h2>
        <Journey groups={groups} />
      </section>

      <section id="practice" aria-labelledby="practice-h" className="mt-8 flex scroll-mt-4 flex-col gap-3 rounded-tile bg-tile p-5 md:flex-row md:items-center md:justify-between md:p-6">
        <div>
          <h2 id="practice-h" className="text-[20px] font-extrabold tracking-[-0.02em] text-ink">Never voted this way? Practice first</h2>
          <p className="mt-1 text-[15px] text-ink-2">Sample names only. Nothing is saved and nothing is counted. No sign-in needed.</p>
        </div>
        <Button to="/practice" variant="tonal" size="lg" arrow className="max-md:w-full">Try a practice ballot</Button>
      </section>

      <section id="help" aria-labelledby="help-h" className="mt-8 scroll-mt-4">
        <h2 id="help-h" className="mb-3 text-[22px] font-extrabold tracking-[-0.03em] text-ink">Help and accessibility</h2>
        <div className="grid gap-3 md:gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
          <div className="rounded-tile bg-tile px-5 py-2">
            <h3 className="pt-3 pb-1 text-[16px] font-bold text-ink">Common problems</h3>
            <div className="divide-y divide-hairline">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2 text-[16px] font-semibold text-ink [&::-webkit-details-marker]:hidden">{q}<ChevronDown className="size-5 shrink-0 text-green transition-transform group-open:rotate-180" aria-hidden /></summary>
                  <div className="pb-3 text-[15px] text-ink-2">{a}</div>
                </details>
              ))}
            </div>
          </div>
          <dl className="flex flex-col divide-y divide-hairline rounded-tile bg-tile px-5 py-2">
            <HelpRow term="Need help to vote?">At a polling place, tell the officer. Assisted voting is available, and the kiosk has larger text and can read aloud.</HelpRow>
            <HelpRow term="Using a screen reader or keyboard?">The online ballot works with both.</HelpRow>
            <HelpRow term="Talk to a person" to="/polling-places" link="Find your college desk">{college ? `Your desk: ${college.polling_place}. ${college.desk_hours}.` : 'Every college has a help desk in its lobby.'}</HelpRow>
            <HelpRow term="Something went wrong?" to="/help" link="Report a problem">You get a reference number. No sign-in needed.</HelpRow>
          </dl>
        </div>
      </section>
    </div>
  );
}

/** The one thing to do now, based on the election phase and who is looking. */
function NextStep({ me, phase, regCloses, paper }: { me: MyStatus | null; phase: string; regCloses: string; paper: boolean }) {
  const act = me?.voter?.activation_status;
  const allVoted = !!me && me.ballots.length > 0 && me.ballots.every((b) => me.participations.some((p) => p.election_id === b.id));
  let text: string, to: string, label: string, other: { to: string; label: string } | null = null;
  if (['counting', 'results', 'archived'].includes(phase)) {
    [text, to, label] = phase === 'counting' ? ['Votes are being counted.', '/status', 'See what happens next'] : ['The results are out.', '/results', 'See the results'];
  } else if (paper) {
    [text, to, label] = ['Voting is on paper this year.', '/polling-places', 'Find your polling place'];
  } else if (phase === 'voting') {
    if (allVoted) [text, to, label] = ["You've voted. Thank you.", '/me', 'See my status'];
    else if (act === 'approved') [text, to, label] = ['Voting is open and you are registered.', '/vote', 'Vote now'];
    else if (me) [text, to, label] = ["You're not registered online. You can still vote in person.", '/polling-places', 'Find your polling place'];
    else { [text, to, label] = ['Voting is open now.', '/signin', 'Sign in to vote']; other = { to: '/guide?way=place', label: 'Not registered? Vote in person' }; }
  } else if (act === 'approved') [text, to, label] = ["You're registered. Nothing else to do before voting day.", '/me', 'See my status'];
  else if (act === 'waiting') [text, to, label] = ['Almost done. Visit your college desk.', '/register/qr', 'Show my QR code'];
  else if (act === 'needs_attention') [text, to, label] = ['Your registration needs a fix.', '/me', 'See what to fix'];
  else { [text, to, label] = [`To vote online, register by ${regCloses}. It takes about 2 minutes.`, '/register', 'Register to vote online']; if (!me) other = { to: '/signin', label: 'Already registered? Sign in' }; }
  return (
    <section aria-label="Your next step" className="mb-2 rounded-tile bg-tile p-4 md:flex md:items-center md:justify-between md:gap-6 md:p-5">
      <p className="text-[16px] font-semibold text-ink md:text-[17px]">{text}</p>
      <div className="mt-3 flex flex-col gap-1 md:mt-0 md:shrink-0 md:flex-row-reverse md:items-center md:gap-4">
        <Button to={to} size="lg" arrow className="max-md:w-full">{label}</Button>
        {other && <Link to={other.to} className="flex min-h-11 items-center justify-center text-[15px] font-bold text-green underline-offset-4 hover:underline">{other.label}</Link>}
      </div>
    </section>
  );
}

/** Reading help available to everyone, with no account. */
function ReadingAids({ groups }: { groups: StepGroup[] }) {
  const [large, setLarge] = useState(() => document.documentElement.dataset.text === 'large');
  const [speaking, setSpeaking] = useState(false);
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
  useEffect(() => () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }, []);
  const toggleLarge = () => { const v = !large; setLarge(v); if (v) document.documentElement.dataset.text = 'large'; else delete document.documentElement.dataset.text; };
  const toggleSpeak = () => {
    window.speechSynthesis.cancel();
    if (speaking) { setSpeaking(false); return; }
    let n = 0;
    const words = groups.map((g) => `${g.when}. ${g.note ?? ''} ${g.steps.map((s) => `Step ${++n}. ${s.title}. ${s.text}`).join(' ')}`).join(' ');
    const u = new SpeechSynthesisUtterance(words);
    u.lang = 'en-PH'; u.onend = () => setSpeaking(false); u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u); setSpeaking(true);
  };
  const cls = 'press inline-flex min-h-11 items-center gap-2 text-[14px] font-bold text-green';
  return (
    <div role="group" aria-label="Reading help" className="mb-2 flex flex-wrap gap-x-6">
      <button type="button" aria-pressed={large} onClick={toggleLarge} className={cls}><Type className="size-5" aria-hidden />{large ? 'Normal text' : 'Larger text'}</button>
      {canSpeak && <button type="button" aria-pressed={speaking} onClick={toggleSpeak} className={cls}>{speaking ? <Square className="size-5" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}{speaking ? 'Stop reading' : 'Listen to the steps'}</button>}
    </div>
  );
}

function WayOption({ on, onPick, art, title, line, need }: { on: boolean; onPick: () => void; art: ReactNode; title: string; line: string; need: string }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onPick}
      className={cn('press flex flex-col items-start gap-2 rounded-card bg-tile p-4 text-left md:flex-row md:items-center md:gap-5 md:p-5', on && 'shadow-selected')}>
      <span className="text-green">{art}</span>
      <span className="min-w-0">
        <span className="block text-[17px] leading-[22px] font-extrabold tracking-[-0.02em] text-ink md:text-[20px]">{title}</span>
        <span className="block text-[14px] text-ink-2">{line}</span>
        <span className="mt-1 block text-[13px] font-semibold text-ink-3">{need}</span>
      </span>
    </button>
  );
}

function HelpRow({ term, children, to, link }: { term: string; children: ReactNode; to?: string; link?: string }) {
  return (
    <div className="py-3">
      <dt className="text-[16px] font-bold text-ink">{term}</dt>
      <dd className="mt-0.5 text-[15px] text-ink-2">{children}{to && <Link to={to} className="flex min-h-11 items-center font-bold text-green underline-offset-4 hover:underline">{link} →</Link>}</dd>
    </div>
  );
}

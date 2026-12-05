// PUB-01 · Home · / · P1
// Purpose: tell anyone, in one look, where the election is and the one thing to do next (phase-aware, screens-and-routes §8).
// Order: urgent notice → the one next step (the h1) → turnout or coming dates → other tasks → news.
// Permission: anyone; signed-in students see their own next step. API: getSiteState, getSchedule, listNews, getTurnout, listCandidates, getMyStatus.
import { useEffect } from 'react';
import { Callout, HeroTile, Button, Tile, TileHeader, ListGroup, ListRow, PageHeader, ProgressRing, SkeletonTile } from '@/components/ui';
import { PageState, inWords } from '@/components/patterns/public';
import { useApi } from '@/lib/useApi';
import { getMyStatus, getSchedule, getSiteState, getTurnout, listCandidates, listNews, useNow, useSession } from '@/mock/api';
import { fmtDateTime, fmtDay, fmtNumber, fmtTime, fmtWeekday, fmtRelative, pct } from '@/lib/format';
import { Link } from '@/lib/router';
import type { Milestone, Phase } from '@/data/types';

export default function Home() {
  const session = useSession();
  const site = useApi(() => getSiteState(), []);
  const sched = useApi(() => getSchedule(), []);
  const news = useApi(() => listNews({}), []);
  const turnout = useApi(() => getTurnout(), []);
  const cands = useApi(() => listCandidates({ election_id: 'el-ssc-2027' }), []);
  const me = useApi(() => getMyStatus(), [session.user?.id]);
  useEffect(() => { const id = setInterval(() => turnout.reload(), 30_000); return () => clearInterval(id); }, [turnout.reload]); // eslint-disable-line react-hooks/exhaustive-deps
  // Never show a signed-in student the visitor's next step while their own status is still loading.
  const waitingForMe = session.is_student && me.status === 'loading' && !me.data;

  return (
    <div data-screen="PUB-01">
      <PageState q={site} title="eHalalan">
        {(s) => waitingForMe
          ? <><PageHeader title="eHalalan" /><SkeletonTile lines={4} /></>
          : <HomeBody s={s} milestones={sched.data?.milestones ?? []} news={news.data ?? []} turnout={turnout.data?.turnout ?? null} candidateCount={cands.data?.length ?? 0} me={session.is_student ? me.data : undefined} />}
      </PageState>
    </div>
  );
}

type Data<F extends (...a: never[]) => Promise<unknown>> = Extract<Awaited<ReturnType<F>>, { ok: true }> extends { data: infer D } ? D : never;
type Props = {
  s: Data<typeof getSiteState>;
  milestones: Milestone[];
  news: Data<typeof listNews>;
  turnout: Data<typeof getTurnout>['turnout'];
  candidateCount: number;
  me: Data<typeof getMyStatus> | undefined;
};

type Go = { label: string; to: string };
type Step = { title: string; sub: string; primary?: Go; secondary?: Go; fact?: string; countdown?: number };
type Task = { label: string; sub?: string; to: string };

/** The one next step, for this phase and (if signed in) this student. */
function nextStep({ s, milestones, candidateCount, me }: Props, now: Date): Step {
  const at = (key: string) => milestones.find((m) => m.key === key)?.at;
  const votingDay = fmtWeekday(s.event.voting_date + 'T12:00:00+08:00');
  const opens = new Date(s.event.opens_at);
  const closes = new Date(s.event.closes_at);
  const reg = me?.voter?.activation_status;
  const regCloses = at('registration_closes');
  const regOpen = !regCloses || now.getTime() < Date.parse(regCloses);
  const mine: Record<string, Step> = {
    waiting: { title: 'Almost done: show your QR code', sub: 'Take your QR code and CMU ID to your college desk.', primary: { label: 'Show my QR code', to: '/register/qr' } },
    needs_attention: { title: 'Your registration needs attention', sub: 'See what to fix, or visit your college desk with your CMU ID.', primary: { label: 'See what to fix', to: '/me' } },
  };

  switch (s.phase) {
    case 'setup':
      return { title: 'General Elections 2027 are coming', sub: `Voting day is ${votingDay}. Read how it works before then.`, primary: { label: 'Read the voter guide', to: '/guide' } };
    case 'preparation':
    case 'screening': {
      if (reg === 'approved') return { title: "You're ready to vote ✓", sub: `Nothing more to do now. You can vote online on ${votingDay}.`, secondary: { label: 'See my status', to: '/me' } };
      if (reg && mine[reg]) return { ...mine[reg], secondary: { label: 'Where is my college desk?', to: '/polling-places' } };
      return { title: 'Register to vote online', sub: 'Two steps, about 2 minutes. Then show your QR code and CMU ID at your college desk.', primary: { label: 'Register now', to: '/register' }, secondary: { label: 'Where is my college desk?', to: '/polling-places' } };
    }
    case 'campaign': {
      const fact = `Voting opens ${fmtRelative(opens, now)} · ${fmtWeekday(opens)}, ${fmtTime(opens)}`;
      const see: Go = { label: 'See candidates', to: '/candidates' };
      const meet: Step = { title: 'Meet your candidates', sub: candidateCount ? `${candidateCount} candidates are running for the SSC. Read their platforms before you vote.` : 'Read their platforms before you vote.', primary: see, secondary: { label: 'How to vote', to: '/guide' }, fact };
      if (!reg || reg === 'approved') return reg ? { ...meet, fact: `You're registered to vote online. ${fact}` } : meet;
      if (!regOpen) return { ...meet, fact: `Online registration has closed. You can vote at your college polling place. ${fact}` };
      if (mine[reg]) return { ...mine[reg], secondary: see, fact };
      return { ...meet, title: 'Register to vote online', sub: 'Two steps, about 2 minutes. Then show your QR code and CMU ID at your college desk.', primary: { label: 'Register now', to: '/register' }, secondary: see };
    }
    case 'voting': {
      const votes = me?.participations ?? [];
      const ssc = votes.find((p) => p.election_id === 'el-ssc-2027');
      const left = (me?.ballots ?? []).filter((b) => !votes.some((p) => p.election_id === b.id));
      const places: Go = { label: 'Where to vote on-site', to: '/polling-places' };
      if (ssc && left.length === 0) return { title: `You voted ✓ · ref ${ssc.reference}`, sub: s.recovery_mode ? 'Voting is closed for now while ELECOM checks the election records.' : 'Thank you. Your vote is recorded and cannot be changed.', secondary: s.recovery_mode ? { label: "See what's happening", to: '/status' } : { label: 'See my status', to: '/me' } };
      if (s.recovery_mode) return { title: 'Voting is closed for now', sub: 'ELECOM is checking the election records. Voting reopens only after two people confirm.', primary: { label: "See what's happening", to: '/status' } };
      if (s.paper_mode) return { title: 'Voting is held on paper', sub: 'Vote at your college polling place. Bring your CMU ID.', primary: { label: 'Find my polling place', to: '/polling-places' } };
      if (ssc) return { title: `You voted ✓ · ref ${ssc.reference}`, sub: `You still have ${left.length} ballot${left.length > 1 ? 's' : ''}: ${left.map((b) => b.short_name).join(', ')}. Vote before ${fmtTime(closes)}.`, primary: { label: 'Finish voting', to: '/vote' } };
      if (reg && reg !== 'approved') return { title: 'Vote at your college polling place', sub: "You haven't finished registering, so you can't vote online. Go to your college polling place with your CMU ID. It takes about 2 minutes.", primary: { label: 'Find my polling place', to: '/polling-places' }, secondary: { label: 'Why?', to: '/vote' } };
      const ms = closes.getTime() - now.getTime();
      return { title: ms > 0 ? `Voting is open until ${fmtTime(closes)}` : 'Voting is closing', sub: ms > 0 ? 'Vote online, or at your college polling place.' : 'Ballots already open can still be submitted for a few minutes.', primary: { label: 'Vote now', to: '/vote' }, secondary: places, countdown: ms > 0 ? ms : undefined };
    }
    case 'counting':
      return { title: 'Voting has closed. Counting now.', sub: 'Results are posted after ELECOM certifies them.', primary: { label: 'Watch results night (9:00 PM)', to: '/results/reveal' } };
    case 'results':
      return { title: 'Results are in', sub: 'Certified by ELECOM. Names are shown for every position.', primary: { label: 'See results', to: '/results' } };
    case 'archived':
      return { title: 'Thank you for voting', sub: 'The General Elections 2027 are complete.', primary: { label: 'See past results', to: '/results' } };
  }
}

/** Other things people do in this phase. Nothing here repeats the main button. */
function tasks({ s, milestones, me }: Props, now: Date): Task[] {
  const at = (key: string) => milestones.find((m) => m.key === key)?.at;
  const filing = at('filing_closes');
  const list = at('official_list');
  const protest = at('protest_closes');
  const practice: Task = { label: 'Practice the ballot', sub: 'Nothing is saved or counted', to: '/practice' };
  const desks: Task = { label: 'College desks and hours', sub: 'Where to take your QR code and CMU ID', to: '/polling-places' };
  const byPhase: Record<Phase, Task[]> = {
    setup: [practice, { label: 'See the elections', sub: 'Who can vote and what is on the ballot', to: '/elections' }],
    preparation: [desks, ...(filing && now.getTime() < Date.parse(filing) ? [{ label: 'Run for office', sub: `File online until ${fmtDay(filing)}`, to: '/me/candidacy/start' }] : []), practice],
    screening: [{ label: `Official candidate list on ${list ? fmtDay(list) : 'the scheduled date'}`, sub: 'No names are shown until the list is final', to: '/candidates' }, desks, practice],
    campaign: [{ label: 'Compare candidates', sub: 'Same position, side by side', to: '/compare' }, practice, ...(me?.voter?.activation_status === 'approved' ? [] : [desks])],
    voting: [{ label: 'Polling places', sub: 'Find your college lobby', to: '/polling-places' }, { label: 'Election status', sub: 'Pauses and reports', to: '/status' }, { label: 'Read about the candidates', sub: "For reading only: you don't vote there", to: '/candidates' }],
    counting: [{ label: 'About the candidates', to: '/candidates' }, { label: 'Help and report a problem', to: '/help' }],
    results: [{ label: 'Elected officials', sub: 'Who was elected', to: '/officials' }, { label: 'File a complaint', sub: protest ? `Open until ${fmtDateTime(protest)} (${fmtRelative(protest, now).replace('in ', '')} left)` : 'The protest window is open', to: '/me/cases/new' }],
    archived: [{ label: 'Officials roster', to: '/officials' }, { label: 'About ELECOM', to: '/about' }],
  };
  return byPhase[s.phase];
}

function HomeBody(p: Props) {
  const now = useNow(1000);
  const { s, milestones, news, turnout: t } = p;
  const step = nextStep(p, now);
  const upcoming = milestones.filter((m) => Date.parse(m.at) > now.getTime()).slice(0, 3);
  const results = milestones.find((m) => m.key === 'results_publish')?.at;
  const side = s.phase === 'voting' ? 'turnout' : s.phase === 'counting' ? 'closing' : upcoming.length > 0 && s.phase !== 'archived' ? 'dates' : null;

  return (
    <div className="flex flex-col gap-3 md:gap-4">
      {s.urgent.length > 0 && (
        <div className="flex flex-col gap-2" aria-live="polite">
          {s.urgent.map((u) => <Callout key={u.id} tone="warning" title="Notice from ELECOM">{u.text.replace(/\.\./g, '.')} <Link to="/status" className="font-bold underline">Details</Link></Callout>)}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:gap-4 lg:grid-cols-12">
        <HeroTile className={side ? 'flex flex-col justify-center lg:col-span-8' : 'lg:col-span-12'}>
          <p className="text-[14px] font-semibold text-white/85">SSC Election 2027 · {fmtWeekday(s.event.voting_date + 'T12:00:00+08:00')}</p>
          <h1 tabIndex={-1} className="mt-1 max-w-xl text-[30px] leading-[34px] font-extrabold tracking-[-0.035em] outline-none md:text-[40px] md:leading-[44px]">{step.title}</h1>
          <p className="mt-2 max-w-lg text-[16px] text-white/90 md:text-[17px]">{step.sub}</p>
          {step.countdown !== undefined && (
            <p className="mt-4" role="timer">
              <span className="block text-[14px] font-semibold text-white/85">Time left to vote</span>
              <span className="tabular block text-[40px] leading-[44px] font-extrabold tracking-[-0.04em] md:text-[56px] md:leading-[60px]">{inWords(step.countdown)}</span>
            </p>
          )}
          {step.fact && <p className="mt-3 max-w-lg text-[15px] font-bold">{step.fact}</p>}
          {(step.primary || step.secondary) && (
            <div className="mt-5 flex flex-col gap-2 md:flex-row md:items-center md:gap-6">
              {step.primary && <Button to={step.primary.to} variant="onHero" size="lg" arrow full className="whitespace-normal! md:w-auto md:min-w-60">{step.primary.label}</Button>}
              {step.secondary && <Link to={step.secondary.to} className="inline-flex min-h-11 items-center justify-center rounded-xl text-[15px] font-bold underline underline-offset-4">{step.secondary.label}</Link>}
            </div>
          )}
        </HeroTile>

        {side === 'turnout' && (
          <Tile className="lg:col-span-4">
            <TileHeader title="Turnout so far" />
            {t ? (
              <>
                <div className="flex items-center gap-4">
                  <ProgressRing value={(t.voted / t.eligible) * 100} label={`Turnout ${pct(t.voted, t.eligible)}`} />
                  <p><span className="tabular block text-[28px] leading-8 font-extrabold tracking-[-0.03em]">{fmtNumber(t.voted)}</span><span className="tabular text-[14px] text-ink-3">of {fmtNumber(t.eligible)} voted · {pct(t.voted, t.eligible)}</span></p>
                </div>
                <p className="mt-2 text-[12px] text-ink-3">Updated {fmtTime(t.at)} · no vote counts until results</p>
              </>
            ) : <p className="text-[14px] text-ink-3">Turnout appears here shortly.</p>}
            <ListGroup className="mt-2">
              <ListRow label="Turnout by college" to="/live" />
              {s.live_tally_on && <ListRow label="Live count · Unofficial" sub="Candidates appear as numbers, not names" to="/live" />}
              {results && <ListRow label="Results night" value={fmtTime(results)} />}
            </ListGroup>
          </Tile>
        )}
        {side === 'closing' && (
          <Tile className="lg:col-span-4">
            <TileHeader title="Closing report" />
            <p className="tabular text-[18px] leading-6 font-extrabold">{t ? `${fmtNumber(t.voted)} voters = ${fmtNumber(t.ballots_in_box)} ballots.` : 'Posted when counting finishes.'}</p>
            {t && <p className="tabular mt-1 text-[14px] text-ink-3">Turnout {pct(t.voted, t.eligible)}</p>}
            <ListGroup className="mt-2">
              {results && <ListRow label="Results night" value={fmtTime(results)} />}
              <ListRow label="Election timeline" sub="What happened and when" to="/status" />
            </ListGroup>
          </Tile>
        )}
        {side === 'dates' && (
          <Tile className="lg:col-span-4">
            <TileHeader title="Coming up" />
            <ListGroup>
              {upcoming.map((m, i) => <ListRow key={m.key} label={m.label} sub={fmtDateTime(m.at)} value={i === 0 ? <span className="text-[13px] text-green">{fmtRelative(m.at, now)}</span> : undefined} />)}
              <ListRow label={<span className="text-green">Full schedule</span>} to="/schedule" />
            </ListGroup>
          </Tile>
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-12 md:gap-4">
        <Tile className="md:col-span-5">
          <TileHeader title="You can also" className="mb-1" />
          <ListGroup>{tasks(p, now).map((x) => <ListRow key={x.label} label={x.label} sub={x.sub} to={x.to} />)}</ListGroup>
        </Tile>
        <Tile className="md:col-span-7">
          <TileHeader title="Latest news" className="mb-1" />
          {news.length === 0 ? <p className="py-2 text-[14px] text-ink-3">No posts yet. Official announcements appear here.</p> : (
            <ListGroup>
              {news.slice(0, 3).map((n) => <ListRow key={n.id} label={n.title} sub={n.published_at ? fmtDay(n.published_at) : undefined} to={`/news/${n.slug}`} />)}
              <ListRow label={<span className="text-green">All news</span>} to="/news" />
            </ListGroup>
          )}
        </Tile>
      </div>
    </div>
  );
}

// STU-03 · My status · /me · P1
// Purpose: "Can I vote, and what do I do next?" One answer, one action, then the records behind it.
// Permission: signed-in student. API: getMyStatus, getMyBallots, getSchedule.
import { Check } from 'lucide-react';
import { Button, Callout, HeroTile, ListGroup, ListRow, Pill, ACTIVATION_PILL, Tile } from '@/components/ui';
import { ScreenState } from '@/components/patterns';
import { useApi } from '@/lib/useApi';
import { getMyBallots, getMyStatus, getSchedule } from '@/mock/api';
import { fmtDateTime, fmtDay, fmtTime } from '@/lib/format';
import { PHASES } from '@/data/types';
import type { ScreenProps } from '@/screenRegistry';

const ACT_SHORT = { approved: 'Ready', waiting: 'Waiting', needs_attention: 'Needs attention', not_started: 'Not started' } as const;
const h2 = 'text-[1.0625rem] font-extrabold text-ink';

export default function MyStatus(_: ScreenProps) {
  const q = useApi(() => getMyStatus(), []);
  const mine = useApi(() => getMyBallots(), []);
  const sched = useApi(() => getSchedule(), []);
  return (
    <div data-screen="STU-03">
      <ScreenState q={q}>{(d) => {
        const { person, voter, participations, ballots, phase } = d;
        const act = voter?.activation_status ?? 'not_started';
        const pill = ACTIVATION_PILL[act];
        const regOver = PHASES.indexOf(phase) >= PHASES.indexOf('voting');
        const voting = mine.data?.voting ?? 'not_open';
        const votedIds = new Set(participations.map((p) => p.election_id));
        const votedCount = ballots.filter((b) => votedIds.has(b.id)).length;
        const allVoted = ballots.length > 0 && votedCount === ballots.length;
        const left = ballots.length - votedCount;
        const milestones = (sched.data as any)?.milestones as Array<{ key: string; label: string; at: string }> | undefined;

        let hero: { title: string; body: string; action?: { label: string; to: string } };
        if (voter && !voter.in_latest_file) hero = { title: 'Visit your college desk', body: "Your name wasn't in the latest Registrar file. Visit your desk.", action: { label: 'Report a problem', to: '/me/correction' } };
        else if (allVoted) hero = { title: "You've voted. Thank you.", body: 'Every ballot you were eligible for is recorded. Your choices are secret.' };
        else if (voting === 'closed') hero = { title: 'Voting has closed', body: 'Certified results appear after ELECOM publishes them.', action: { label: 'See results', to: '/results' } };
        else if (mine.data?.paper) hero = { title: 'Vote at your polling place', body: 'Voting is held on paper at your college polling place.', action: { label: 'Find your polling place', to: '/polling-places' } };
        else if (act === 'approved' && voting === 'open' && mine.data?.paused) hero = { title: 'Voting is paused', body: 'Voting is paused for everyone right now. This page updates by itself.', action: { label: 'See my ballots', to: '/vote' } };
        else if (act === 'approved' && voting === 'open') hero = {
          title: votedCount ? `${left} ${left === 1 ? 'ballot' : 'ballots'} left to vote` : 'You can vote now',
          body: `${votedCount ? '' : `You have ${ballots.length} ballots today. `}About 4 minutes. Voting closes at ${fmtTime(mine.data!.closes_at)}.`,
          action: { label: votedCount ? 'Continue voting' : 'Start voting', to: '/vote' },
        };
        else if (act === 'approved') hero = { title: "You're ready to vote online", body: 'Voting is Apr 29, 8:00 AM to 5:00 PM. Try the practice ballot while you wait.', action: { label: 'Try the practice ballot', to: '/practice' } };
        else if (regOver) hero = { title: 'Vote at your polling place', body: "You haven't finished registering, so you can't vote online. Go to your college polling place with your CMU ID. It takes about 2 minutes.", action: { label: 'Find your polling place', to: '/polling-places' } };
        else if (act === 'waiting') hero = { title: 'Almost done: show your QR code at the desk', body: 'Bring your CMU ID to your college desk. They approve you in a minute.', action: { label: 'Show my QR', to: '/register/qr' } };
        else if (act === 'needs_attention') hero = { title: 'Visit your college desk', body: 'We need to fix something on your registration. Bring your CMU ID.', action: { label: 'Show my QR', to: '/register/qr' } };
        else hero = { title: 'Register to vote online', body: 'It takes about 1 minute, then a quick check at your college desk.', action: { label: 'Register now', to: '/register' } };

        const masked = person.student_id ? `${person.student_id.slice(0, 5)}•••${person.student_id.slice(-2)}` : '';
        return (
          <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-5">
            <div className="flex min-w-0 flex-col gap-3">
              <p className="text-[0.875rem] font-semibold text-ink-3-grey">My status · {person.display_name.split(' ')[0]} · <span className="tabular whitespace-nowrap">{masked}</span></p>
              {voter && !voter.in_latest_file && allVoted && <Callout tone="warning" title="Not in the latest list">Your name wasn't in the latest Registrar file. Visit your desk.</Callout>}
              <HeroTile>
                <h1 tabIndex={-1} className="max-w-xl text-[1.75rem] leading-8 font-extrabold tracking-[-0.03em] outline-none md:text-[2rem] md:leading-9">{hero.title}</h1>
                <p className="mt-2 max-w-xl text-[0.9375rem] text-white/90">{hero.body}</p>
                {hero.action && <div className="mt-5"><Button variant="onHero" size="lg" to={hero.action.to} arrow className="max-md:w-full">{hero.action.label}</Button></div>}
              </HeroTile>

              <Tile>
                <h2 className={h2}>Your ballots</h2>
                <ul className="divide-y divide-hairline">
                  {ballots.map((b) => {
                    const p = participations.find((x) => x.election_id === b.id);
                    return (
                      <li key={b.id} className="py-3">
                        <p className="flex items-center justify-between gap-3">
                          <span className="font-bold text-ink">{b.short_name} ballot</span>
                          {p ? <span className="flex items-center gap-1.5 text-[0.875rem] font-bold text-green"><Check className="size-4" aria-hidden />Voted</span>
                            : <span className="text-[0.875rem] font-semibold text-ink-2">{voting === 'closed' ? 'Not voted' : 'Not voted yet'}</span>}
                        </p>
                        <p className="text-[0.8125rem] text-ink-3">
                          {p ? <>Recorded {fmtTime(p.recorded_at)} · Reference <span className="tabular font-bold whitespace-nowrap text-ink-2">{p.reference}</span></>
                            : voting === 'open' ? 'Open until 5:00 PM' : voting === 'closed' ? 'Voting has closed' : 'Opens Apr 29, 8:00 AM'}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </Tile>
            </div>

            <div className="flex min-w-0 flex-col gap-3 md:grid md:grid-cols-2 md:items-start lg:flex lg:items-stretch lg:pt-8">
              <Tile>
                <h2 className={h2}>Your voter record</h2>
                <ListGroup>
                  <div className="py-2.5">
                    <p className="flex items-center justify-between gap-3"><span className="text-[0.9375rem] font-semibold text-ink-2">Registration</span><Pill tone={pill.tone}>{ACT_SHORT[act]}</Pill></p>
                    <p className="mt-1 text-[0.8125rem] text-ink-3">{pill.student}</p>
                  </div>
                  <ListRow label="College" value={voter ? `College ${voter.college_id.replace('col-', '').toUpperCase()}` : 'Not listed'} />
                  <ListRow label="Program" value={person.program ?? 'Not listed'} />
                  <ListRow label="Year" value={person.year_level ? `Year ${person.year_level}` : 'Not listed'} />
                  <ListRow label="Something wrong with my info?" to="/me/correction" />
                </ListGroup>
              </Tile>

              <div className="flex min-w-0 flex-col gap-3">
              <Tile>
                <h2 className={h2}>Key dates</h2>
                <dl className="divide-y divide-hairline">
                  {(milestones ?? []).filter((m) => ['registration_closes', 'voting', 'results_publish'].includes(m.key)).map((m) => (
                    <div key={m.key} className="py-2.5"><dt className="text-[0.8125rem] text-ink-3">{m.label}</dt><dd className="text-[0.9375rem] font-bold text-ink">{m.key === 'voting' ? `${fmtDay(m.at)}, 8:00 AM to 5:00 PM` : fmtDateTime(m.at)}</dd></div>
                  ))}
                  {!milestones && <div className="py-2.5"><dt className="text-[0.8125rem] text-ink-3">Voting day</dt><dd className="text-[0.9375rem] font-bold text-ink">Apr 29, 8:00 AM to 5:00 PM</dd></div>}
                </dl>
              </Tile>

              <Tile pad="sm">
                <ListGroup>
                  {!allVoted && <ListRow label="Practice ballot" sub="Not counted. Try it any time." to="/practice" />}
                  <ListRow label="My cases" sub="Complaints and recount requests" to="/me/cases" />
                </ListGroup>
              </Tile>
              </div>
            </div>
          </div>
        );
      }}</ScreenState>
    </div>
  );
}

// The student's journey for each way of voting. Facts come from docs/domain-rules.md §5–7:
// do not add or change procedures here.
import { Check, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/format';
import { Link } from '@/lib/router';
import { BallotPreview, CodePreview, IdPreview, KioskPreview, QrPreview, RecordedPreview } from './art';

export type Way = 'online' | 'place';

export interface Step {
  title: string;
  text: string;
  preview: ReactNode;
  details: string[];
  action?: { to: string; label: string };
  done?: boolean;
}
export interface StepGroup { when: string; note?: string; steps: Step[] }

export interface JourneyContext {
  regCloses: string;     // "Apr 28"
  voteDay: string;       // "Apr 29"
  hours: string;         // "8:00 AM to 5:00 PM"
  lobby: string | null;  // the signed-in student's polling place
  deskHours: string | null;
  registered: boolean;
  canRegister: boolean;
}

export function journey(way: Way, c: JourneyContext): StepGroup[] {
  if (way === 'online') {
    return [
      {
        when: `Before voting day · until ${c.regCloses}`,
        steps: [
          {
            title: 'Register on your phone', text: 'Type your student ID and email. Enter the code we email you.',
            preview: <IdPreview />, done: c.registered,
            action: c.canRegister && !c.registered ? { to: '/register', label: 'Start registering' } : undefined,
            details: ['The code has 6 digits and works for 10 minutes. You can ask for a new one after 60 seconds.', 'If your ID is not on the voter list, visit your college desk.'],
          },
          {
            title: 'Get checked at your college desk', text: 'Show your QR code and your CMU ID. The officer approves you.',
            preview: <QrPreview />, done: c.registered,
            details: ["If your QR code can't be scanned, give the officer the short code under it.", c.deskHours ? `Desk hours: ${c.deskHours}.` : 'Desk hours are listed on the polling places page.'],
          },
        ],
      },
      {
        when: `On voting day · ${c.voteDay}, ${c.hours}`,
        steps: [
          {
            title: 'Sign in and choose', text: 'One position on each screen. Choose, or leave it blank.',
            preview: <BallotPreview />,
            details: ['Sign in with your student ID and a code sent to your email.', 'You may have more than one ballot. Each one is submitted separately.', "Your choices are cleared if you leave or reload the ballot before submitting.", 'After 13 minutes without activity you get a warning. At 15 minutes the ballot is cleared.', 'New sign-ins stop at closing time. A ballot you opened before closing can be submitted for 10 more minutes.'],
          },
          {
            title: 'Check, then submit', text: 'Look over your choices. Submit and wait for “Recorded”.',
            preview: <RecordedPreview />,
            details: ["You can't change a ballot after you submit it.", 'While it says “Checking your vote”, do not submit again.', 'Keep the reference number. It never shows who you chose.'],
          },
        ],
      },
    ];
  }
  return [
    {
      when: `On voting day · ${c.voteDay}, ${c.hours}`,
      note: 'You do not need to register first.',
      steps: [
        {
          title: 'Go to your college polling place', text: c.lobby ? `Yours is the ${c.lobby}. Bring your CMU ID.` : 'It is in your college lobby. Bring your CMU ID.',
          preview: <div aria-hidden className="flex h-[132px] w-full flex-col items-center justify-center gap-1 rounded-input bg-field text-center"><span className="text-[11px] font-semibold text-ink-3">Bring</span><span className="rounded-lg bg-tile px-5 py-3 text-[16px] font-extrabold text-ink">CMU ID</span></div>,
          action: { to: '/polling-places', label: 'See all polling places' },
          details: ['The officer looks up your student ID and checks that you have not voted yet.'],
        },
        {
          title: 'Get a one-time code', text: 'The officer checks your ID and gives you a code.',
          preview: <CodePreview />,
          details: ['The code is only for you, at that polling place. If it runs out, ask the officer for a new one.', 'You can ask for help to vote. Tell the officer.'],
        },
        {
          title: 'Vote on the kiosk', text: 'Type your student ID and the code. Then choose.',
          preview: <KioskPreview />,
          details: ['The kiosk has larger text and can read the screen aloud.', 'If you stop for 2 minutes it asks if you are still voting. At 3 minutes it clears, and you need a new code.'],
        },
        {
          title: 'Check, then submit', text: 'Submit and wait for “Recorded”. Then step away.',
          preview: <RecordedPreview />,
          details: ["You can't change a ballot after you submit it.", 'The kiosk clears itself after 10 seconds. It never keeps your choices on screen.'],
        },
      ],
    },
  ];
}

export function Journey({ groups }: { groups: StepGroup[] }) {
  let n = 0;
  const split = groups.length > 1;
  return (
    <div className={cn('grid gap-6', split && 'lg:grid-cols-2')}>
      {groups.map((g) => (
        <section key={g.when} aria-label={g.when}>
          <h3 className="border-b-2 border-green pb-2 text-[15px] font-bold text-ink">{g.when}</h3>
          {g.note && <p className="mt-2 text-[15px] font-semibold text-ink-2">{g.note}</p>}
          <ol className={cn('mt-3 grid gap-3 md:grid-cols-2 md:gap-4', !split && 'xl:grid-cols-4')}>
            {g.steps.map((s) => {
              n += 1;
              return (
                <li key={s.title} className="flex flex-col rounded-card bg-tile p-4">
                  {/* People tap pictures: when the step has an action, the picture does it too. */}
                  {s.action ? <Link to={s.action.to} tabIndex={-1} aria-hidden className="press block">{s.preview}</Link> : s.preview}
                  <div className="mt-3 flex items-start gap-3">
                    <span className={cn('tabular flex size-8 shrink-0 items-center justify-center rounded-full text-[15px] font-extrabold', s.done ? 'bg-green text-white' : 'shadow-[inset_0_0_0_2px_var(--color-green)] text-ink')}>
                      {s.done ? <Check className="size-4 stroke-3" aria-hidden /> : n}
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-[17px] leading-[22px] font-extrabold tracking-[-0.02em] text-ink"><span className="sr-only">Step {n}: </span>{s.title}{s.done && <span className="block text-[13px] font-bold text-green">Done</span>}</h4>
                      <p className="mt-1 text-[15px] leading-[21px] text-ink-2">{s.text}</p>
                    </div>
                  </div>
                  <div className="mt-auto pt-2">
                    {s.action && <Link to={s.action.to} className="flex min-h-11 items-center text-[15px] font-bold text-green underline-offset-4 hover:underline">{s.action.label} →</Link>}
                    <details className="group border-t border-hairline">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-[14px] font-semibold text-ink-3 [&::-webkit-details-marker]:hidden">
                        <span>More about this step<span className="sr-only">: {s.title}</span></span><ChevronDown className="size-4 text-green transition-transform group-open:rotate-180" aria-hidden />
                      </summary>
                      <ul className="list-disc space-y-1.5 pb-1 pl-5 text-[14px] leading-5 text-ink-2">{s.details.map((d) => <li key={d}>{d}</li>)}</ul>
                    </details>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

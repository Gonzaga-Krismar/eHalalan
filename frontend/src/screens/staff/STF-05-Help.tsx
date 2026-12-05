// STF-05 · Help panel and first-login tour · overlay · P2
// Purpose: short "How do I...?" help per module, plus a 3-step tour on first sign-in (once per role).
// Permission: any staff. API: completeTour.
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Dialog } from '@/components/patterns';
import { Button, StepperBar } from '@/components/ui';
import { useSession, completeTour } from '@/mock/api';
import { useLocation } from '@/lib/router';
import { hasPerm } from '@/mock/rules';
import type { Module } from '@/data/types';

const HELP: Array<{ module: Module | null; title: string; items: Array<[string, string]> }> = [
  { module: null, title: 'Today', items: [['What is on this page?', 'The work waiting for you in this phase and role. The most urgent one is at the top. Choose a row to open the right page.'], ['Why is a number different from before?', 'Numbers follow the demo clock. Use the Demo bar to move between moments.']] },
  { module: 'info', title: 'Info', items: [['How do I change a date?', 'Open Info, Elections, choose the election, then Phases and dates. A date that already passed needs a reason.'], ['How do I post news?', 'Info, News, New post. Save a draft, then Publish. Publishing asks you to confirm.']] },
  { module: 'candidacy', title: 'Candidacy', items: [['How do I screen an application?', 'Open the queue, choose an application, check each document, then approve or send a fix notice.']] },
  { module: 'registry', title: 'Voter registry', items: [['How do I approve a registration?', 'Open desk mode, scan the QR code or type the short code, check the CMU ID, then Approve.'], ['What if two people try the same ID?', 'Desk mode shows a duplicate warning. Approve the one holding the ID. The other request is cancelled.']] },
  { module: 'voting', title: 'Voting', items: [['How do I pause voting?', 'Voting control, Pause. Pick online or a college on-site. You will be asked for a code.']] },
  { module: 'tally', title: 'Tally', items: [['Why can I not certify twice?', 'Certifying needs two different people. Ask a second approver to sign in and approve.']] },
  { module: 'records', title: 'Records', items: [['Where do I see what happened?', 'The audit log lists every change in plain sentences with who did it.']] },
  { module: 'admin', title: 'Admin', items: [['How do I give someone a role?', 'Roles, choose a role, add the person. Sensitive powers need an ELECOM head to approve.']] },
];

export default function Help({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { perms } = useSession();
  const { path } = useLocation();
  const [tour, setTour] = useState(false);
  const here = path.split('/')[2];
  const mod = ({ info: 'info', candidacy: 'candidacy', registry: 'registry', voting: 'voting', tally: 'tally', records: 'records', admin: 'admin' } as Record<string, Module>)[here] ?? null;
  const groups = HELP.filter((g) => !g.module || hasPerm(perms, g.module, 'view') || perms.is_watcher && g.module === 'tally').sort((a, b) => (a.module === mod ? -1 : b.module === mod ? 1 : 0));
  if (tour) return <FirstLoginTour onDone={() => { setTour(false); onClose(); }} />;
  return (
    <Dialog open={open} onClose={onClose} wide title="How do I…?" footer={<Button variant="tonal" onClick={() => setTour(true)}>Take the tour again</Button>}>
      <div data-screen="STF-05" className="divide-y divide-hairline">
        {/* The topic for the current page is open; the others open on demand. */}
        {groups.map((g, i) => (
          <details key={g.title} open={g.module === mod || (i === 0 && !groups.some((x) => x.module === mod))} className="group">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2 text-[16px] font-extrabold text-ink [&::-webkit-details-marker]:hidden">
              <span>{g.title}{g.module === mod && <span className="ml-2 text-[13px] font-semibold text-green">This page</span>}</span>
              <ChevronDown className="size-4 shrink-0 text-green group-open:rotate-180" aria-hidden />
            </summary>
            <dl className="flex flex-col gap-3 pb-3">
              {g.items.map(([a, b]) => <div key={a}><dt className="font-bold text-ink">{a}</dt><dd className="max-w-[68ch] text-ink-3">{b}</dd></div>)}
            </dl>
          </details>
        ))}
      </div>
    </Dialog>
  );
}

const STEPS = [
  { title: 'Start on Today', body: 'Today shows what to do next, then everything else waiting for you. Choose one to open the right page.' },
  { title: 'Find anything with Ctrl K', body: 'Search people, candidates, applications and cases. You only see what your role allows.' },
  { title: 'Sensitive actions ask for a code', body: 'Pausing voting, certifying or publishing asks for a 6-digit code. In this demo it arrives in the Demo inbox.' },
];

/** 3-step tour. Shown once per role after sign-in; "Done" stores that this role has seen it. */
export function FirstLoginTour({ onDone }: { onDone?: () => void }) {
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const last = step === STEPS.length - 1;
  const finish = async () => { setBusy(true); await completeTour(); setBusy(false); setOpen(false); onDone?.(); };
  return (
    <Dialog open={open} onClose={finish} title={STEPS[step].title}
      footer={<>
        {step > 0 && <Button variant="secondary" className="bg-field" onClick={() => setStep(step - 1)}>Back</Button>}
        {last ? <Button onClick={finish} loading={busy} loadingText="Saving…">Done</Button> : <Button onClick={() => setStep(step + 1)} arrow>Next</Button>}
      </>}>
      <div className="flex flex-col gap-4">
        <StepperBar step={step + 1} total={STEPS.length} label={`Tour step ${step + 1} of ${STEPS.length}`} />
        <p>{STEPS[step].body}</p>
      </div>
    </Dialog>
  );
}

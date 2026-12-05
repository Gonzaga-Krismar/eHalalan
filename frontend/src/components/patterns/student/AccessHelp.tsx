// Reading and accessibility help that anyone can open without signing in, including during voting.
// It only states what the product already does; it adds no new election procedure.
import { useState } from 'react';
import { Accessibility, ChevronDown } from 'lucide-react';
import { Button, Switch } from '@/components/ui';
import { Dialog } from '@/components/patterns/Dialog';
import { Link } from '@/lib/router';
import { cn } from '@/lib/format';

/** The same "Larger text" setting as Account. */
export function useLargeText(): [boolean, (v: boolean) => void] {
  const [large, setLarge] = useState(() => document.documentElement.dataset.text === 'large');
  return [large, (v) => { setLarge(v); if (v) document.documentElement.dataset.text = 'large'; else delete document.documentElement.dataset.text; }];
}

function Contents({ inBallot }: { inBallot?: boolean }) {
  const [large, setLarge] = useLargeText();
  const link = 'inline-flex min-h-11 items-center font-bold text-green underline-offset-4 hover:underline';
  return (
    <div className="flex flex-col gap-2 text-[0.9375rem] leading-[1.375rem] text-ink-2">
      <Switch checked={large} onChange={setLarge} label="Larger text" description="Makes everything 20% bigger." />
      <ul className="list-disc space-y-1.5 pl-5">
        <li>You can use a keyboard or a screen reader.</li>
        <li>At a polling place, the voting screen has bigger text and can read aloud.</li>
        <li>You can ask an officer there to help you vote.</li>
      </ul>
      {inBallot
        ? <p className="text-[0.8125rem] text-ink-3">Your choices stay while this is open.</p>
        : <p className="flex flex-wrap gap-x-6"><Link to="/guide" className={link}>Voter guide</Link><Link to="/help" className={link}>Get help</Link></p>}
    </div>
  );
}

/** A quiet "Help and accessibility" row that opens in place. */
export function AccessHelp({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="press inline-flex min-h-11 items-center gap-2 rounded-lg text-[0.9375rem] font-bold text-green">
        <Accessibility className="size-5" aria-hidden />Help and accessibility
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && <div className="mt-2 rounded-card bg-tile p-4"><Contents /></div>}
    </div>
  );
}

/** For ballot screens: a text button that opens the help in a dialog, so the voter never leaves the ballot. */
export function AccessHelpButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="text" className="min-w-11" onClick={() => setOpen(true)}>Help</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Help and accessibility" footer={<Button variant="tonal" onClick={() => setOpen(false)}>Back to the ballot</Button>}>
        <Contents inBallot />
      </Dialog>
    </>
  );
}

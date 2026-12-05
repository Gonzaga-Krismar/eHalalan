// Pieces shared by the online voting screens (STU-06, STU-07): the way out, and plain "you can't continue" panels.
import { useState } from 'react';
import { Button, Tile } from '@/components/ui';
import { ConfirmDialog } from '@/components/patterns/Dialog';
import { ballotMemory } from '@/components/patterns/ballot/memory';
import { navigate } from '@/lib/router';
import { AccessHelpButton } from './AccessHelp';

/** Help and Exit, in the ballot header. */
export function BallotActions({ onExit, exitLabel = 'Exit' }: { onExit: () => void; exitLabel?: string }) {
  return (
    <div className="flex items-center gap-4">
      <AccessHelpButton />
      <Button variant="text" className="min-w-11" onClick={onExit}>{exitLabel}</Button>
    </div>
  );
}

/** Leaving an online ballot clears it, so ask first when something was chosen. */
export function useLeaveBallot(electionId: string) {
  const [open, setOpen] = useState(false);
  const go = () => { ballotMemory.clear(electionId); navigate('/vote'); };
  return {
    ask: () => (Object.keys(ballotMemory.selections(electionId)).length ? setOpen(true) : go()),
    dialog: (
      <ConfirmDialog open={open} onClose={() => setOpen(false)} title="Leave this ballot?"
        body="Your choices on this ballot will be cleared. Nothing has been sent. You can start it again."
        confirmLabel="Leave and clear" cancelLabel="Keep voting" tone="destructive" onConfirm={() => { go(); return true; }} />
    ),
  };
}

/** Why a ballot can't be opened, in plain words, keyed by the API error code. */
export const CANT_OPEN: Record<string, { title: string; to?: string; label?: string }> = {
  paused: { title: 'Voting is paused' },
  closed: { title: 'Voting has closed' },
  not_open: { title: "Voting isn't open yet" },
  prerequisite: { title: 'Finish ballot 1 first' },
  already_voted: { title: 'You already voted in this election' },
  not_registered: { title: 'Vote at your polling place', to: '/polling-places', label: 'Find your polling place' },
  paper: { title: 'Vote at your polling place', to: '/polling-places', label: 'Find your polling place' },
};

export function BallotStop({ screen, title, body, to = '/vote', label = 'Back to my ballots' }: { screen: string; title: string; body: string; to?: string; label?: string }) {
  return (
    <div data-screen={screen} className="mx-auto max-w-[560px]">
      <Tile pad="lg" className="flex flex-col items-start gap-4">
        <h1 tabIndex={-1} className="text-[1.75rem] leading-8 font-extrabold tracking-[-0.03em] text-ink outline-none">{title}</h1>
        <p className="text-ink-2">{body}</p>
        <Button to={to} variant="primary" size="lg" className="max-md:w-full">{label}</Button>
      </Tile>
    </div>
  );
}

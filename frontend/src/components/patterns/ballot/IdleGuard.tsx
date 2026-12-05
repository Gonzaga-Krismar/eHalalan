// Online voting only (BR-61, DEC-65): ask "Are you still voting?" after 13 minutes without activity,
// then clear the unsent ballot at 15 minutes. "Fast timers" in the demo runs this 10 times faster.
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { navigate } from '@/lib/router';
import { useScenario } from '@/mock/api';
import { Dialog } from '../Dialog';
import { ballotMemory } from './memory';

export function BallotIdleGuard({ electionId }: { electionId: string }) {
  const speed = useScenario('fast_timers') ? 10 : 1;
  const last = useRef(Date.now());
  const warning = useRef(false);
  const [left, setLeft] = useState<number | null>(null);
  const keep = () => { last.current = Date.now(); warning.current = false; setLeft(null); };

  useEffect(() => {
    // While the question is open, only an answer counts; stray movement does not.
    const seen = () => { if (!warning.current) last.current = Date.now(); };
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, seen, { passive: true, capture: true }));
    const id = setInterval(() => {
      const idle = (Date.now() - last.current) * speed;
      if (idle >= 15 * 60_000) { clearInterval(id); ballotMemory.clear(electionId); navigate('/vote?cleared=idle', { replace: true }); return; }
      if (idle >= 13 * 60_000) { warning.current = true; setLeft(Math.ceil((15 * 60_000 - idle) / 1000)); }
    }, 500);
    return () => { clearInterval(id); events.forEach((e) => window.removeEventListener(e, seen, { capture: true })); };
  }, [electionId, speed]);

  return (
    <Dialog open={left !== null} onClose={keep} title="Are you still voting?" footer={<Button variant="primary" size="lg" onClick={keep}>Keep voting</Button>}>
      <p>Your ballot will be cleared in <b className="tabular text-ink">{Math.floor((left ?? 0) / 60)}:{String((left ?? 0) % 60).padStart(2, '0')}</b>.</p>
    </Dialog>
  );
}

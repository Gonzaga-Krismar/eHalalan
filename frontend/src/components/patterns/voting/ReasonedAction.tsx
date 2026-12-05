// Voting control actions (DEC-11, 58): first the reason (min 10 characters, plus minutes when extending),
// then the consequence sentence and, for 🔒 actions, the 6-digit re-confirm code.
import { useCallback, useRef, useState } from 'react';
import { Button, TextArea, TextField } from '@/components/ui';
import { ConfirmDialog, Dialog } from '@/components/patterns';
import { cn } from '@/lib/format';
import type { Result } from '@/mock/api';

export interface ActionSpec {
  title: string;
  /** one sentence under the reason form */
  intro: string;
  /** one sentence naming the consequence, shown before confirming */
  consequence: (input: { reason: string; minutes: number }) => string;
  confirmLabel: string;
  destructive?: boolean;
  /** show the "minutes" field (5–120) */
  minutes?: number;
  reasonPlaceholder?: string;
  run: (input: { reason: string; minutes: number }) => Promise<Result<unknown>>;
  done: (input: { reason: string; minutes: number }) => void;
}

/** Keeps a callback's identity stable, so an open dialog doesn't move focus when the page refreshes. */
export function useStable<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback((...args: A) => ref.current(...args), []);
}

/** Mount this only while an action is chosen: `{spec && <ReasonedAction spec={spec} onClose={…} />}` */
export function ReasonedAction({ spec, onClose }: { spec: ActionSpec; onClose: () => void }) {
  const [step, setStep] = useState<'reason' | 'confirm'>('reason');
  const [reason, setReason] = useState('');
  const [minutes, setMinutes] = useState(String(spec.minutes ?? ''));
  const [errors, setErrors] = useState<{ reason?: string; minutes?: string }>({});
  const close = useStable(onClose);
  const input = { reason: reason.trim(), minutes: Number(minutes) };

  const next = () => {
    const e: typeof errors = {};
    if (input.reason.length < 10) e.reason = 'Give a reason of at least 10 characters.';
    if (spec.minutes !== undefined && (!Number.isInteger(input.minutes) || input.minutes < 5 || input.minutes > 120)) e.minutes = 'Enter a number from 5 to 120.';
    setErrors(e);
    if (!Object.keys(e).length) setStep('confirm');
  };

  if (step === 'confirm') {
    return (
      <ConfirmDialog open onClose={close} sensitive title={spec.title} body={spec.consequence(input)} confirmLabel={spec.confirmLabel} tone={spec.destructive ? 'destructive' : 'primary'}
        onConfirm={async () => { const r = await spec.run(input); if (!r.ok) return r.error.message; spec.done(input); return true; }}>
        <p className="mt-3 rounded-[14px] bg-field px-3.5 py-2.5 text-[14px] text-ink-2"><span className="font-bold">Reason:</span> {input.reason}</p>
      </ConfirmDialog>
    );
  }
  return (
    <Dialog open onClose={close} title={spec.title}
      footer={<><Button variant="secondary" className="bg-field!" onClick={close}>Cancel</Button><Button variant={spec.destructive ? 'destructive' : 'primary'} onClick={next}>Continue</Button></>}>
      <p className="mb-4">{spec.intro}</p>
      <div className="flex flex-col gap-3">
        {spec.minutes !== undefined && (
          <div>
            <TextField label="Extend by (minutes)" type="number" inputMode="numeric" min={5} max={120} value={minutes} onChange={(e) => setMinutes(e.target.value)} error={errors.minutes} helper="From 5 to 120 minutes." />
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Common lengths">
              {[15, 30, 44, 60].map((m) => (
                <button key={m} type="button" aria-pressed={Number(minutes) === m} onClick={() => setMinutes(String(m))}
                  className={cn('press tabular min-h-11 rounded-full px-4 text-[14px] font-bold', Number(minutes) === m ? 'bg-green-light text-green-dark' : 'bg-field text-ink-2')}>{m} min</button>
              ))}
            </div>
          </div>
        )}
        <TextArea label="Reason" helper="Shown in the audit log and on the public timeline." placeholder={spec.reasonPlaceholder ?? 'e.g. Campus internet down'} value={reason} onChange={(e) => setReason(e.target.value)} error={errors.reason} />
      </div>
    </Dialog>
  );
}

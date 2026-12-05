import { Pill, ACTIVATION_PILL } from '@/components/ui';
import { cn } from '@/lib/format';
import type { ActivationStatus } from '@/data/types';

/** Staff words for the registration status (domain-rules §4). */
export function ActivationPill({ status }: { status: ActivationStatus }) {
  const p = ACTIVATION_PILL[status];
  return <Pill tone={p.tone}>{p.staff}</Pill>;
}

const TEXT: Record<ActivationStatus, { dot: string; text: string }> = {
  approved: { dot: 'bg-green', text: 'text-ink' },
  waiting: { dot: 'bg-[#E3B23C]', text: 'text-wait-fg' },
  not_started: { dot: 'bg-ink-4', text: 'text-ink-3' },
  needs_attention: { dot: 'bg-danger', text: 'text-danger-fg' },
};

/** The same status in lists: a dot and the word, without a pill on every row. */
export function ActivationText({ status }: { status: ActivationStatus }) {
  const t = TEXT[status];
  return <span className={cn('inline-flex items-center gap-1.5 text-[14px] font-semibold whitespace-nowrap', t.text)}><span aria-hidden className={cn('size-2 rounded-full', t.dot)} />{ACTIVATION_PILL[status].staff}</span>;
}

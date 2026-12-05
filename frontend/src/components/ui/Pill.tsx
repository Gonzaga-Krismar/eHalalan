import type { ReactNode } from 'react';
import { cn } from '@/lib/format';

export type PillTone = 'ready' | 'review' | 'waiting' | 'problem' | 'closed' | 'live';
const tones: Record<PillTone, { bg: string; dot: string }> = {
  ready: { bg: 'bg-green-light text-green-dark', dot: 'bg-green' },
  review: { bg: 'bg-info-bg text-info-fg', dot: 'bg-info-fg' },
  waiting: { bg: 'bg-wait-bg text-wait-fg', dot: 'bg-[#E3B23C]' },
  problem: { bg: 'bg-danger-bg text-danger-fg', dot: 'bg-danger' },
  closed: { bg: 'bg-closed-bg text-closed-fg', dot: 'bg-ink-4' },
  live: { bg: 'bg-white/15 text-white', dot: 'bg-[#7EE2A8]' },
};

/** Status pill: dot + word. Always use the shared words (docs/domain-rules.md §4). */
export function Pill({ tone, children, className }: { tone: PillTone; children: ReactNode; className?: string }) {
  const t = tones[tone];
  return (
    <span className={cn('inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold whitespace-nowrap', t.bg, className)}>
      <span aria-hidden className={cn('size-2 rounded-full', t.dot)} />{children}
    </span>
  );
}

export function CountBadge({ children, tone = 'normal', label }: { children: ReactNode; tone?: 'urgent' | 'normal' | 'new'; label?: string }) {
  const t = { urgent: 'bg-wait-bg text-wait-fg', normal: 'bg-[#E6E6EA] text-[#3A3A3F]', new: 'bg-green text-white' }[tone];
  return <span aria-label={label} className={cn('tabular inline-flex h-5 min-w-5 items-center justify-center rounded-[10px] px-1.5 text-[11px] font-bold', t)}>{children}</span>;
}

/** Status word maps (domain-rules §4) */
export const ACTIVATION_PILL = {
  not_started: { tone: 'closed', staff: 'Not started', student: 'Register to vote online' },
  waiting: { tone: 'waiting', staff: 'Waiting', student: 'Almost done: show this QR code and your CMU ID at your college desk' },
  approved: { tone: 'ready', staff: 'Approved', student: "You're ready to vote online" },
  needs_attention: { tone: 'problem', staff: 'Needs attention', student: 'Needs attention' },
} as const;

export const APPLICATION_PILL: Record<string, { tone: PillTone; label: string }> = {
  draft: { tone: 'closed', label: 'Draft · not filed' },
  filed: { tone: 'review', label: 'Filed' },
  under_review: { tone: 'review', label: 'Under review' },
  needs_fixing: { tone: 'waiting', label: 'Needs fixing' },
  not_fixed: { tone: 'problem', label: 'Not fixed' },
  approved: { tone: 'ready', label: 'Approved' },
  hardcopy_not_received: { tone: 'problem', label: 'Hardcopy not received' },
  official: { tone: 'ready', label: 'Official candidate' },
  denied: { tone: 'problem', label: 'Denied' },
  withdrawn: { tone: 'closed', label: 'Withdrawn' },
  disqualified: { tone: 'problem', label: 'Disqualified' },
};

export const DOCUMENT_PILL: Record<string, { tone: PillTone; label: string }> = {
  missing: { tone: 'closed', label: 'Missing' },
  uploaded: { tone: 'review', label: 'Uploaded' },
  needs_fixing: { tone: 'waiting', label: 'Needs fixing' },
  accepted: { tone: 'ready', label: 'Accepted' },
};

export const PARTY_PILL: Record<string, { tone: PillTone; label: string }> = {
  draft: { tone: 'closed', label: 'Draft' },
  pending: { tone: 'review', label: 'Pending ELECOM approval' },
  approved: { tone: 'ready', label: 'Approved' },
  rejected: { tone: 'problem', label: 'Rejected' },
};

export const RESULT_PILL: Record<string, { tone: PillTone; label: string }> = {
  draft: { tone: 'closed', label: 'Draft' },
  checks_failed: { tone: 'problem', label: 'Checks failed' },
  ready: { tone: 'review', label: 'Ready to certify' },
  certified: { tone: 'ready', label: 'Certified' },
  scheduled: { tone: 'waiting', label: 'Scheduled' },
  published: { tone: 'ready', label: 'Published' },
  superseded: { tone: 'closed', label: 'Superseded' },
};

export const CASE_STEP_LABEL: Record<string, string> = {
  received: 'Received', notice_sent: 'Notice sent', explanation_received: 'Explanation received',
  hearing: 'Hearing', decision: 'Decision', closed: 'Closed',
};

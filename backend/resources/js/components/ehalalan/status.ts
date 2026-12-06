import type { Tone } from './StatusPill.vue';

/** Every status maps to a tone and a plain label. Color is never the only signal. */
export const candidateTone: Record<string, Tone> = {
    draft: 'mute',
    pending: 'info',
    in_review: 'info',
    needs_correction: 'warn',
    qualified: 'ok',
    rejected: 'bad',
    withdrawn: 'mute',
};
export const announcementTone: Record<string, Tone> = { published: 'ok', draft: 'mute', scheduled: 'info', archived: 'mute' };
export const correctionTone: Record<string, Tone> = { pending: 'info', needs_approval: 'warn', approved: 'ok', applied: 'mute', rejected: 'bad' };
export const correctionLabel: Record<string, string> = {
    pending: 'Pending',
    needs_approval: 'Needs approval',
    approved: 'Approved',
    applied: 'Applied',
    rejected: 'Rejected',
};
export const codeTone: Record<string, Tone> = { waiting: 'info', used: 'ok', expired: 'mute', cancelled: 'bad' };
export const caseTone: Record<string, Tone> = { open: 'info', due_process: 'warn', resolved: 'ok', sanctioned: 'bad', dismissed: 'mute' };
export const caseLabel: Record<string, string> = {
    open: 'Open',
    due_process: 'Due process',
    resolved: 'Resolved',
    sanctioned: 'Sanctioned',
    dismissed: 'Dismissed',
};
export const electionTone: Record<string, Tone> = { draft: 'mute', open: 'ok', paused: 'warn', closed: 'info', certified: 'ok', archived: 'mute' };
export const reportTone: Record<string, Tone> = { draft: 'mute', for_proclamation: 'info', certified: 'ok', superseded: 'mute' };
export const reportLabel: Record<string, string> = {
    draft: 'Draft',
    for_proclamation: 'For proclamation',
    certified: 'Certified',
    superseded: 'Superseded',
};
export const activationTone: Record<string, Tone> = { none: 'mute', verify_email: 'info', awaiting_approval: 'warn', active: 'ok', rejected: 'bad' };
export const activationLabel: Record<string, string> = {
    none: 'Not activated',
    verify_email: 'Email not verified',
    awaiting_approval: 'Awaiting in-person approval',
    active: 'Active',
    rejected: 'Rejected, can retry',
};

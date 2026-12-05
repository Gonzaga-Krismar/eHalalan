// mock/api/public.ts: endpoints owned by the "public" area. See docs/mock-api.md §3.
import { handle, ApiError, db, getExt, setExt, nowIso, now, nextId, sendEmail, scenario } from '../core';
import { phaseIndex } from '../rules';
import type { LiveTally, Phase, TimelineEntry, VotingWindowEvent, VotingEvent } from '@/data/types';

/** Live tally (unofficial). 403 `live_tally_off` unless the SSC switch is on and voting has started (frozen after close);
 *  403 `live_tally_paused` (with the published reason) while ELECOM has it paused. Neither sends candidate numbers. */
export async function getLiveTally(electionId: string) {
  return handle((): LiveTally => {
    const d = db();
    const el = d.elections.find((e) => e.id === electionId);
    if (!el) throw new ApiError(404, 'not_found', 'We could not find this election.');
    if (!el.live_tally_enabled || phaseIndex(el.phase) < phaseIndex('voting')) {
      throw new ApiError(403, 'live_tally_off', 'The live count is off for this election. Turnout is still shown.');
    }
    if (el.live_tally_paused) {
      const note = [...d.timeline].filter((e) => Date.parse(e.at) <= now().getTime()).sort((a, b) => b.at.localeCompare(a.at))
        .map((e) => /live tally paused \(([^)]+)\)/i.exec(e.text)?.[1]).find(Boolean);
      throw new ApiError(403, 'live_tally_paused', `The unofficial live tally is paused${note ? `: ${note}` : ''}. Turnout is still shown.`);
    }
    const t = d.live_tally.find((x) => x.election_id === electionId);
    if (!t) throw new ApiError(404, 'not_found', 'No live count yet.');
    return t;
  });
}

export async function getStatus() {
  return handle((): { phase: Phase; event: VotingEvent; timeline: TimelineEntry[]; window_events: VotingWindowEvent[]; recovery_mode: boolean; updated_at: string } => {
    const d = db();
    const t = now().getTime();
    return {
      phase: d.elections.find((e) => e.id === 'el-ssc-2027')!.phase, event: d.event,
      timeline: d.timeline.filter((e) => Date.parse(e.at) <= t).sort((a, b) => a.at.localeCompare(b.at)),
      window_events: d.window_events.filter((e) => Date.parse(e.at) <= t),
      recovery_mode: scenario('recovery_mode'), updated_at: nowIso(),
    };
  });
}

/** What the help page needs to warn about before someone starts waiting for a code (domain-rules §12). */
export async function getHelpState() {
  return handle(() => ({ email_delayed: scenario('email_down') }), { fast: true });
}

export async function submitPrivacyRequest(input: { type: 'access' | 'correction' | 'deletion'; name: string; email: string; details?: string }) {
  return handle(() => {
    const fields: Record<string, string> = {};
    if (!input.name.trim()) fields.name = 'Enter your name.';
    if (!/^\S+@\S+\.\S+$/.test(input.email)) fields.email = 'Enter a valid email address.';
    if (Object.keys(fields).length) throw new ApiError(422, 'invalid', 'Please fix the highlighted fields.', fields);
    const reference = `DPO-2027-${String(getExt<number>('public.dpo_seq', 11) + 1).padStart(4, '0')}`;
    setExt('public.dpo_seq', getExt<number>('public.dpo_seq', 11) + 1);
    sendEmail(input.email, 'We received your privacy request', `Reference ${reference}. The Data Protection Officer replies within 15 days.`);
    return { reference };
  });
}

export async function submitHelpReport(input: { topic: string; details: string; contact?: string }) {
  return handle(() => {
    if (input.details.trim().length < 10) throw new ApiError(422, 'invalid', 'Please tell us a little more.', { details: 'Write at least a short sentence.' });
    const n = getExt<number>('public.help_seq', 40) + 1;
    setExt('public.help_seq', n);
    return { reference: `HELP-2027-${String(n).padStart(4, "0")}` };
  });
}

/** Candidates of the same position, alphabetical by surname (DEC-28). Only once the official list is public. */
export async function compareCandidates(ids: string[]) {
  return handle(() => {
    const d = db();
    const cs = ids.map((id) => d.candidates.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c);
    if (cs.some((c) => phaseIndex(d.elections.find((e) => e.id === c.election_id)!.phase) < phaseIndex('campaign'))) {
      throw new ApiError(404, 'not_public', 'Names appear here once ELECOM publishes the official candidate list.');
    }
    if (cs.length < 2) throw new ApiError(422, 'too_few', 'Pick at least two candidates to compare.');
    if (new Set(cs.map((c) => c.position_id)).size > 1) throw new ApiError(422, 'different_positions', 'Compare candidates for the same position.');
    return [...cs].sort((a, b) => a.surname.localeCompare(b.surname)).map((c) => ({
      ...c, party: d.parties.find((p) => p.id === c.party_id) ?? null,
      position: d.positions.find((p) => p.id === c.position_id)!, college: d.colleges.find((x) => x.id === c.college_id),
    }));
  });
}

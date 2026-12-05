// In-memory ballot state. A module variable, so it survives route changes inside one page load
// and is wiped by a refresh. Never localStorage, never the URL (Guidelines rule 10).
import { useSyncExternalStore } from 'react';
import { getState, subscribe } from '@/mock/store';

export const BLANK = 'blank';
/** positionId → chosen candidate ids, ['blank'] for an explicit blank, ['yes'] / ['no'] for questions. Missing = not decided yet. */
export type Selections = Record<string, string[]>;

interface Mem { selections: Selections; key: string | null; submission: string | null }
let mem: Record<string, Mem> = {};
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const blank = (): Mem => ({ selections: {}, key: null, submission: null });
const get = (id: string) => mem[id] ?? (mem[id] = blank());

export const ballotMemory = {
  selections: (electionId: string): Selections => get(electionId).selections,
  setSelection(electionId: string, positionId: string, value: string[]) {
    const m = get(electionId);
    mem = { ...mem, [electionId]: { ...m, selections: { ...m.selections, [positionId]: value } } }; emit();
  },
  /** one idempotency key per ballot attempt, reused on retries */
  key(electionId: string): string {
    const m = get(electionId);
    if (!m.key) m.key = `idem-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    return m.key;
  },
  submission: (electionId: string) => get(electionId).submission,
  setSubmission(electionId: string, id: string | null) { get(electionId).submission = id; emit(); },
  /** after Recorded: forget the choices and the key, keep the submission id for the status page */
  dropChoices(electionId: string) { const m = get(electionId); mem = { ...mem, [electionId]: { selections: {}, key: null, submission: m.submission } }; emit(); },
  /** forget choices of ballots that were never sent; a sent ballot keeps its submission so its status can still be checked */
  clearUnsent() { mem = Object.fromEntries(Object.entries(mem).filter(([, m]) => m.submission)); emit(); },
  clear(electionId?: string) { if (electionId) { const { [electionId]: _x, ...rest } = mem; mem = rest; } else mem = {}; emit(); },
};

// A shared phone or computer: when someone else signs in, or the voter signs out, forget everything.
let owner = getState().session.actor_id;
subscribe(() => { const who = getState().session.actor_id; if (who !== owner) { owner = who; ballotMemory.clear(); } });

export function useBallotSelections(electionId: string): Selections {
  return useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => get(electionId).selections);
}

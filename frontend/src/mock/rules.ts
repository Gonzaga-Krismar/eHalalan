// Pure rule helpers (no store access). Used by mock/api/* and, for display only, by screens via api.
import type { Election, Level, Module, Person, Phase, Role, SeedData, ID } from '@/data/types';
import { PHASES } from '@/data/types';

export type Sensitive = Role['sensitive'][number];

export interface Permissions {
  grants: Partial<Record<Module, Level[]>>;
  sensitive: Sensitive[];
  /** null = university-wide; otherwise the only college this person may act in */
  college_id: ID | null;
  /** election-scoped roles (e.g. SSC screener) */
  election_id: ID | null;
  is_watcher: boolean;
  is_officer: boolean;
  is_staff: boolean;
}

export function permissionsOf(person: Person | null, roles: Role[]): Permissions {
  const p: Permissions = { grants: {}, sensitive: [], college_id: null, election_id: null, is_watcher: false, is_officer: false, is_staff: false };
  if (!person) return p;
  const mine = roles.filter((r) => person.role_ids?.includes(r.id));
  for (const r of mine) {
    for (const [m, levels] of Object.entries(r.grants) as [Module, Level[]][]) {
      p.grants[m] = Array.from(new Set([...(p.grants[m] ?? []), ...levels]));
    }
    p.sensitive.push(...r.sensitive);
    if (r.scope.type === 'college') p.college_id = r.scope.college_id;
    if (r.scope.type === 'election') p.election_id = r.scope.election_id;
    if (r.base === 'party_watcher' || r.id === 'role-watcher') p.is_watcher = true;
    if (r.base === 'polling_officer' || r.id === 'role-polling-officer' || r.id === 'role-volunteer') p.is_officer = true;
  }
  p.is_staff = person.kind === 'staff' || p.is_watcher;
  return p;
}

export function hasPerm(p: Permissions, module: Module, level: Level = 'view'): boolean {
  return (p.grants[module] ?? []).includes(level);
}

export function phaseIndex(phase: Phase): number { return PHASES.indexOf(phase); }
export function phaseAtLeast(phase: Phase, min: Phase): boolean { return phaseIndex(phase) >= phaseIndex(min); }

/** Elections a student can vote in, in ballot order (SSC first, then own college). */
export function ballotsFor(db: SeedData, collegeId: ID | undefined): Election[] {
  return db.event.election_ids
    .map((id) => db.elections.find((e) => e.id === id)!)
    .filter((e) => e && (e.scope_college_id === null || e.scope_college_id === collegeId));
}

/** Student ID format NN-N-NNNNN */
export const STUDENT_ID_RE = /^\d{2}-\d-\d{5}$/;

/** "21-1-04834" → "21-1-•••34" */
export function maskStudentId(id: string): string {
  return id.length >= 2 ? `${id.slice(0, 5)}•••${id.slice(-2)}` : id;
}

/** Two-person check: the approver must be a different person from whoever started it. */
export function isSecondPerson(startedBy: ID | undefined, approver: ID | null): boolean {
  return !!approver && !!startedBy && startedBy !== approver;
}

/** A scheduled result counts as published once its time has passed (BR: scheduled publication). */
export function releaseDue<T extends { status: string; publish_at?: string; published_at?: string }>(results: T[], atMs: number): T[] {
  return results.map((r) => (r.status === 'scheduled' && r.publish_at && Date.parse(r.publish_at) <= atMs ? { ...r, status: 'published', published_at: r.publish_at } : r));
}

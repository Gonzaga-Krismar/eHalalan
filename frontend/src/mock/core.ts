// Shared helpers for every mock/api/* file. Mirrors what Laravel middleware + services would do.
import { getState, setState } from './store';
import { permissionsOf, hasPerm, type Permissions, type Sensitive } from './rules';
import type { AuditEntry, DemoEmail, Level, Module, Person, SeedData, ID } from '@/data/types';
import type { ScenarioKey } from './scenarios';

export type ApiErrorBody = { status: number; code: string; message: string; fields?: Record<string, string> };
export type Result<T> = { ok: true; data: T } | { ok: false; error: ApiErrorBody };

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: Record<string, string>) { super(message); }
}

export function ok<T>(data: T): Result<T> { return { ok: true, data }; }

/** Wrap an endpoint body: latency, server_down, then turn thrown ApiErrors into Result errors. */
export async function handle<T>(fn: () => T | Promise<T>, opts: { fast?: boolean } = {}): Promise<Result<T>> {
  await latency(opts.fast);
  try {
    failIfScenario('server_down');
    if (scenario('recovery_mode')) {
      // Recovery mode: reads still work, writes to voting are refused by the voting endpoints themselves.
    }
    return ok(await fn());
  } catch (e) {
    if (e instanceof ApiError) return { ok: false, error: { status: e.status, code: e.code, message: e.message, fields: e.fields } };
    console.error(e);
    return { ok: false, error: { status: 500, code: 'server_error', message: 'Something went wrong on our side. Try again.' } };
  }
}

export function latency(fast = false): Promise<void> {
  const slow = scenario('slow_network');
  const ms = slow ? 2000 + Math.random() * 2000 : fast ? 120 + Math.random() * 120 : 300 + Math.random() * 400;
  return new Promise((r) => setTimeout(r, ms));
}

export function scenario(key: ScenarioKey): boolean { return !!getState().scenarios[key]; }

export function failIfScenario(key: ScenarioKey): void {
  if (key === 'server_down' && scenario('server_down')) {
    throw new ApiError(503, 'unavailable', "eHalalan is busy right now. We're trying again. Nothing you've submitted is lost.");
  }
}

// ───────────── Clock ─────────────
/** The demo clock: the moment's clock, running forward in real time from when it was set. */
export function now(): Date {
  const { clock, clock_set_at } = getState().session;
  return new Date(Date.parse(clock) + (Date.now() - clock_set_at));
}
/** ISO with +08:00 offset (Asia/Manila) */
export function nowIso(): string { return toManilaIso(now()); }
export function toManilaIso(d: Date): string {
  const m = new Date(d.getTime() + 8 * 3600_000);
  return m.toISOString().replace(/\.\d{3}Z$/, '+08:00');
}

// ───────────── Current user + permissions ─────────────
export function currentUser(): Person | null {
  const { actor_id } = getState().session;
  return actor_id ? getState().db.people.find((p) => p.id === actor_id) ?? null : null;
}
export function currentPermissions(): Permissions {
  return permissionsOf(currentUser(), getState().db.roles);
}

/** 401 if signed out, 403 if the role lacks module·level. Optional college scope check. */
export function requirePerm(module: Module, level: Level = 'view', opts: { college_id?: ID | null; sensitive?: Sensitive } = {}): Person {
  const user = currentUser();
  if (!user) throw new ApiError(401, 'signed_out', 'Please sign in again.');
  const p = currentPermissions();
  if (!hasPerm(p, module, level)) throw new ApiError(403, 'forbidden', "You don't have access to this. Ask your ELECOM head.");
  if (opts.sensitive && !p.sensitive.includes(opts.sensitive)) throw new ApiError(403, 'forbidden', "This needs a sensitive permission you don't have.");
  if (opts.college_id && p.college_id && opts.college_id !== p.college_id) {
    throw new ApiError(403, 'out_of_scope', 'This belongs to another college. You can only act for your own college.');
  }
  return user;
}

/** Any signed-in staff member (including party watchers). */
export function requireStaff(): Person {
  const user = currentUser();
  if (!user) throw new ApiError(401, 'signed_out', 'Please sign in again.');
  if (!currentPermissions().is_staff) throw new ApiError(403, 'forbidden', "You don't have access to the staff console.");
  return user;
}

/** A signed-in student. */
export function requireStudent(): Person {
  const user = currentUser();
  if (!user) throw new ApiError(401, 'signed_out', 'Please sign in to continue.');
  if (user.kind !== 'student') throw new ApiError(403, 'forbidden', 'This page is for students.');
  return user;
}

// ───────────── Writes: audit + demo email ─────────────
let seq = 1000;
export function nextId(prefix: string): string { seq += 1; return `${prefix}-${seq}`; }

/** Append an audit entry written as a sentence. */
export function audit(module: AuditEntry['module'], sentence: string, election_id?: ID): void {
  const actor = currentUser();
  const entry: AuditEntry = { id: nextId('aud'), at: nowIso(), actor_id: actor?.id ?? 'system', module, sentence, election_id };
  setState((d) => { d.db = { ...d.db, audit: [entry, ...d.db.audit] }; });
}

/** Instead of sending email, push it to the Demo inbox. */
export function sendEmail(to: string, subject: string, body: string, code?: string): DemoEmail {
  const email: DemoEmail = { id: nextId('mail'), at: nowIso(), to, subject, body, code };
  setState((d) => { d.db = { ...d.db, demo_emails: [email, ...d.db.demo_emails].slice(0, 20) }; });
  return email;
}

/** Actor label for audit sentences: "Rina V. (College C desk)" */
export function actorLabel(p: Person | null = currentUser()): string {
  if (!p) return 'Someone';
  return p.title ? `${p.short_name} (${p.title})` : p.short_name;
}

// ───────────── Area-specific extra state ─────────────
export function getExt<T>(key: string, fallback: T): T {
  const v = getState().ext[key];
  return v === undefined ? fallback : (v as T);
}
export function setExt<T>(key: string, value: T): void {
  setState((d) => { d.ext[key] = value; });
}

/** Read-only access to the in-memory database. Only mock/api/* may call this. */
export function db(): SeedData { return getState().db; }
/** Write to the database. Replace arrays immutably, e.g. d.applications = d.applications.map(...). */
export function mutateDb(fn: (db: SeedData) => void): void {
  setState((d) => { d.db = { ...d.db }; fn(d.db); });
}

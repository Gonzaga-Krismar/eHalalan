// Formatting helpers. Dates like "Apr 29, 5:00 PM". Times are Asia/Manila (+08:00).
const TZ = 'Asia/Manila';

export function fmtNumber(n: number | null | undefined): string {
  return n === null || n === undefined ? '—' : n.toLocaleString('en-US');
}
export function fmtPct(n: number, digits = 1): string { return `${n.toFixed(digits)}%`; }
export function pct(part: number, whole: number, digits = 1): string { return whole ? fmtPct((part / whole) * 100, digits) : '0%'; }

function d(v: string | Date): Date { return typeof v === 'string' ? new Date(v) : v; }

/** "5:00 PM" */
export function fmtTime(v: string | Date): string {
  return d(v).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: TZ });
}
/** "Apr 29" */
export function fmtDay(v: string | Date): string {
  return d(v).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: TZ });
}
/** "Thu, Apr 29" */
export function fmtWeekday(v: string | Date): string {
  return d(v).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: TZ });
}
/** "Thursday, Apr 29" */
export function fmtLongDay(v: string | Date): string {
  return d(v).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: TZ });
}
/** "Apr 29, 5:00 PM" */
export function fmtDateTime(v: string | Date): string { return `${fmtDay(v)}, ${fmtTime(v)}`; }

/** "3:12:40" (h:mm:ss) or "12:40" (mm:ss) */
export function fmtCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const pad = (x: number) => String(x).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}
/** "3h 12m" */
export function fmtDuration(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(m / 60);
  return h > 0 ? `${h}h ${m % 60}m` : `${m} min`;
}
/** "in 3 days" / "2 hours ago" (relative to the demo clock passed in) */
export function fmtRelative(v: string | Date, nowDate: Date): string {
  const diff = d(v).getTime() - nowDate.getTime();
  const abs = Math.abs(diff);
  const units: [number, string][] = [[86400000, 'day'], [3600000, 'hour'], [60000, 'minute']];
  for (const [ms, name] of units) {
    if (abs >= ms) { const n = Math.round(abs / ms); return diff > 0 ? `in ${n} ${name}${n > 1 ? 's' : ''}` : `${n} ${name}${n > 1 ? 's' : ''} ago`; }
  }
  return diff > 0 ? 'in a moment' : 'just now';
}

/** Join class names, skipping falsy values. */
export function cn(...parts: Array<string | false | null | undefined>): string { return parts.filter(Boolean).join(' '); }

// `cn` only joins, so two utilities for the same property are decided by stylesheet order.
// Use this where a caller's className must beat a component's own default.
const SAME_PROPERTY: RegExp[] = [/^bg-/, /^text-(?:white|black|ink|green|danger|warn|wait|info|success|closed|\[#)/, /^text-\[\d/, /^h-/, /^min-h-/];
export function override(base: string, extra?: string): string {
  if (!extra) return base;
  const hit = SAME_PROPERTY.filter((g) => extra.split(/\s+/).some((c) => g.test(c)));
  return cn(base.split(/\s+/).filter((c) => !hit.some((g) => g.test(c))).join(' '), extra);
}

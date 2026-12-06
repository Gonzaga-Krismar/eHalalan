const tz = 'Asia/Manila';

export const fmtNumber = (n: number | null | undefined) => (n ?? 0).toLocaleString('en-PH');

export const fmtDate = (iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) =>
    iso ? new Date(iso).toLocaleDateString('en-US', { timeZone: tz, ...opts }) : '—';

export const fmtTime = (iso: string | null | undefined) =>
    iso ? new Date(iso).toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }) : '—';

export const fmtDateTime = (iso: string | null | undefined) =>
    iso ? `${fmtDate(iso, { weekday: 'short', month: 'short', day: 'numeric' })} · ${fmtTime(iso)}` : '—';

export const fmtFull = (iso: string | null | undefined) =>
    iso
        ? new Date(iso).toLocaleString('en-US', { timeZone: tz, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
        : '—';

export const pct = (part: number, whole: number) => (whole ? Math.round((part * 1000) / whole) / 10 : 0);

export const fmtBytes = (b: number) => (b > 1024 * 1024 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** "21 h left", "45 min left", "closed" */
export function timeLeft(iso: string | null | undefined, now = Date.now()): string {
    if (!iso) return '';
    const ms = new Date(iso).getTime() - now;
    if (ms <= 0) return 'closed';
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    if (h >= 48) return `${Math.floor(h / 24)} days left`;
    return h > 0 ? `${h} h ${m} min left` : `${m} min left`;
}

export const toLocalInput = (iso: string | null | undefined) => {
    if (!iso) return '';
    const d = new Date(iso);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

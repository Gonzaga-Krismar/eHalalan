// Small pieces shared by the student sign-in / registration screens.
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { TextField, type TextFieldProps } from '@/components/ui';

/** "211004834" → "21-1-04834" while typing */
export function formatStudentId(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 8);
  return d.slice(0, 2) + (d.length > 2 ? '-' + d.slice(2, 3) : '') + (d.length > 3 ? '-' + d.slice(3) : '');
}

export function StudentIdField({ value, onChange, ...rest }: Omit<TextFieldProps, 'value' | 'onChange'> & { value: string; onChange: (v: string) => void }) {
  return (
    <TextField inputMode="numeric" autoComplete="off" placeholder="21-1-04834" maxLength={10} value={value}
      onChange={(e: ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value;
        // let Backspace remove a dash without re-adding it
        onChange(raw.length < value.length ? raw.replace(/-$/, '') : formatStudentId(raw));
      }} {...rest} />
  );
}

/** Seconds left on a "Resend in 0:59" timer. start() restarts it. */
export function useCountdown(seconds: number) {
  const [until, setUntil] = useState(0);
  const [, tick] = useState(0);
  useEffect(() => { if (!until) return; const id = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(id); }, [until]);
  const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  return { left, start: (s = seconds) => setUntil(Date.now() + s * 1000), label: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` };
}

/** A fake QR drawn with SVG squares. Looks like a QR, carries nothing. */
export function FakeQr({ seed, size = 220 }: { seed: string; size?: number }) {
  const N = 25;
  const cells = useMemo(() => {
    let h = 2166136261;
    for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const rand = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
    const out: Array<[number, number]> = [];
    const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x >= N - 8 && y < 8) || (x < 8 && y >= N - 8);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!inFinder(x, y) && rand() > 0.5) out.push([x, y]);
    return out;
  }, [seed]);
  const finder = (ox: number, oy: number) => (
    <g key={`${ox}${oy}`} transform={`translate(${ox} ${oy})`}>
      <rect width="7" height="7" fill="#111" /><rect x="1" y="1" width="5" height="5" fill="#fff" /><rect x="2" y="2" width="3" height="3" fill="#111" />
    </g>
  );
  return (
    <svg role="img" aria-label="Your QR code" width={size} height={size} viewBox={`-1 -1 ${N + 2} ${N + 2}`} className="rounded-xl bg-white" shapeRendering="crispEdges">
      <rect x="-1" y="-1" width={N + 2} height={N + 2} fill="#fff" />
      {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#111" />)}
      {finder(0, 0)}{finder(N - 7, 0)}{finder(0, N - 7)}
    </svg>
  );
}

export { AccessHelp, AccessHelpButton, useLargeText } from './AccessHelp';
export { StepList, type Step } from './StepList';

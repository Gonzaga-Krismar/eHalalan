import { SquareCheckBig } from 'lucide-react';
import { cn } from '@/lib/format';
import { Link } from '@/lib/router';

/** Hero-gradient rounded square, white vote icon, gold dot. The only boxed mark in the app. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <span aria-hidden className="bg-hero relative inline-flex shrink-0 items-center justify-center rounded-[11px] text-white" style={{ width: size, height: size }}>
      <SquareCheckBig style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={2.1} />
      <span className="absolute top-[5px] right-[5px] size-[5px] rounded-full bg-gold" />
    </span>
  );
}

export function Logo({ to = '/', sub, className }: { to?: string; sub?: string; className?: string }) {
  return (
    <Link to={to} className={cn('inline-flex min-h-11 items-center gap-2.5 rounded-xl', className)} aria-label="eHalalan home">
      <LogoMark />
      <span className="leading-tight">
        <span className="block text-[18px] font-extrabold tracking-[-0.02em] text-ink">eHalalan</span>
        {sub && <span className="block text-[12px] font-medium text-ink-3">{sub}</span>}
      </span>
    </Link>
  );
}

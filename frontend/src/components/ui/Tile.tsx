import type { HTMLAttributes, ReactNode, ElementType } from 'react';
import { cn } from '@/lib/format';

/** White rounded tile, flat on the canvas (no border, no shadow). */
export function Tile({ as: As = 'section', className, pad = 'md', ...rest }: HTMLAttributes<HTMLElement> & { as?: ElementType; pad?: 'none' | 'sm' | 'md' | 'lg' }) {
  const p = { none: '', sm: 'p-4', md: 'p-5 md:p-6', lg: 'p-6 md:p-7' }[pad];
  return <As className={cn('bg-tile rounded-tile', p, className)} {...rest} />;
}

/** Tile title row: headline left, optional action right. */
export function TileHeader({ title, action, sub, icon, className }: { title: ReactNode; action?: ReactNode; sub?: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-4 flex items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-[18px] leading-6 font-extrabold tracking-[-0.02em] text-ink">
          {icon && <span className="text-green [&>svg]:size-5" aria-hidden>{icon}</span>}{title}
        </h2>
        {sub && <p className="mt-0.5 text-[13px] text-ink-3">{sub}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Green gradient hero tile. Max one per screen. Large faint icon behind. */
export function HeroTile({ children, bgIcon, className }: { children: ReactNode; bgIcon?: ReactNode; className?: string }) {
  return (
    <section className={cn('bg-hero relative overflow-hidden rounded-[28px] p-6 text-white md:p-7', className)}>
      {bgIcon && <div aria-hidden className="pointer-events-none absolute -top-4 -right-6 text-white/10 [&>svg]:size-48 [&>svg]:stroke-[1.4]">{bgIcon}</div>}
      <div className="relative">{children}</div>
    </section>
  );
}

/** Page anatomy: eyebrow → large title → optional actions. The h1 gets focus after navigation. */
export function PageHeader({ eyebrow, title, actions, sub, className }: { eyebrow?: ReactNode; title: ReactNode; actions?: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <header className={cn('mb-5 flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="min-w-0">
        {eyebrow && <p className="text-[14px] font-semibold text-ink-3-grey">{eyebrow}</p>}
        <h1 tabIndex={-1} className="text-[32px] leading-[36px] font-extrabold tracking-[-0.035em] text-ink outline-none md:text-[34px] md:leading-[38px]">{title}</h1>
        {sub && <p className="mt-1.5 max-w-2xl text-[15px] text-ink-3-grey">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** Bento grid: phone 2 columns (or 1), desktop 12. Children set their own col-span. */
export function Bento({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('grid grid-cols-2 gap-3 md:grid-cols-12 md:gap-4', className)} {...rest} />;
}

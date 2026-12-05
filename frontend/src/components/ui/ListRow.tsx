import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/format';
import { Link } from '@/lib/router';

/** 44 px+ row: bare icon, label, value right, chevron. Put rows inside <ListGroup>. */
export function ListRow({ icon, label, sub, value, to, onClick, chevron = !!(to || onClick), className }: { icon?: ReactNode; label: ReactNode; sub?: ReactNode; value?: ReactNode; to?: string; onClick?: () => void; chevron?: boolean; className?: string }) {
  const inner = (
    <>
      {icon && <span className="shrink-0 text-green [&>svg]:size-5" aria-hidden>{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-ink-2">{label}</span>
        {sub && <span className="block text-[13px] text-ink-3">{sub}</span>}
      </span>
      {value !== undefined && <span className="shrink-0 text-right text-[15px] font-semibold text-ink">{value}</span>}
      {chevron && <ChevronRight className="size-4 shrink-0 text-ink-4" aria-hidden />}
    </>
  );
  const cls = cn('flex min-h-12 w-full items-center gap-3 py-2.5 text-left', className);
  if (to) return <Link to={to} className={cn(cls, 'press rounded-xl')}>{inner}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cn(cls, 'press rounded-xl')}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

export function ListGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('divide-y divide-hairline [&>*]:rounded-none', className)}>{children}</div>;
}

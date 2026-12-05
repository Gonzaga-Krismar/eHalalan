import type { ReactNode } from 'react';
import { CircleAlert, Info, TriangleAlert, CircleCheck } from 'lucide-react';
import { cn } from '@/lib/format';

export function Callout({ tone = 'info', title, children, action, className, icon }: { tone?: 'info' | 'warning' | 'error' | 'success'; title?: ReactNode; children?: ReactNode; action?: ReactNode; className?: string; icon?: ReactNode }) {
  const t = {
    info: { cls: 'bg-info-bg text-info-fg', Icon: Info },
    warning: { cls: 'bg-warn-bg text-warn-fg', Icon: TriangleAlert },
    error: { cls: 'bg-danger-bg text-danger-fg', Icon: CircleAlert },
    success: { cls: 'bg-green-light text-green-dark', Icon: CircleCheck },
  }[tone];
  return (
    <div role={tone === 'error' ? 'alert' : undefined} className={cn('flex items-start gap-3 rounded-[18px] px-4 py-3 text-[14px] leading-5', t.cls, className)}>
      <span className={cn('mt-px shrink-0 [&>svg]:size-5', tone === 'warning' && 'text-warn-icon')} aria-hidden>{icon ?? <t.Icon />}</span>
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold">{title}</p>}
        {children && <div className={cn(!!title && 'mt-0.5')}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}

import { LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/format';

export function Spinner({ className, label = 'Loading' }: { className?: string; label?: string }) {
  return <LoaderCircle role="status" aria-label={label} className={cn('size-5 animate-spin text-green', className)} />;
}

/** Grey block with shimmer. Match the radius of the content it stands for. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('skeleton rounded-xl bg-[#ECECEF] dark:bg-[#2C2C2E]', className)} />;
}

/** A tile-shaped loading placeholder with n text lines. */
export function SkeletonTile({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn('rounded-tile bg-tile p-5', className)} aria-busy="true" aria-label="Loading">
      <Skeleton className="mb-4 h-5 w-1/3" />
      {Array.from({ length: lines }, (_, i) => <Skeleton key={i} className={cn('mb-2.5 h-4', i === lines - 1 ? 'w-2/3' : 'w-full')} />)}
    </div>
  );
}

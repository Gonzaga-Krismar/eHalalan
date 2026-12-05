import { Hammer } from 'lucide-react';
import { Tile, PageHeader } from '@/components/ui';
import type { RouteDef } from '@/routes';

/** Shown for routes whose screen file doesn't exist yet. */
export function Placeholder({ route }: { route: RouteDef }) {
  return (
    <div data-screen={route.id}>
      <PageHeader eyebrow={`${route.id} · ${route.tier}`} title={route.name} />
      <Tile className="flex items-center gap-3"><Hammer className="size-6 text-green" aria-hidden /><p className="text-ink-2">This screen is not built yet.</p></Tile>
    </div>
  );
}

import type { ReactNode } from 'react';
import { DemoStrip } from './DemoStrip';
import { Logo } from '@/components/ui';

/** Sign-in pages: centred card column. */
export function BareLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-canvas">
      <DemoStrip />
      <div className="mx-auto flex max-w-[480px] flex-col px-4 pt-6 pb-24">
        <div className="mb-6"><Logo /></div>
        <main id="main">{children}</main>
      </div>
    </div>
  );
}

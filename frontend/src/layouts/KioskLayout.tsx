import { useEffect, type ReactNode } from 'react';

/** Kiosk: no chrome at all, always high-contrast light. Nothing to navigate away with. */
export function KioskLayout({ children }: { children: ReactNode }) {
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.dataset.theme;
    html.dataset.theme = 'light';
    return () => { if (prev) html.dataset.theme = prev; else delete html.dataset.theme; };
  }, []);
  return (
    <div data-layout="kiosk" className="min-h-dvh bg-canvas text-ink">
      <main id="main" className="mx-auto max-w-[900px] px-6 py-8">{children}</main>
    </div>
  );
}

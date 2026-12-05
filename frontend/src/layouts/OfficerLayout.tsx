import type { ReactNode } from 'react';
import { Lock, TriangleAlert, MapPin } from 'lucide-react';
import { DemoStrip } from './DemoStrip';
import { LogoMark } from '@/components/ui';
import { Button } from '@/components/ui/Button';
import { useSession, getOfficerContext } from '@/mock/api';
import { navigate, useLocation } from '@/lib/router';

/** Officer tablet: header with polling place, officer name, Incident, Lock screen. No nav. */
export function OfficerLayout({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const ctx = getOfficerContext();
  const { path } = useLocation();
  return (
    <div className="min-h-dvh bg-canvas">
      <DemoStrip />
      <header className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-3 px-4 pt-4 md:px-7">
        <div className="flex items-center gap-3">
          <LogoMark />
          <div className="leading-tight">
            <p className="flex items-center gap-1.5 text-[16px] font-extrabold text-ink"><MapPin className="size-4 text-green" aria-hidden />{ctx.polling_place}</p>
            <p className="text-[13px] text-ink-3">{user?.display_name ?? 'Officer'} · Polling officer</p>
          </div>
        </div>
        <div className="flex gap-2">
          {path !== '/polling/incident' && <Button variant="secondary" icon={<TriangleAlert className="size-[18px]" />} to="/polling/incident">Incident</Button>}
          <Button variant="secondary" icon={<Lock className="size-[18px]" />} onClick={() => navigate('/polling/signin?locked=1')}>Lock screen</Button>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-[1100px] px-4 pt-5 pb-24 md:px-7">{children}</main>
    </div>
  );
}

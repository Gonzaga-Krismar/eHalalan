// Public + Student chrome.
// Primary navigation: desktop header text links; phone and tablet: the white floating pill.
// Secondary navigation: "More" (desktop) / "Menu" (phone) lists only the pages that are NOT already
// on screen in the primary navigation, and a quiet footer repeats the housekeeping pages.
// Student routes under /me show the Me tabs.
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { House, Users, SquareCheckBig, ChartColumn, User, Menu, LogIn } from 'lucide-react';
import { DemoStrip } from './DemoStrip';
import { Logo, Avatar, partyKey } from '@/components/ui';
import { Dialog, LinkTabs } from '@/components/patterns';
import { Link, useLocation } from '@/lib/router';
import { cn } from '@/lib/format';
import { useSession } from '@/mock/api';
import type { RouteDef } from '@/routes';

/** Desktop header. The first four are the same places, in the same order, as the phone pill. */
const PRIMARY = [
  { to: '/', label: 'Home' }, { to: '/candidates', label: 'Candidates' }, { to: '/vote', label: 'Vote' }, { to: '/results', label: 'Results' },
  { to: '/news', label: 'News' }, { to: '/schedule', label: 'Schedule' }, { to: '/guide', label: 'Guide' },
];

/** Everything that is not always visible in the primary navigation. `inHeader` pages are left out of the desktop list. */
export const SITE_MAP: Array<{ group: string; links: Array<{ to: string; label: string; inHeader?: boolean }> }> = [
  { group: 'Election', links: [{ to: '/news', label: 'News', inHeader: true }, { to: '/schedule', label: 'Schedule', inHeader: true }, { to: '/elections', label: 'Elections' }, { to: '/status', label: 'Election status' }] },
  { group: 'Candidates and results', links: [{ to: '/compare', label: 'Compare candidates' }, { to: '/officials', label: 'Elected officials' }, { to: '/live', label: 'Live turnout' }] },
  { group: 'Voting', links: [{ to: '/practice', label: 'Practice ballot' }, { to: '/polling-places', label: 'Polling places and help desks' }] },
  { group: 'Help', links: [{ to: '/guide', label: 'Voter guide and FAQ', inHeader: true }, { to: '/help', label: 'Help and report a problem' }, { to: '/help?topic=access', label: 'Accessibility help' }, { to: '/documents', label: 'Rules and documents' }, { to: '/about', label: 'About ELECOM' }, { to: '/privacy', label: 'Privacy' }] },
  { group: 'Staff', links: [{ to: '/console/signin', label: 'Staff console' }, { to: '/polling/signin', label: 'Polling place sign-in' }] },
];

const FOOTER = [
  { to: '/elections', label: 'Elections' }, { to: '/polling-places', label: 'Polling places' }, { to: '/status', label: 'Election status' },
  { to: '/officials', label: 'Elected officials' }, { to: '/documents', label: 'Rules and documents' }, { to: '/about', label: 'About ELECOM' },
  { to: '/help', label: 'Help' }, { to: '/help?topic=access', label: 'Accessibility help' }, { to: '/privacy', label: 'Privacy' },
];

function isActive(path: string, to: string) { return to === '/' ? path === '/' : path === to || path.startsWith(to + '/'); }

const WIDE = '(min-width: 1024px)';
function useWide(): boolean {
  return useSyncExternalStore(
    (fn) => { const m = window.matchMedia(WIDE); m.addEventListener('change', fn); return () => m.removeEventListener('change', fn); },
    () => window.matchMedia(WIDE).matches,
  );
}

export function PublicLayout({ route, children }: { route: RouteDef; children: ReactNode }) {
  const { path } = useLocation();
  const { user, is_student } = useSession();
  const [menu, setMenu] = useState(false);
  const wide = useWide();
  useEffect(() => setMenu(false), [path]);
  const focus = !!route.focus;
  const meTo = user ? (is_student ? '/me' : '/console') : '/signin';
  const nav = [
    { to: '/', label: 'Home', Icon: House },
    { to: '/candidates', label: 'Candidates', Icon: Users },
    { to: '/vote', label: 'Vote', Icon: SquareCheckBig },
    { to: '/results', label: 'Results', Icon: ChartColumn },
    { to: meTo, label: 'Me', Icon: User, match: '/me' },
  ];
  const menuLabel = wide ? 'More' : 'Menu';

  return (
    <div className="min-h-dvh bg-canvas">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.querySelector<HTMLElement>('main h1')?.focus(); }}
        className="sr-only z-[80] rounded-xl bg-tile px-4 py-2 font-bold text-green focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      <DemoStrip />
      {!focus && (
        <header className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 pt-3 max-[359px]:gap-x-1 max-[359px]:px-3 md:px-7 md:pt-5">
          <Logo />
          <nav aria-label="Main" className="hidden items-center gap-6 lg:flex">
            {PRIMARY.map((l) => {
              const on = isActive(path, l.to);
              return (
                <Link key={l.to} to={l.to} aria-current={on ? 'page' : undefined}
                  className={cn('inline-flex min-h-11 items-center border-b-[3px] pt-[3px] text-[15px]', on ? 'border-green font-bold text-ink' : 'border-transparent font-semibold text-ink-3-grey hover:text-ink')}>{l.label}</Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-1 md:gap-2 lg:ml-0">
            <button type="button" onClick={() => setMenu(true)} className="press inline-flex h-11 min-w-11 items-center gap-1.5 rounded-xl px-3 text-[15px] font-bold text-ink max-[359px]:px-1.5" aria-haspopup="dialog">
              <Menu className="size-[18px] text-green" aria-hidden />{menuLabel}
            </button>
            {user ? (
              <Link to={meTo} className="press inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full text-[15px] font-bold text-ink sm:bg-tile sm:py-1 sm:pr-4 sm:pl-1" aria-label={`${user.display_name}, open my page`}>
                <Avatar initials={user.initials} party={user.kind === 'student' ? 'neutral' : partyKey(null)} size={36} />
                <span className="hidden sm:inline">{user.short_name}</span>
              </Link>
            ) : (
              <Link to="/signin" className="press inline-flex h-11 items-center gap-2 rounded-full bg-tile px-4 text-[15px] font-bold whitespace-nowrap text-green max-[359px]:px-3">
                <LogIn className="size-[18px] max-[359px]:hidden" aria-hidden />Sign in
              </Link>
            )}
          </div>
        </header>
      )}

      <main id="main" className={cn('mx-auto max-w-[1200px] px-4 pt-5 md:px-7 md:pt-7', focus ? 'pb-10' : 'pb-10 lg:pb-12')}>
        {route.meTab && user && is_student && <MeTabs active={route.meTab} />}
        {children}
      </main>

      {!focus && (
        <footer className="mx-auto max-w-[1200px] px-4 pb-[120px] md:px-7 lg:pb-10">
          <div className="border-t border-ink-4/30 pt-3">
            <nav aria-label="More pages">
              <ul className="grid grid-cols-2 gap-x-6 md:flex md:flex-wrap">
                {FOOTER.map((l) => <li key={l.to}><Link to={l.to} aria-current={isActive(path, l.to) ? 'page' : undefined} className="flex min-h-11 min-w-11 items-center text-[14px] lg:min-w-0 font-semibold text-ink-3-grey hover:text-ink">{l.label}</Link></li>)}
              </ul>
            </nav>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 text-[13px] text-ink-3-grey">
              <span>Mock election · synthetic data</span>
              <Link to="/console/signin" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2">Staff console</Link>
              <Link to="/polling/signin" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2">Polling place sign-in</Link>
            </p>
          </div>
        </footer>
      )}

      {!focus && (
        <nav aria-label="Main" className="fixed inset-x-4 bottom-4 z-40 lg:hidden">
          <ul className="material-float mx-auto flex h-[66px] max-w-[480px] items-stretch gap-1 rounded-full bg-white! p-[7px]">
            {nav.map(({ to, label, Icon, match }) => {
              const active = isActive(path, match ?? to) || (label === 'Me' && (path.startsWith('/me') || path === '/signin'));
              return (
                <li key={label} className="flex-1">
                  <Link to={to} aria-current={active ? 'page' : undefined}
                    className={cn('press flex h-full flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold', active ? 'bg-[#E6F2EA] text-[#0D4A2B]' : 'text-[#3F7A58]')}>
                    <Icon className="size-[22px]" strokeWidth={active ? 2.2 : 1.9} aria-hidden />{label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      <Dialog open={menu} onClose={() => setMenu(false)} title={wide ? 'More pages' : 'Menu'} wide>
        <nav aria-label={menuLabel} className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {SITE_MAP.map((g) => (
            <div key={g.group}>
              <h3 className="mb-1 text-[13px] font-semibold text-ink-3">{g.group}</h3>
              <ul>
                {g.links.filter((l) => !(wide && l.inHeader)).map((l) => {
                  const on = isActive(path, l.to);
                  return <li key={l.to}><Link to={l.to} onClick={() => setMenu(false)} aria-current={on ? 'page' : undefined} className={cn('flex min-h-11 items-center rounded-xl text-[16px] font-semibold hover:text-green', on ? 'text-green' : 'text-ink')}>{l.label}</Link></li>;
                })}
              </ul>
            </div>
          ))}
        </nav>
      </Dialog>
    </div>
  );
}

function MeTabs({ active }: { active: string }) {
  const { user } = useSession();
  const caps = user?.capabilities ?? [];
  const tabs = [
    { key: 'status', to: '/me', label: 'Status' },
    ...(caps.includes('candidate') ? [{ key: 'candidacy', to: '/me/candidacy', label: 'Candidacy' }] : []),
    ...(caps.includes('party_rep') ? [{ key: 'party', to: '/me/party', label: 'Party' }] : []),
    { key: 'notices', to: '/me/notices', label: 'Notices' },
    { key: 'account', to: '/me/account', label: 'Account' },
  ];
  return <LinkTabs tabs={tabs} active={active} label="My pages" />;
}

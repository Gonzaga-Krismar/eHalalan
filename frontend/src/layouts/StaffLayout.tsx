// Staff console: 248 px sidebar on the grey canvas (≥1024 px), top bar with search (Ctrl K), notifications, help.
// Below 1024 px the sidebar collapses into a Menu sheet.
// Two navigation levels: modules (primary), and the pages of the current module (secondary):
// an indented list in the sidebar on desktop, a "section" button above the page on phone and tablet
// (not on desk mode, a focused task with its own exit).
import { Suspense, useEffect, useState, type ReactNode } from 'react';
import {
  House, Megaphone, Users, UserCheck, SquareCheckBig, ChartColumn, FileText, Shield, Search, Bell, CircleHelp, Menu, LogOut, CalendarDays, ChevronsUpDown, ChevronDown, Activity, History, Award,
} from 'lucide-react';
import { DemoStrip } from './DemoStrip';
import { Logo, Avatar, CountBadge } from '@/components/ui';
import { Dialog } from '@/components/patterns';
import { Link, useLocation, navigate } from '@/lib/router';
import { cn } from '@/lib/format';
import { useSession, useConsoleElection, setConsoleElection, getConsoleCounts, getUnreadNotificationCount, signOut } from '@/mock/api';
import { hasPerm } from '@/mock/rules';
import { getScreen } from '@/screenRegistry';
import { OVERLAYS } from '@/routes';
import type { Level, Module } from '@/data/types';

interface NavItem { to: string; label: string; Icon: typeof House; module?: Module; count?: number; countLabel?: string; urgent?: boolean; match: string }

/** Pages inside a module. `under` lists path prefixes that belong to this page; `group` starts a labelled sub-group. */
interface SubPage { to: string; label: string; level: Level; under?: string[]; group?: string }
const SECTIONS: Partial<Record<Module, { label: string; pages: SubPage[] }>> = {
  info: { label: 'Info', pages: [
    { to: '/console/info/elections', label: 'Elections', level: 'view' },
    { to: '/console/info/news', label: 'News', level: 'view' },
    { to: '/console/info/pages', label: 'Pages and documents', level: 'manage' },
    { to: '/console/info/events/ev-2027', label: 'Voting event', level: 'manage', under: ['/console/info/events'] },
  ] },
  candidacy: { label: 'Candidacy', pages: [
    { to: '/console/candidacy', label: 'Overview', level: 'view' },
    { to: '/console/candidacy/queue', label: 'Screening queue', level: 'view', under: ['/console/candidacy/applications'] },
    { to: '/console/candidacy/hardcopy', label: 'Hardcopy desk', level: 'manage' },
    { to: '/console/candidacy/parties', label: 'Parties', level: 'manage' },
    { to: '/console/candidacy/materials', label: 'Campaign materials', level: 'approve' },
  ] },
  registry: { label: 'Voter registry', pages: [
    { to: '/console/registry', label: 'Voter list', level: 'view', under: ['/console/registry/help'] },
    { to: '/console/registry/desk', label: 'Desk mode', level: 'approve' },
    { to: '/console/registry/exceptions', label: 'Exceptions', level: 'manage' },
    { to: '/console/registry/progress', label: 'Progress and reminders', level: 'view' },
    { to: '/console/registry/corrections', label: 'Corrections', level: 'manage' },
    { to: '/console/registry/import', label: 'Import voter list', level: 'manage', group: 'List updates' },
    { to: '/console/registry/refresh', label: 'Refresh: what changed', level: 'manage' },
  ] },
};

function currentSub(pages: SubPage[], path: string): SubPage | undefined {
  let best: SubPage | undefined; let len = -1;
  for (const p of pages) for (const prefix of [p.to, ...(p.under ?? [])]) {
    if ((path === prefix || path.startsWith(`${prefix}/`)) && prefix.length > len) { best = p; len = prefix.length; }
  }
  return best;
}

function SubNav({ pages, current, onPick, label }: { pages: SubPage[]; current?: SubPage; onPick: () => void; label: string }) {
  return (
    <ul aria-label={label} className="flex flex-col">
      {pages.map((p) => (
        <li key={p.to}>
          {p.group && <p className="mt-2 border-t border-ink-4/25 px-3 pt-2 pb-0.5 text-[12px] font-semibold text-ink-3-grey">{p.group}</p>}
          <Link to={p.to} onClick={onPick} aria-current={current?.to === p.to ? 'page' : undefined}
            className={cn('press flex min-h-11 items-center border-l-[3px] px-3 text-[14px] leading-5 lg:min-h-9', current?.to === p.to ? 'border-green font-bold text-ink' : 'border-transparent font-medium text-ink-2 hover:text-ink')}>
            {p.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function StaffLayout({ children }: { children: ReactNode }) {
  const { path } = useLocation();
  const { user, perms } = useSession();
  const { election_id, elections } = useConsoleElection();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [help, setHelp] = useState(false);
  const [switcher, setSwitcher] = useState(false);
  const [section, setSection] = useState(false);
  useEffect(() => { setMenu(false); setSection(false); }, [path]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const counts = getConsoleCounts();
  const items: NavItem[] = perms.is_watcher && !perms.grants.registry
    ? [
        { to: '/console', label: 'Today', Icon: House, match: '/console' },
        { to: '/console/tally/turnout', label: 'Turnout monitor', Icon: Activity, match: '/console/tally/turnout' },
        { to: '/status', label: 'Election timeline', Icon: History, match: '/status' },
        { to: '/console/tally/certify/el-ssc-2027', label: 'Certification', Icon: Award, match: '/console/tally/certify' },
      ]
    : ([
        { to: '/console', label: 'Today', Icon: House, match: '/console' },
        { to: '/console/info/elections', label: 'Info', Icon: Megaphone, module: 'info', match: '/console/info' },
        { to: '/console/candidacy', label: 'Candidacy', Icon: Users, module: 'candidacy', count: counts.candidacy, countLabel: 'applications to screen', match: '/console/candidacy' },
        { to: '/console/registry', label: 'Voter Registry', Icon: UserCheck, module: 'registry', count: counts.registry, countLabel: perms.college_id ? 'waiting at your desk' : 'registrations need attention', urgent: true, match: '/console/registry' },
        { to: '/console/voting/readiness', label: 'Voting', Icon: SquareCheckBig, module: 'voting', match: '/console/voting' },
        { to: '/console/tally/turnout', label: 'Tally', Icon: ChartColumn, module: 'tally', match: '/console/tally' },
        { to: '/console/records/cases', label: 'Records', Icon: FileText, module: 'records', count: counts.records, countLabel: 'open cases', match: '/console/records' },
        { to: '/console/admin/users', label: 'Admin', Icon: Shield, module: 'admin', match: '/console/admin' },
      ] as NavItem[]).filter((i) => !i.module || hasPerm(perms, i.module, 'view'));

  const activeKey = items.filter((i) => (i.match === '/console' ? path === '/console' : path.startsWith(i.match))).sort((a, b) => b.match.length - a.match.length)[0]?.match;
  const election = elections.find((e) => e.id === election_id);
  const activeModule = items.find((i) => i.match === activeKey)?.module;
  const sectionDef = activeModule ? SECTIONS[activeModule] : undefined;
  const subPages = sectionDef ? sectionDef.pages.filter((p) => hasPerm(perms, activeModule!, p.level)) : [];
  const sub = currentSub(subPages, path);
  const unread = getUnreadNotificationCount();
  const SearchOverlay = getScreen(OVERLAYS.search);
  const HelpOverlay = getScreen(OVERLAYS.help);

  const sidebar = (inMenu: boolean) => (
    <div className="flex min-h-full flex-col gap-4">
      {!inMenu && <Logo to="/console" sub="Staff console" />}
      <button type="button" onClick={() => setSwitcher(true)} className={cn('press flex items-center gap-3 rounded-input px-3.5 py-3 text-left', inMenu ? 'bg-field' : 'bg-tile')} aria-haspopup="dialog">
        <CalendarDays className="size-5 shrink-0 text-green" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-bold text-ink">{election?.name.replace(' Student Council', '').replace('General ', '') ?? 'Election'}</span>
          <span className="block text-[12px] font-semibold text-green">{election ? phaseLabel(election.phase) : ''}</span>
        </span>
        <ChevronsUpDown className="size-4 text-ink-4" aria-hidden />
      </button>
      <nav aria-label="Console">
        <ul className="flex flex-col gap-1">
          {items.map((i) => {
            const active = activeKey === i.match;
            return (
              <li key={i.to}>
                <Link to={i.to} onClick={() => setMenu(false)} aria-current={active && subPages.length === 0 ? 'page' : undefined}
                  className={cn('press flex h-11 items-center gap-3 rounded-[14px] px-3 text-[15px] lg:h-[42px]', active ? cn('font-bold text-green-dark shadow-active', inMenu ? 'bg-green-light' : 'bg-tile') : cn('font-medium text-ink-2', inMenu ? 'hover:bg-field' : 'hover:bg-white/60'))}>
                  <i.Icon className="size-5 shrink-0 text-green" strokeWidth={active ? 2.2 : 1.9} aria-hidden />
                  <span className="flex-1">{i.label}</span>
                  {!!i.count && <span title={`${i.count} ${i.countLabel}`}><CountBadge tone={i.urgent ? 'urgent' : 'normal'}><span aria-hidden>{i.count > 999 ? '999+' : i.count}</span><span className="sr-only">, {i.count} {i.countLabel}</span></CountBadge></span>}
                </Link>
                {active && subPages.length > 1 && <div className="mt-1 mb-1 ml-5"><SubNav pages={subPages} current={sub} onPick={() => setMenu(false)} label={`${i.label} pages`} /></div>}
              </li>
            );
          })}
        </ul>
      </nav>
      <div className={cn('mt-auto flex items-center gap-3 rounded-[18px] p-3', inMenu ? 'bg-field' : 'bg-tile')}>
        <Avatar initials={user?.initials ?? '?'} size={40} />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[14px] font-bold text-ink">{user?.short_name}</p>
          <p className="line-clamp-2 text-[12px] text-ink-3">{user?.title}</p>
        </div>
        <button type="button" aria-label="Sign out" title="Sign out" className="press inline-flex size-11 items-center justify-center rounded-full text-green hover:bg-field"
          onClick={async () => { await signOut(); navigate('/console/signin'); }}><LogOut className="size-5" /></button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-canvas">
      <a href="#main" className="sr-only z-[80] rounded-xl bg-tile px-4 py-2 font-bold text-green focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      <DemoStrip />
      <div className="flex">
        <aside className="sticky top-0 hidden h-[calc(100dvh-18px)] w-[248px] shrink-0 overflow-y-auto p-4 pt-5 lg:block">{sidebar(false)}</aside>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3 px-4 pt-4 md:px-7 lg:justify-end lg:pt-5">
            <div className="lg:hidden"><Logo to="/console" /></div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setSearch(true)} className="press hidden h-11 w-[340px] items-center gap-3 rounded-full bg-tile px-4 text-left text-[15px] text-ink-3 md:flex">
                <Search className="size-[18px] shrink-0 text-green" aria-hidden /><span className="flex-1 truncate">Search students, candidates, cases</span>
                <kbd className="rounded-md bg-field px-1.5 py-0.5 text-[11px] font-semibold text-ink-2">Ctrl K</kbd>
              </button>
              <button type="button" onClick={() => setSearch(true)} aria-label="Search" className="press inline-flex size-11 items-center justify-center rounded-full bg-tile text-green md:hidden"><Search className="size-5" /></button>
              <Link to="/console/notifications" aria-label={unread ? `Notifications, ${unread} need you` : 'Notifications'} className="press relative inline-flex size-11 items-center justify-center rounded-full bg-tile text-green">
                <Bell className="size-5" aria-hidden />{unread > 0 && <span className="absolute top-2.5 right-3 size-2 rounded-full bg-danger" aria-hidden />}
              </Link>
              <button type="button" onClick={() => setHelp(true)} aria-label="Help" className="press hidden sm:inline-flex size-11 items-center justify-center rounded-full bg-tile text-green"><CircleHelp className="size-5" /></button>
              <button type="button" onClick={() => setMenu(true)} className="press inline-flex h-11 items-center gap-2 rounded-full bg-tile px-4 font-bold text-green lg:hidden"><Menu className="size-[18px]" aria-hidden />Menu</button>
            </div>
          </div>
          <main id="main" className="px-4 pt-2 pb-24 md:px-7 lg:pt-0">
            {subPages.length > 1 && path !== '/console/registry/desk' && (
              <button type="button" aria-haspopup="dialog" onClick={() => setSection(true)}
                className="press mt-1 mb-3 flex min-h-11 w-full items-center justify-between gap-3 rounded-input bg-tile px-4 text-left text-[14px] md:w-auto md:min-w-72 lg:hidden">
                <span className="min-w-0 truncate text-ink-3">{sectionDef!.label}: <span className="font-bold text-ink">{sub?.label ?? 'Choose a page'}</span></span>
                <span className="flex shrink-0 items-center gap-1 font-bold text-green">Pages<ChevronDown className="size-4" aria-hidden /></span>
              </button>
            )}
            {children}
          </main>
        </div>
      </div>

      <Dialog open={section} onClose={() => setSection(false)} title={sectionDef ? `${sectionDef.label} pages` : 'Pages'}>
        {section && <nav aria-label="Pages in this section"><SubNav pages={subPages} current={sub} onPick={() => setSection(false)} label="Pages" /></nav>}
      </Dialog>
      <Dialog open={menu} onClose={() => setMenu(false)} title="Console menu">
        {menu && sidebar(true)}
        <button type="button" onClick={() => { setMenu(false); setHelp(true); }} className="press mt-3 flex min-h-12 w-full items-center gap-3 rounded-[14px] bg-field px-3 font-semibold text-ink sm:hidden"><CircleHelp className="size-5 text-green" aria-hidden />Help</button>
      </Dialog>
      <Dialog open={switcher} onClose={() => setSwitcher(false)} title="Switch election">
        <ul className="flex flex-col gap-1">
          {elections.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => { setConsoleElection(e.id); setSwitcher(false); }}
                className={cn('press flex min-h-12 w-full items-center justify-between rounded-[14px] px-3 text-left', e.id === election_id ? 'bg-green-light text-green-dark' : 'hover:bg-field')}>
                <span className="font-semibold">{e.name}</span><span className="text-[13px] text-ink-3">{phaseLabel(e.phase)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Dialog>
      <Suspense fallback={null}>
        {SearchOverlay && search && <SearchOverlay open={search} onClose={() => setSearch(false)} />}
        {HelpOverlay && help && <HelpOverlay open={help} onClose={() => setHelp(false)} />}
      </Suspense>
      {!SearchOverlay && <Dialog open={search} onClose={() => setSearch(false)} title="Search">STF-03 is not built yet.</Dialog>}
      {!HelpOverlay && <Dialog open={help} onClose={() => setHelp(false)} title="Help">STF-05 is not built yet.</Dialog>}
    </div>
  );
}

function phaseLabel(p: string): string {
  return ({ setup: 'Setup', preparation: 'Preparation', screening: 'Screening', campaign: 'Campaign', voting: 'Voting open', counting: 'Counting', results: 'Results', archived: 'Archived' } as Record<string, string>)[p] ?? p;
}

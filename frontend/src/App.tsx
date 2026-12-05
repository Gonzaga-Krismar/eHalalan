// Router + layout selection + access guard only.
import { Suspense, useEffect, useMemo } from 'react';
import { ROUTES, type RouteDef, type Access } from '@/routes';
import { getScreen } from '@/screenRegistry';
import { useLocation, matchPath } from '@/lib/router';
import { useSession, type SessionInfo } from '@/mock/api';
import { hasPerm } from '@/mock/rules';
import { PublicLayout } from '@/layouts/PublicLayout';
import { StaffLayout } from '@/layouts/StaffLayout';
import { OfficerLayout } from '@/layouts/OfficerLayout';
import { KioskLayout } from '@/layouts/KioskLayout';
import { BareLayout } from '@/layouts/BareLayout';
import { NoAccess } from '@/components/patterns';
import { SkeletonTile } from '@/components/ui';
import { DemoBar } from '@/demo/DemoBar';
import { Placeholder } from '@/screens/Placeholder';

function findRoute(path: string): { route: RouteDef; params: Record<string, string> } {
  for (const r of ROUTES) { const params = matchPath(r.path, path); if (params) return { route: r, params }; }
  return { route: ROUTES[ROUTES.length - 1], params: {} };
}

/** null = allowed; otherwise the reason. */
function checkAccess(access: Access, s: SessionInfo): null | 'signed_out' | 'forbidden' {
  if (access === 'any') return null;
  if (!s.user) return 'signed_out';
  if (access === 'student') return s.is_student ? null : 'forbidden';
  if (access === 'party_rep') return s.user.capabilities?.includes('party_rep') ? null : 'forbidden';
  if (access === 'staff') return s.is_staff ? null : 'forbidden';
  if (access === 'officer') return s.perms.is_officer || (s.perms.college_id && hasPerm(s.perms, 'voting', 'view')) ? null : 'forbidden';
  if (access.adminOnly && !s.user.role_ids?.includes('role-system-admin')) return 'forbidden';
  if (access.headOnly && !s.user.role_ids?.includes('role-ssc-head')) return 'forbidden';
  if (access.orWatcher && s.perms.is_watcher) return null;
  return hasPerm(s.perms, access.module, access.level) ? null : 'forbidden';
}

export default function App() {
  const { path, query } = useLocation();
  const session = useSession();
  const { route, params } = useMemo(() => findRoute(path), [path]);
  const Screen = getScreen(route.id);
  const denied = checkAccess(route.access, session);

  // Scroll to top and move focus to the h1 after navigation (WCAG).
  useEffect(() => {
    window.scrollTo(0, 0);
    const t = setTimeout(() => { document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true }); }, 120);
    document.title = `${route.name} · eHalalan`;
    return () => clearTimeout(t);
  }, [path, route.name]);

  const signInFor = route.layout === 'staff' ? '/console/signin' : route.layout === 'officer' ? '/polling/signin' : '/signin';
  const homeFor = session.is_staff ? '/console' : session.perms.is_officer ? '/polling' : '/';
  const content = denied ? (
    <div data-screen={route.id} className="pt-6">
      {denied === 'signed_out'
        ? <NoAccess signedOut className="" homeTo={signInFor} />
        : <NoAccess homeTo={homeFor} message={route.layout === 'staff' ? 'Your role does not include this page. Ask your ELECOM head if you need it.' : undefined} />}
      {denied === 'signed_out' && signInFor !== '/signin' && <p className="mt-3 text-center text-[14px]"><a className="font-bold text-green" href={'#' + signInFor}>Go to staff sign-in</a></p>}
    </div>
  ) : (
    <Suspense fallback={<div className="grid gap-3"><SkeletonTile /><SkeletonTile lines={4} /></div>}>
      {Screen ? <Screen params={params} query={query} path={path} /> : <Placeholder route={route} />}
    </Suspense>
  );

  // Signed-out or wrong-role visitors on console/officer pages see the bare shell, not the staff chrome.
  const layout = denied && (route.layout === 'staff' || route.layout === 'officer') ? 'bare' : route.layout;
  let page;
  switch (layout) {
    case 'staff': page = <StaffLayout>{content}</StaffLayout>; break;
    case 'officer': page = <OfficerLayout>{content}</OfficerLayout>; break;
    case 'kiosk': page = <KioskLayout>{content}</KioskLayout>; break;
    case 'bare': page = <BareLayout>{content}</BareLayout>; break;
    default: page = <PublicLayout route={route}>{content}</PublicLayout>;
  }
  return (
    <>
      {page}
      <DemoBar hidden={route.layout === 'kiosk' || !!route.focus} />
    </>
  );
}

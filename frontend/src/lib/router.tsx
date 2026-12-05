// Tiny hash router: #/path?query. Deep links work; Back works.
import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';

function getHash(): string { return window.location.hash.replace(/^#/, '') || '/'; }
function subscribe(fn: () => void) { window.addEventListener('hashchange', fn); return () => window.removeEventListener('hashchange', fn); }

export interface Location { path: string; query: URLSearchParams; href: string }

export function parseLocation(href: string): Location {
  const [path, qs = ''] = href.split('?');
  return { path: path || '/', query: new URLSearchParams(qs), href };
}

export function useLocation(): Location {
  const href = useSyncExternalStore(subscribe, getHash, () => '/');
  return parseLocation(href);
}

export function navigate(to: string, opts: { replace?: boolean } = {}): void {
  const target = '#' + to;
  if (opts.replace) window.location.replace(target);
  else window.location.hash = to;
}

/** Update query params in place (filters, page) without adding history entries. */
export function setQuery(patch: Record<string, string | number | null | undefined>): void {
  const loc = parseLocation(getHash());
  for (const [k, v] of Object.entries(patch)) {
    if (v === null || v === undefined || v === '') loc.query.delete(k); else loc.query.set(k, String(v));
  }
  const qs = loc.query.toString();
  navigate(loc.path + (qs ? `?${qs}` : ''), { replace: true });
}

/** Match "/news/:slug" against "/news/hello" → { slug: 'hello' } or null. */
export function matchPath(pattern: string, path: string): Record<string, string> | null {
  if (pattern === '*') return {};
  const p = pattern.split('/').filter(Boolean);
  const a = path.split('/').filter(Boolean);
  if (p.length !== a.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(a[i]);
    else if (p[i] !== a[i]) return null;
  }
  return params;
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { to: string };
/** <Link to="/news">News</Link> renders a real <a href="#/news">. */
export function Link({ to, onClick, ...rest }: LinkProps) {
  return (
    <a
      href={'#' + to}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => { onClick?.(e); }}
      {...rest}
    />
  );
}

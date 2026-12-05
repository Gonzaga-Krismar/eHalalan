// Finds screen components by ID from file names: src/screens/<area>/<ID>-<Name>.tsx (default export).
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

export interface ScreenProps {
  params: Record<string, string>;
  query: URLSearchParams;
  path: string;
}

const modules = import.meta.glob<{ default: ComponentType<any> }>('./screens/*/*.tsx');
const loaders = new Map<string, () => Promise<{ default: ComponentType<any> }>>();
for (const [file, loader] of Object.entries(modules)) {
  const m = file.match(/\/([A-Z]+-\d{2})-[^/]+\.tsx$/);
  if (m) loaders.set(m[1], loader);
}
const cache = new Map<string, LazyExoticComponent<ComponentType<any>>>();

export function hasScreen(id: string): boolean { return loaders.has(id); }

export function getScreen(id: string): LazyExoticComponent<ComponentType<any>> | null {
  const l = loaders.get(id);
  if (!l) return null;
  if (!cache.has(id)) cache.set(id, lazy(l));
  return cache.get(id)!;
}

export function builtScreenIds(): string[] { return [...loaders.keys()].sort(); }

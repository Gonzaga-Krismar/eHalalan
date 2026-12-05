// Load data from mock/api with loading / error / forbidden states and a reload.
// Usage: const q = useApi(() => api.getMyStatus(), []);  then <ScreenState q={q}>{(data) => …}</ScreenState>
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Result, ApiErrorBody } from '@/mock/core';
import { useStoreVersion } from '@/mock/store';

export type ApiState<T> =
  | { status: 'loading'; data?: T; error?: undefined; reload: () => void }
  | { status: 'ready'; data: T; error?: undefined; reload: () => void }
  | { status: 'error'; data?: T; error: ApiErrorBody; reload: () => void };

/**
 * @param fn     the api call
 * @param deps   re-run when these change
 * @param opts.live  also re-run (quietly, keeping old data) when the store changes, e.g. after another screen or the Demo bar writes
 */
export function useApi<T>(fn: () => Promise<Result<T>>, deps: unknown[], opts: { live?: boolean } = { live: true }): ApiState<T> {
  const version = useStoreVersion();
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'error'; data?: T; error?: ApiErrorBody }>({ status: 'loading' });
  const [tick, setTick] = useState(0);
  const reqId = useRef(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const liveDep = opts.live === false ? 0 : version;
  const prevKey = useRef<string | null>(null);

  useEffect(() => {
    const id = ++reqId.current;
    // Quiet refresh on store changes keeps current data; explicit deps changes show loading.
    let key = '';
    try { key = JSON.stringify(deps); } catch { key = String(Math.random()); }
    const depsChanged = key !== prevKey.current;
    prevKey.current = key;
    setState((s) => (depsChanged || s.status === 'error' ? { status: 'loading', data: depsChanged ? undefined : s.data } : s));
    fn().then((res) => {
      if (id !== reqId.current) return;
      if (res.ok) setState({ status: 'ready', data: res.data });
      else setState((s) => ({ status: 'error', error: res.error, data: s.data }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick, liveDep]);

  return { ...state, reload } as ApiState<T>;
}

/** Run a write and track its pending state: const [run, pending] = useAction(api.approveActivation) */
export function useAction<A extends unknown[], T>(fn: (...args: A) => Promise<Result<T>>): [(...args: A) => Promise<Result<T>>, boolean] {
  const [pending, setPending] = useState(false);
  const run = useCallback(async (...args: A) => {
    setPending(true);
    try { return await fn(...args); } finally { setPending(false); }
  }, [fn]);
  return [run, pending];
}

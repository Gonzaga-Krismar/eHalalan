// Officer screens: a locked tablet always goes back to the PIN screen (POL-01), even via Back.
import { useEffect } from 'react';
import { navigate } from '@/lib/router';
import type { ApiState } from '@/lib/useApi';

/** True when the tablet is locked. Navigates to the PIN screen. */
export function useLockRedirect(q: ApiState<unknown>): boolean {
  const locked = q.status === 'error' && q.error.code === 'screen_locked';
  useEffect(() => { if (locked) navigate('/polling/signin', { replace: true }); }, [locked]);
  return locked;
}

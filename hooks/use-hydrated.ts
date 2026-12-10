'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * `false` during server rendering and the hydration pass, `true` after.
 *
 * Replaces the `const [mounted, setMounted] = useState(false); useEffect(() =>
 * setMounted(true), [])` pattern, which schedules a render just to learn that
 * the browser is now running.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}

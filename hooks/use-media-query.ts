'use client';

import { useSyncExternalStore } from 'react';

/**
 * Tracks a CSS media query in React without a mount effect, so layouts can pick
 * a sensible default for the current viewport during hydration.
 *
 * The server snapshot is `false`; the client swaps in the real match after
 * hydration, which useSyncExternalStore handles without a mismatch warning.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false
  );
}

'use client';

import { MotionConfig } from 'framer-motion';
import { ReactNode } from 'react';

/**
 * Applies the operating system's "reduce motion" preference to every
 * framer-motion animation in the app. With `reducedMotion="user"`, transforms
 * and layout animations collapse to their final state while opacity fades
 * still run, so the interface keeps its meaning without the movement.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

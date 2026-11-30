'use client';

import { motion } from 'framer-motion';
import { marqueeStack } from '@/lib/portfolio/data';

/**
 * Infinite tech marquee. The list is rendered twice inside the track and the
 * track shifts by exactly -50%, so the loop seam is mathematically invisible.
 * Pauses on hover via the `hover:[animation-play-state:paused]` CSS hook.
 */
export function StackMarquee() {
  return (
    <div className="group relative overflow-hidden border-y border-border/60 bg-muted/20 py-4">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-background to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-background to-transparent" />
      <motion.div
        className="flex w-max"
        animate={{ x: ['0%', '-50%'] }}
        transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
      >
        {[0, 1].map((copy) => (
          <div
            key={copy}
            aria-hidden={copy === 1}
            className="flex shrink-0 items-center"
          >
            {marqueeStack.map((item) => (
              <span
                key={`${copy}-${item}`}
                className="flex shrink-0 items-center gap-8 pr-8 font-mono text-[11px] uppercase tracking-[0.28em] text-muted-foreground"
              >
                {item}
                <span className="size-1 rounded-full bg-primary/60" aria-hidden />
              </span>
            ))}
          </div>
        ))}
      </motion.div>
    </div>
  );
}

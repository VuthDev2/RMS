'use client';

import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Fade + rise on scroll, once. Respects reduced-motion via framer's defaults. */
export function Reveal({
  children,
  delay = 0,
  y = 24,
  className,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.7, delay, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Small mono label: — SECTION NAME */
export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.35em] text-muted-foreground">
      <span className="h-px w-8 bg-primary" aria-hidden />
      {children}
    </div>
  );
}

export function SectionHeading({
  label,
  title,
  description,
  className,
}: {
  label: string;
  title: ReactNode;
  description?: string;
  className?: string;
}) {
  return (
    <div className={cn('max-w-2xl space-y-6', className)}>
      <Reveal>
        <SectionLabel>{label}</SectionLabel>
      </Reveal>
      <Reveal delay={0.05}>
        <h2 className="text-4xl font-semibold leading-[1.05] tracking-tight text-balance md:text-5xl">
          {title}
        </h2>
      </Reveal>
      {description ? (
        <Reveal delay={0.1}>
          <p className="text-base leading-relaxed text-muted-foreground md:text-lg">{description}</p>
        </Reveal>
      ) : null}
    </div>
  );
}

/** Section shell: consistent vertical rhythm + max width. */
export function Section({
  id,
  children,
  className,
}: {
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cn('border-t border-border/60 scroll-mt-24', className)}>
      <div className="mx-auto w-full max-w-6xl px-6 py-24 md:py-32">{children}</div>
    </section>
  );
}

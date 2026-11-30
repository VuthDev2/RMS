'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUpRight, Circle } from 'lucide-react';
import { profile, stats } from '@/lib/portfolio/data';

export function Hero() {
  return (
    <section id="top" className="relative isolate overflow-hidden pt-32 pb-16 md:pt-40">
      {/* Hairline grid */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.5]"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)',
          backgroundSize: '76px 76px',
          maskImage: 'radial-gradient(ellipse 75% 60% at 50% 30%, black 20%, transparent 85%)',
          WebkitMaskImage: 'radial-gradient(ellipse 75% 60% at 50% 30%, black 20%, transparent 85%)',
        }}
      />
      {/* Accent wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[520px] w-[820px] -translate-x-1/2 rounded-full opacity-[0.16] blur-[120px]"
        style={{ background: 'var(--primary)' }}
      />

      <div className="mx-auto w-full max-w-6xl px-6">
        <div className="grid gap-16 lg:grid-cols-12 lg:gap-12">
          {/* ── Left: statement ─────────────────────────────────────────── */}
          <div className="lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[10px] uppercase tracking-[0.28em] text-muted-foreground"
            >
              <span className="inline-flex items-center gap-2">
                <span className="relative flex size-2 items-center justify-center">
                  {profile.available && (
                    <span className="absolute inline-flex size-2 animate-ping rounded-full bg-emerald-500 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex size-2 rounded-full ${
                      profile.available ? 'bg-emerald-500' : 'bg-muted-foreground'
                    }`}
                  />
                </span>
                {profile.availabilityLabel}
              </span>
              <span className="text-border">/</span>
              <span>{profile.role}</span>
              <span className="text-border">/</span>
              <span>{profile.location}</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.08, ease: 'easeOut' }}
              className="mt-8 text-[clamp(2.4rem,6vw,4.6rem)] font-semibold leading-[0.98] tracking-[-0.035em] text-balance"
            >
              {profile.headline}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.16, ease: 'easeOut' }}
              className="mt-7 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg"
            >
              {profile.subhead}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.24, ease: 'easeOut' }}
              className="mt-10 flex flex-wrap items-center gap-3"
            >
              <Link
                href="#work"
                className="group inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3.5 text-sm font-semibold text-background transition-all hover:gap-3"
              >
                View selected work
                <ArrowDown className="size-4 transition-transform group-hover:translate-y-0.5" />
              </Link>
              <Link
                href="#contact"
                className="inline-flex items-center gap-2 rounded-full border border-border px-6 py-3.5 text-sm font-semibold transition-colors hover:bg-muted"
              >
                Start a conversation
                <ArrowUpRight className="size-4" />
              </Link>
              <a
                href={profile.resumeUrl}
                className="px-2 py-3.5 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-primary"
              >
                Résumé
              </a>
            </motion.div>
          </div>

          {/* ── Right: currently panel ──────────────────────────────────── */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.3, ease: 'easeOut' }}
            className="lg:col-span-5 lg:pt-2"
          >
            <div className="overflow-hidden rounded-xl border border-border bg-card/60 backdrop-blur-sm">
              <div className="flex items-center justify-between border-b border-border/80 px-5 py-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
                  Currently
                </span>
                <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  <Circle className="size-2 fill-emerald-500 text-emerald-500" />
                  live
                </span>
              </div>
              <dl className="divide-y divide-border/60">
                {profile.currently.map((item) => (
                  <div key={item.label} className="px-5 py-4">
                    <dt className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                      {item.label}
                    </dt>
                    <dd className="mt-1.5 text-sm leading-snug text-foreground/90">{item.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex items-center justify-between border-t border-border/80 bg-muted/30 px-5 py-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  01 featured case study
                </span>
                <Link
                  href="#work"
                  className="group inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.2em] text-foreground"
                >
                  Read
                  <ArrowUpRight className="size-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          </motion.div>
        </div>

        {/* ── Stats strip ─────────────────────────────────────────────── */}
        <motion.dl
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 0.5 }}
          className="mt-20 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border/70 md:mt-24 md:grid-cols-4"
        >
          {stats.map((stat) => (
            <div key={stat.label} className="bg-background px-5 py-6">
              <dt className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                {stat.label}
              </dt>
              <dd className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl">{stat.value}</dd>
            </div>
          ))}
        </motion.dl>
      </div>
    </section>
  );
}

'use client';

import Image from 'next/image';
import heroImage from '@/public/hero-bg.jpg';
import { cn } from '@/lib/utils';

export interface HeroPanelProps {
  headline?: string;
  description?: string;
  badge?: string;
  quote?: {
    author: string;
    role: string;
  };
  priority?: boolean;
  className?: string;
}

export const DEFAULT_HERO_VISUAL: Required<Omit<HeroPanelProps, 'className'>> = {
  priority: true,
  badge: '🇰🇭 Rental Room & House Management',
  headline: 'All your rooms, tenants, and bills in one place.',
  description:
    'Built for landlords in Cambodia: track electricity and water meters, collect rent with ABA KHQR, and send receipts via Telegram without paper notebooks.',
  quote: {
    author: 'Sokha Chen',
    role: 'Property Owner, Phnom Penh',
  },
};

/**
 * Production-ready, minimalist visual panel for authentication screens.
 * Aligned with the exact height and top baseline of the left form panel.
 */
export function HeroPanel({
  headline = DEFAULT_HERO_VISUAL.headline,
  description = DEFAULT_HERO_VISUAL.description,
  badge = DEFAULT_HERO_VISUAL.badge,
  quote = DEFAULT_HERO_VISUAL.quote,
  priority = true,
  className,
}: HeroPanelProps = {}) {
  return (
    <div
      className={cn(
        'relative hidden lg:flex flex-col justify-between overflow-hidden bg-zinc-950 p-8 sm:p-10 lg:p-12 xl:p-14 text-white',
        className,
      )}
      aria-label="About Dormify"
    >
      {/* High-Resolution Architectural Photography */}
      <Image
        src={heroImage}
        alt="Modern Rental Property"
        aria-hidden
        fill
        sizes="(min-width: 1024px) 50vw, 100vw"
        priority={priority}
        placeholder="blur"
        className="object-cover object-center"
      />

      {/* Cinematic Clean Dark Wash */}
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-t from-zinc-950/95 via-zinc-950/50 to-zinc-950/30"
      />
      <div aria-hidden className="absolute inset-0 bg-zinc-950/20" />

      {/* Minimalist Top Indicator - Aligned with the left panel's h-10 logo bar */}
      <div className="relative z-10 flex items-center h-9 sm:h-10">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs sm:text-sm font-medium text-white/90 backdrop-blur-md">
          <span className="size-2 rounded-full bg-emerald-400" />
          {badge}
        </span>
      </div>

      {/* Refined Bottom Narrative */}
      <div className="relative z-10 max-w-lg space-y-4">
        <h2 className="text-2xl sm:text-3xl lg:text-[32px] font-semibold tracking-tight text-white leading-[1.2]">
          {headline}
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-zinc-300">
          {description}
        </p>

        {quote ? (
          <div className="pt-4 border-t border-white/10 flex items-center gap-3.5">
            <div className="flex size-9 items-center justify-center rounded-full bg-white/10 border border-white/20 text-sm font-semibold text-white">
              {quote.author.split(' ').map((n) => n[0]).join('')}
            </div>
            <div>
              <div className="text-sm font-semibold text-white">{quote.author}</div>
              <div className="text-xs text-zinc-400">{quote.role}</div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

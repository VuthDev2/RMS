'use client';

import Image from 'next/image';
import heroImage from '@/public/hero-bg.jpg';
import { useLanguage } from '@/contexts/language-context';
import { authCopy } from '@/lib/i18n/auth';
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

/**
 * Production-ready, minimalist visual panel for authentication screens.
 * Aligned with the exact height and top baseline of the left form panel.
 */
export function HeroPanel({
  headline,
  description,
  badge,
  quote,
  priority = true,
  className,
}: HeroPanelProps = {}) {
  const { language } = useLanguage();
  const copy = authCopy[language].hero;

  const resolvedBadge = badge ?? copy.badge;
  const resolvedHeadline = headline ?? copy.headline;
  const resolvedDescription = description ?? copy.description;
  const resolvedQuote = quote ?? { author: 'Sokha Chen', role: copy.role };

  return (
    <div
      className={cn(
        'relative hidden lg:flex flex-col justify-between overflow-hidden bg-zinc-950 p-8 sm:p-10 lg:p-12 xl:p-14 text-white',
        className,
      )}
      aria-label={copy.aria}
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
          {resolvedBadge}
        </span>
      </div>

      {/* Refined Bottom Narrative */}
      <div className="relative z-10 max-w-lg space-y-4">
        <h2 className="text-2xl sm:text-3xl lg:text-[32px] font-semibold tracking-tight text-white leading-[1.2]">
          {resolvedHeadline}
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-zinc-300">
          {resolvedDescription}
        </p>

        {resolvedQuote ? (
          <div className="pt-4 border-t border-white/10 flex items-center gap-3.5">
            <div className="flex size-9 items-center justify-center rounded-full bg-white/10 border border-white/20 text-sm font-semibold text-white">
              {resolvedQuote.author.split(' ').map((n) => n[0]).join('')}
            </div>
            <div>
              <div className="text-sm font-semibold text-white">{resolvedQuote.author}</div>
              <div className="text-xs text-zinc-400">{resolvedQuote.role}</div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

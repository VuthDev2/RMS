'use client';

import { Check } from 'lucide-react';
import { useLanguage } from '@/contexts/language-context';
import { authCopy } from '@/lib/i18n/auth';
import { cn } from '@/lib/utils';

export interface HeroPanelProps {
  headline?: string;
  description?: string;
  badge?: string;
  className?: string;
}

/**
 * Static, product-focused panel beside the authentication form.
 * Deliberately carries no stock photography and no unverifiable testimonial:
 * only the value proposition and capabilities the product actually has.
 */
export function HeroPanel({ headline, description, badge, className }: HeroPanelProps = {}) {
  const { language } = useLanguage();
  const copy = authCopy[language].hero;

  const resolvedBadge = badge ?? copy.badge;
  const resolvedHeadline = headline ?? copy.headline;
  const resolvedDescription = description ?? copy.description;

  return (
    <div
      className={cn(
        'relative hidden overflow-hidden bg-primary p-8 text-primary-foreground sm:p-10 lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-14',
        className,
      )}
      aria-label={copy.aria}
    >
      <div className="flex h-9 items-center sm:h-10">
        <span className="inline-flex items-center gap-2 rounded-md border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90">
          <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden />
          {resolvedBadge}
        </span>
      </div>

      <div className="flex max-w-lg flex-1 flex-col justify-center space-y-5 py-10">
        <h2 className="text-2xl font-semibold leading-snug tracking-tight text-white sm:text-3xl">
          {resolvedHeadline}
        </h2>
        <p className="text-sm leading-relaxed text-white/75 sm:text-base">
          {resolvedDescription}
        </p>

        <ul className="space-y-2.5 border-t border-white/15 pt-5">
          {copy.points.map((point) => (
            <li key={point} className="flex items-start gap-2.5 text-sm text-white/85">
              <Check className="mt-0.5 size-4 shrink-0 text-white" aria-hidden />
              {point}
            </li>
          ))}
        </ul>
      </div>

      <p className="text-xs text-white/50">BONTOB · Rental management for Cambodia</p>
    </div>
  );
}

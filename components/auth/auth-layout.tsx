'use client';

import Link from 'next/link';
import { ArrowUpRight, Building2 } from 'lucide-react';
import { HeroPanel, type HeroPanelProps } from '@/components/auth/hero-panel';
import { LanguageToggle } from '@/components/layout/language-toggle';
import { useLanguage } from '@/contexts/language-context';
import { authCopy } from '@/lib/i18n/auth';
import { cn } from '@/lib/utils';

interface AuthLayoutProps {
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  /** Secondary route change, e.g. "Already have an account? Sign in". */
  footer?: React.ReactNode;
  visual?: HeroPanelProps;
  className?: string;
  formClassName?: string;
  containerClassName?: string;
}

/**
 * Production-ready, minimalist centered split-card authentication layout.
 * Unified max-w-[1240px] width across all auth pages.
 * The BONTOB logo and "Back to site" are paired in the top row of the left panel,
 * perfectly aligning horizontally with the status badge on the right panel.
 */
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
  visual,
  className,
  formClassName,
  containerClassName,
}: AuthLayoutProps) {
  const { language } = useLanguage();
  const copy = authCopy[language];
  const containerWidth = containerClassName || 'max-w-[1240px]';

  return (
    <div
      className={cn(
        'min-h-svh bg-canvas text-foreground flex items-center justify-center p-4 sm:p-6 lg:p-8',
        className,
      )}
    >
      {/* Main Unified Split Card - Beautifully centered in viewport */}
      <main className="flex w-full items-center justify-center">
        <div
          className={cn(
            'w-full overflow-hidden rounded-2xl lg:rounded-3xl border border-border/80 bg-card shadow-2xl shadow-zinc-950/[0.08] dark:shadow-black/50 lg:grid lg:grid-cols-2 min-h-[580px] lg:h-[750px]',
            containerWidth,
          )}
        >
          {/* Left: Tidy, Generous Form Panel */}
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:p-10 xl:p-11">
            {/* Top Bar inside Card: Logo on left + Back to site on right */}
            <div className="flex items-center justify-between gap-4">
              <Link
                href="/"
                className="group inline-flex items-center gap-2.5 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs transition-transform duration-200 group-hover:scale-105">
                  <Building2 aria-hidden className="size-4.5" />
                </span>
                <span className="text-base font-bold tracking-tight text-foreground">
                  BONTOB
                </span>
              </Link>

              <div className="flex shrink-0 items-center gap-2">
                <LanguageToggle variant="compact" />
                {/* The logo already links home; on phones this pill only crowds the row. */}
                <Link
                  href="/"
                  className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-border/80 bg-background/90 px-3.5 py-1.5 text-xs font-medium text-muted-foreground shadow-2xs backdrop-blur-xs transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
                >
                  <span>{copy.common.back_to_site}</span>
                  <ArrowUpRight aria-hidden className="size-3" />
                </Link>
              </div>
            </div>

            {/* Form Container (Vertically centered between top bar and bottom) */}
            <div className={cn('auth-form-in w-full max-w-[430px] mx-auto my-auto py-3 sm:py-4', formClassName)}>
              <div className="space-y-1.5">
                <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-foreground leading-tight">
                  {title}
                </h1>
                {subtitle ? (
                  <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
                    {subtitle}
                  </p>
                ) : null}
              </div>

              <div className="mt-5 sm:mt-6">{children}</div>

              {footer ? (
                <div className="mt-4 sm:mt-5 text-center text-xs text-muted-foreground leading-relaxed">
                  {footer}
                </div>
              ) : null}
            </div>

            {/* Subtle bottom spacer matching top bar height for vertical centering balance */}
            <div className="hidden sm:block sm:h-5" aria-hidden />
          </div>

          {/* Right: Bounded Hero Visual Panel */}
          <HeroPanel {...visual} />
        </div>
      </main>
    </div>
  );
}

/** The accent link style used for secondary routes on auth screens. */
export function AuthLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'font-medium text-primary underline-offset-4 outline-none transition-colors hover:underline focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      {children}
    </Link>
  );
}

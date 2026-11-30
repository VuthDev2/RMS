'use client';

import { useLanguage } from '@/contexts/language-context';

type PageSkeletonProps = {
  /** KPI cards + chart for overview screens, rows for list/table screens. */
  variant?: 'dashboard' | 'table' | 'form';
};

/**
 * Shared route-loading placeholder. Rendered by the `loading.tsx` files so a
 * navigation never leaves the previous screen frozen with no feedback.
 */
export function PageSkeleton({ variant = 'dashboard' }: PageSkeletonProps) {
  const { t } = useLanguage();
  const delay = (index: number) => ({ animationDelay: `${index * 80}ms` });

  return (
    <div className="space-y-6" role="status" aria-busy="true">
      <div className="border-b border-border/40 pb-5">
        <div className="h-6 w-56 animate-pulse rounded-md bg-muted" />
        <div className="mt-2 h-4 w-80 animate-pulse rounded bg-muted/60" />
      </div>

      {variant === 'dashboard' && (
        <>
          <div className="grid gap-3.5 grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-24 animate-pulse rounded-xl border border-border/60 bg-muted/40"
                style={delay(index)}
              />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <div className="h-72 animate-pulse rounded-xl border border-border/50 bg-muted/40" />
            <div className="h-72 animate-pulse rounded-xl border border-border/50 bg-muted/30" />
          </div>
        </>
      )}

      {variant === 'table' && (
        <div className="rounded-xl border border-border/60 bg-card/60">
          <div className="flex items-center justify-between gap-4 border-b border-border/60 p-4">
            <div className="h-8 w-48 animate-pulse rounded-lg bg-muted" />
            <div className="h-8 w-24 animate-pulse rounded-lg bg-muted/60" />
          </div>
          <div className="divide-y divide-border/50">
            {Array.from({ length: 7 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4 p-4" style={delay(index)}>
                <div className="size-9 shrink-0 animate-pulse rounded-lg bg-muted/70" />
                <div className="h-3.5 w-1/4 animate-pulse rounded bg-muted" />
                <div className="h-3.5 w-1/5 animate-pulse rounded bg-muted/60" />
                <div className="ml-auto h-6 w-16 animate-pulse rounded-full bg-muted/50" />
              </div>
            ))}
          </div>
        </div>
      )}

      {variant === 'form' && (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="space-y-2" style={delay(index)}>
              <div className="h-3 w-28 animate-pulse rounded bg-muted/70" />
              <div className="h-10 animate-pulse rounded-xl border border-border/60 bg-muted/40" />
            </div>
          ))}
        </div>
      )}

      <span className="sr-only">{t.loading}</span>
    </div>
  );
}

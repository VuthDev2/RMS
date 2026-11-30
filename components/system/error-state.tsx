'use client';

import Link from 'next/link';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Shared presentation for route-level error boundaries.
 * Kept separate so every `error.tsx` shows the same recovery affordances.
 */
export function ErrorState({
  error,
  reset,
  scope = 'page',
}: {
  error: Error & { digest?: string };
  reset: () => void;
  scope?: 'page' | 'dashboard';
}) {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-6 py-24">
      <div className="w-full max-w-md space-y-8 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-border bg-muted/40 text-muted-foreground">
          <AlertTriangle className="size-6" />
        </div>

        <div className="space-y-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            {scope === 'dashboard' ? 'Dashboard unavailable' : 'Something broke'}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-balance">
            This part of the app failed to load.
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            The error has been logged. You can retry the request, and if it keeps happening the
            underlying service may be temporarily unavailable.
          </p>
        </div>

        {error.digest ? (
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground/70">
            Reference: {error.digest}
          </p>
        ) : null}

        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button onClick={reset} className="gap-2 rounded-full px-5">
            <RotateCcw className="size-4" />
            Try again
          </Button>
          <Button asChild variant="outline" className="gap-2 rounded-full px-5">
            <Link href={scope === 'dashboard' ? '/dashboard/normal' : '/'}>
              <Home className="size-4" />
              {scope === 'dashboard' ? 'Back to dashboard' : 'Back home'}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

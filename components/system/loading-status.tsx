'use client';

import { Loader2 } from 'lucide-react';
import { useLanguage } from '@/contexts/language-context';
import { cn } from '@/lib/utils';

/**
 * Inline, localized "data is loading" indicator. Sits at the top of a module so
 * a slow request never looks like an empty screen.
 */
export function LoadingStatus({
  active,
  label,
  className,
}: {
  active: boolean;
  label?: string;
  className?: string;
}) {
  const { t } = useLanguage();

  if (!active) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-center gap-2 rounded-xl border border-border/70 bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground',
        className,
      )}
    >
      <Loader2 aria-hidden className="size-3.5 animate-spin text-primary" />
      <span>{label ?? t.loading}</span>
    </div>
  );
}

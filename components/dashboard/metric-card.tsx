'use client';

import type { ComponentType, ReactNode } from 'react';

import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface MetricCardProps {
  label: string;
  value: string;
  unit?: string;
  sub: string;
  icon: ComponentType<{ className?: string }>;
  iconClassName: string;
  valueClassName?: string;
  progress?: number;
  progressClassName?: string;
  /** Optional action line rendered under the helper text. */
  footer?: ReactNode;
}

function clampPercent(value: number) {
  return Math.min(100, Math.max(0, value));
}

/**
 * Compact KPI tile used across the dashboard list pages.
 *
 * `Card` ships with a `gap-6` default, so the tile opts out with `gap-0` and
 * spaces its rows explicitly; otherwise short KPI cards end up padded out
 * like full sections.
 */
export function MetricCard({
  label,
  value,
  unit,
  sub,
  icon: Icon,
  iconClassName,
  valueClassName,
  progress,
  progressClassName,
  footer,
}: MetricCardProps) {
  return (
    <Card className="gap-0 rounded-xl border border-border bg-card p-4 shadow-2xs">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-lg', iconClassName)}>
          <Icon className="size-3.5" aria-hidden />
        </span>
      </div>
      <p className="mt-2 flex items-baseline gap-1">
        <span
          className={cn(
            'font-mono text-xl font-semibold tracking-tight tabular-nums text-foreground',
            valueClassName
          )}
        >
          {value}
        </span>
        {unit && <span className="text-xs font-medium text-muted-foreground">{unit}</span>}
      </p>
      <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted-foreground">{sub}</p>
      {footer && <div className="mt-2">{footer}</div>}
      {progress !== undefined && (
        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn('h-full rounded-full bg-primary', progressClassName)}
            style={{ width: `${clampPercent(progress)}%` }}
          />
        </div>
      )}
    </Card>
  );
}

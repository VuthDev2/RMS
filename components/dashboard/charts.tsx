'use client';

import { ResponsiveContainer, XAxis, YAxis, Tooltip, BarChart, Bar, CartesianGrid } from 'recharts';
import { useReducedMotion } from 'framer-motion';
import { useTheme } from 'next-themes';

// Recharts writes these into SVG `fill`/`stroke` attributes, where `var(--x)`
// does not resolve. Resolve the token values to hex instead, per theme, so the
// series match the design tokens in both light and dark mode.
const CHART_COLORS = {
  light: {
    primary: '#2852A5',
    muted: '#667085',
    border: '#E5E9F0',
  },
  dark: {
    primary: '#3B72D9',
    muted: '#94A3B8',
    border: '#233045',
  },
} as const;

function useChartColors() {
  const { resolvedTheme } = useTheme();
  return CHART_COLORS[resolvedTheme === 'dark' ? 'dark' : 'light'];
}

function ChartFrame({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div role="img" aria-label={label} className={className}>
      {children}
    </div>
  );
}

// --- Six-month collected vs invoiced trend ---
export function CollectionTrendChart({
  data,
}: {
  data: { name: string; billed: number; collected: number }[];
}) {
  const reduceMotion = useReducedMotion();
  const { primary, muted, border } = useChartColors();

  return (
    <ChartFrame label="Invoiced amount against collected rent for the last six months" className="h-full w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barGap={3}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={border} opacity={0.5} />
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ fill: muted, fontSize: 10, fontWeight: 600 }}
            dy={8}
          />
          <YAxis hide domain={[0, 'dataMax']} />
          <Tooltip
            cursor={{ fill: muted, opacity: 0.06 }}
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const row = payload[0].payload as { name: string; billed: number; collected: number };
              return (
                <div className="rounded-xl border border-border bg-card p-3 shadow-xl">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {row.name}
                  </p>
                  <div className="mt-1.5 space-y-1">
                    <div className="flex items-center justify-between gap-6">
                      <span className="text-xs text-muted-foreground">Invoiced</span>
                      <span className="font-mono text-xs font-semibold text-foreground">
                        ${row.billed.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-6">
                      <span className="text-xs text-primary">Collected</span>
                      <span className="font-mono text-xs font-semibold text-foreground">
                        ${row.collected.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              );
            }}
          />
          <Bar
            dataKey="billed"
            fill={muted}
            fillOpacity={0.22}
            radius={[3, 3, 0, 0]}
            maxBarSize={18}
            isAnimationActive={!reduceMotion}
          />
          <Bar
            dataKey="collected"
            fill={primary}
            radius={[3, 3, 0, 0]}
            maxBarSize={18}
            animationDuration={900}
            isAnimationActive={!reduceMotion}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

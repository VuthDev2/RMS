'use client';

import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis, Tooltip, BarChart, Bar, Cell, PieChart, Pie, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, RadarChart, CartesianGrid } from 'recharts';
import { useReducedMotion } from 'framer-motion';
import { useTheme } from 'next-themes';

// --- Shared Colors ---
// Recharts writes these into SVG `fill`/`stroke` attributes, where `var(--x)`
// does not resolve. Resolve the token values to hex instead, per theme, so the
// series match the design tokens in both light and dark mode.
const CHART_COLORS = {
  light: {
    primary: '#2852A5',
    muted: '#667085',
    border: '#E5E9F0',
    surface: '#FFFFFF',
  },
  dark: {
    primary: '#3B72D9',
    muted: '#94A3B8',
    border: '#233045',
    surface: '#131C2E',
  },
} as const;

function useChartColors() {
  const { resolvedTheme } = useTheme();
  return CHART_COLORS[resolvedTheme === 'dark' ? 'dark' : 'light'];
}

/**
 * Charts are decorative summaries of numbers that are also available in the
 * surrounding cards and tables, so each one is exposed as a single labelled
 * image instead of a canvas screen readers cannot read.
 */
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

// --- Sparkline (Mini Chart for Stat Cards) ---
export function Sparkline({ data, color, label = 'Trend' }: { data: number[], color?: string, label?: string }) {
  const { primary } = useChartColors();
  const stroke = color ?? primary;
  const chartData = data.map((v, i) => ({ val: v, id: i }));

  return (
    <ChartFrame label={`${label} sparkline`} className="h-full w-full opacity-30">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData}>
          <Area
            type="monotone"
            dataKey="val"
            stroke={stroke}
            strokeWidth={1.5}
            fill={stroke}
            fillOpacity={0.15}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

// --- High-End Area Chart for Premium Performance ---
/**
 * A chart series row. Recharts reads named numeric fields through `dataKey`,
 * so the row is a string-keyed record rather than a bespoke type per chart.
 */
export type ChartDatum = Record<string, string | number | null | undefined>;

export function PerformanceChart({ data }: { data: ChartDatum[] }) {
  const reduceMotion = useReducedMotion();
  const { primary, muted, border, surface } = useChartColors();

  return (
    <ChartFrame label="Performance over time, current value against target" className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ fill: muted, fontSize: 10, fontWeight: 600 }}
            dy={10}
          />
          <YAxis
            hide
            domain={['dataMin - 10', 'dataMax + 10']}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: surface,
              borderColor: border,
              borderRadius: '1rem',
              fontSize: '11px',
              fontWeight: 700,
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)',
              textTransform: 'uppercase',
              letterSpacing: '0.08em'
            }}
            itemStyle={{ color: primary }}
          />
          <Area
            type="monotone"
            dataKey="target"
            stroke={muted}
            strokeWidth={1}
            strokeDasharray="4 4"
            fill={muted}
            fillOpacity={0.04}
            isAnimationActive={!reduceMotion}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={primary}
            strokeWidth={2}
            fill={primary}
            fillOpacity={0.06}
            animationDuration={2000}
            isAnimationActive={!reduceMotion}
            activeDot={{ r: 6, strokeWidth: 0, fill: primary }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

// --- Pro Occupancy Bar Chart ---
export function EfficiencyRadarChart({ data }: { data: ChartDatum[] }) {
  const reduceMotion = useReducedMotion();
  const { primary, muted, border } = useChartColors();

  return (
    <ChartFrame label="Efficiency by category compared with baseline" className="h-full w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="80%" data={data}>
          <PolarGrid stroke={border} strokeDasharray="3 3" />
          <PolarAngleAxis
            dataKey="subject"
            tick={{ fill: muted, fontSize: 10, fontWeight: 600 }}
          />
          <PolarRadiusAxis angle={30} domain={[0, 100]} hide />
          <Radar
            name="Performance"
            dataKey="A"
            stroke={primary}
            fill={primary}
            fillOpacity={0.1}
            animationDuration={1500}
            isAnimationActive={!reduceMotion}
          />
          <Radar
            name="Baseline"
            dataKey="B"
            stroke={muted}
            fill={muted}
            fillOpacity={0.05}
            animationDuration={1500}
            isAnimationActive={!reduceMotion}
          />
        </RadarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function DualBarComparisonChart({ data }: { data: ChartDatum[] }) {
  const reduceMotion = useReducedMotion();
  const { primary, muted, border } = useChartColors();

  return (
    <ChartFrame label="Current value compared with target by period" className="h-full w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={border} opacity={0.5} />
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ fill: muted, fontSize: 10, fontWeight: 600 }}
            dy={10}
          />
          <YAxis hide />
          <Tooltip
            cursor={{ fill: muted, opacity: 0.08 }}
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                return (
                   <div className="bg-card border border-border shadow-xl rounded-xl p-3 space-y-1.5">
                      <p className="text-xs font-bold uppercase text-muted-foreground">{payload[0].payload.name}</p>
                      <div className="space-y-1">
                         <div className="flex items-center justify-between gap-8">
                            <span className="text-xs font-semibold text-primary">Current</span>
                            <span className="text-xs font-bold text-foreground">{payload[0].value}%</span>
                         </div>
                         <div className="flex items-center justify-between gap-8">
                            <span className="text-xs font-semibold text-muted-foreground">Target</span>
                            <span className="text-xs font-bold text-foreground">{payload[1].value}%</span>
                         </div>
                      </div>
                   </div>
                );
              }
              return null;
            }}
          />
          <Bar
            dataKey="current"
            fill={primary}
            radius={[4, 4, 0, 0]}
            barSize={24}
            isAnimationActive={!reduceMotion}
          />
          <Bar
            dataKey="target"
            fill={muted}
            fillOpacity={0.2}
            radius={[4, 4, 0, 0]}
            barSize={24}
            isAnimationActive={!reduceMotion}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function RevenueVsBudgetChart({ data }: { data: ChartDatum[] }) {
  const reduceMotion = useReducedMotion();
  const { primary, muted, border } = useChartColors();

  return (
    <ChartFrame label="Actual revenue against budget by period" className="h-full w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={border} opacity={0.5} />
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ fill: muted, fontSize: 10, fontWeight: 600 }}
            dy={10}
          />
          <YAxis
            hide
            domain={['auto', 'auto']}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                return (
                  <div className="bg-card border border-border shadow-xl rounded-xl p-3 space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{payload[0].payload.name}</p>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-8">
                         <span className="text-xs font-semibold text-primary">Actual</span>
                         <span className="text-xs font-bold text-foreground">${payload[0].value?.toLocaleString()}</span>
                      </div>
                      <div className="flex items-center justify-between gap-8">
                         <span className="text-xs font-semibold text-muted-foreground">Budget</span>
                         <span className="text-xs font-bold text-foreground">${payload[1].value?.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                );
              }
              return null;
            }}
          />
          <Area
            type="monotone"
            dataKey="actual"
            stroke={primary}
            strokeWidth={2}
            fill={primary}
            fillOpacity={0.06}
            animationDuration={1500}
            isAnimationActive={!reduceMotion}
          />
          <Area
            type="monotone"
            dataKey="budget"
            stroke={muted}
            strokeWidth={2}
            strokeDasharray="5 5"
            fill="transparent"
            animationDuration={1500}
            isAnimationActive={!reduceMotion}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function OccupancyBarChart({ data }: { data: ChartDatum[] }) {
  const reduceMotion = useReducedMotion();
  const { primary, muted, border, surface } = useChartColors();

  return (
    <ChartFrame label="Occupancy by day" className="h-[240px] w-full mt-4">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <XAxis
            dataKey="day"
            axisLine={false}
            tickLine={false}
            tick={{ fill: muted, fontSize: 10, fontWeight: 600 }}
            dy={10}
          />
          <Tooltip
             cursor={{ fill: primary, opacity: 0.05 }}
             contentStyle={{
              backgroundColor: surface,
              borderColor: border,
              borderRadius: '0.75rem',
              fontSize: '11px',
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)'
            }}
          />
          <Bar
            dataKey="occupancy"
            fill={primary}
            radius={[4, 4, 0, 0]}
            barSize={24}
            animationDuration={1500}
            isAnimationActive={!reduceMotion}
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fillOpacity={Number(entry.occupancy ?? 0) > 90 ? 1 : 0.6} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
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

// --- Asset Allocation Pie Chart ---
export function AllocationPieChart({ data }: { data: ChartDatum[] }) {
  const reduceMotion = useReducedMotion();
  const { primary, border, surface } = useChartColors();

  return (
    <ChartFrame label="Allocation split by category" className="h-[180px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            innerRadius={50}
            outerRadius={70}
            paddingAngle={5}
            dataKey="value"
            animationDuration={1500}
            isAnimationActive={!reduceMotion}
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={primary} fillOpacity={1 - (index * 0.25)} />
            ))}
          </Pie>
          <Tooltip
             contentStyle={{
              backgroundColor: surface,
              borderRadius: '0.5rem',
              fontSize: '11px',
              border: `1px solid ${border}`
            }}
          />
        </PieChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

// --- Efficiency Radar for Pro Health ---
export function HealthRadar({ data }: { data: ChartDatum[] }) {
  const reduceMotion = useReducedMotion();
  const { primary, muted, border } = useChartColors();

  return (
    <ChartFrame label="Property health across measured dimensions" className="h-[200px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="70%" data={data}>
          <PolarGrid stroke={border} />
          <PolarAngleAxis dataKey="subject" tick={{ fill: muted, fontSize: 9, fontWeight: 600 }} />
          <Radar
            name="Health"
            dataKey="A"
            stroke={primary}
            fill={primary}
            fillOpacity={0.2}
            animationDuration={2000}
            isAnimationActive={!reduceMotion}
          />
        </RadarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

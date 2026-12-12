'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

import { useLanguage } from '@/contexts/language-context';
import { currentBillingMonth } from '@/lib/billing';
import { StepGuide } from './help-tip';
import type {
  DashboardInvoice,
  DashboardRoom,
  DashboardSummary,
  DashboardTransaction,
} from '@/lib/dashboard/summary';
import {
  Users,
  Building2,
  AlertCircle,
  TrendingUp,
  Zap,
  Wrench,
  CreditCard,
  ChevronRight,
  CheckCircle2,
  TrendingDown,
  Receipt,
  ArrowUpRight,
  ArrowDownRight,
  CalendarDays,
  Home,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CollectionTrendChart } from './charts';
import { MetricCard } from './metric-card';
import { cn } from '@/lib/utils';

const KHMER_MONTHS = [
  'មករា',
  'កុម្ភៈ',
  'មីនា',
  'មេសា',
  'ឧសភា',
  'មិថុនា',
  'កក្កដា',
  'សីហា',
  'កញ្ញា',
  'តុលា',
  'វិច្ឆិកា',
  'ធ្នូ',
];

function formatBillingMonth(month: string | undefined, isKh: boolean): string {
  if (!month) return '';
  const [year, monthPart] = month.split('-');
  const index = Number(monthPart) - 1;
  if (!Number.isInteger(index) || !KHMER_MONTHS[index]) return month;
  if (isKh) return `${KHMER_MONTHS[index]} ${year}`;
  return `${new Date(Number(year), index, 1).toLocaleString('en-US', { month: 'long' })} ${year}`;
}

function formatShortMonth(month: string | undefined, isKh: boolean): string {
  if (!month) return '';
  const [year, monthPart] = month.split('-');
  const index = Number(monthPart) - 1;
  if (!Number.isInteger(index) || !KHMER_MONTHS[index]) return month;
  if (isKh) return KHMER_MONTHS[index];
  return new Date(Number(year), index, 1).toLocaleString('en-US', { month: 'short' });
}

function formatLocalizedName(rawName: string | undefined | null, isKh: boolean): string {
  if (!rawName) return isKh ? 'ភ្ញៀវ' : 'Guest';
  const hasKhmer = (str: string) => /[\u1780-\u17FF]/.test(str);
  if (rawName.includes('(')) {
    const parts = rawName.split(/\s*[\(\)]\s*/).filter(Boolean);
    if (parts.length >= 2) {
      const khPart = parts.find((p) => hasKhmer(p));
      const enPart = parts.find((p) => !hasKhmer(p));
      if (isKh && khPart) return khPart.trim();
      if (!isKh && enPart) return enPart.trim();
    }
  }
  return rawName.replace(/\s*\([^)]*\)/g, '').trim();
}

/** Money in dollars: two decimals, tabular figures, no currency symbol surprises. */
function usd(value: number): string {
  return `$${value.toFixed(2)}`;
}

function khr(value: number): string {
  return `${Math.round(value).toLocaleString()} ៛`;
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

interface DashboardContentProps {
  role: 'admin' | 'tenant' | 'chef';
  tier?: 'normal' | 'pro' | 'premium';
  /** Summary rendered by the server page, so the first paint has real totals. */
  initialSummary?: DashboardSummary | null;
  /** Billing month `initialSummary` was computed for (`YYYY-MM`). */
  initialMonth?: string;
}

export function DashboardContent({
  role,
  tier = 'normal',
  initialSummary = null,
  initialMonth,
}: DashboardContentProps) {
  const { t, language } = useLanguage();
  const isKh = language === 'kh';
  const isNormal = tier === 'normal' && role === 'admin';

  const [liveRooms, setLiveRooms] = useState<DashboardRoom[]>(initialSummary?.rooms ?? []);
  const [liveInvoices, setLiveInvoices] = useState<DashboardInvoice[]>(initialSummary?.invoices ?? []);
  const [dashSummary, setDashSummary] = useState<DashboardSummary | null>(initialSummary);

  useEffect(() => {
    if (!isNormal) return;

    let cancelled = false;

    const fetchDashboardData = () => {
      fetch(`/api/dashboard/summary?month=${currentBillingMonth()}`)
        .then((res) => res.json())
        .then((data) => {
          if (cancelled) return;
          if (data.success) {
            setDashSummary(data);
            if (data.rooms) setLiveRooms(data.rooms);
            if (data.invoices) setLiveInvoices(data.invoices);
          }
        })
        .catch(console.error);
    };

    // Skip the fetch the server already did, unless the billing month rolled
    // over between the server render and hydration.
    if (!initialSummary || initialMonth !== currentBillingMonth()) {
      fetchDashboardData();
    }

    window.addEventListener('room-updated', fetchDashboardData);
    window.addEventListener('invoice-updated', fetchDashboardData);
    window.addEventListener('property-updated', fetchDashboardData);
    return () => {
      cancelled = true;
      window.removeEventListener('room-updated', fetchDashboardData);
      window.removeEventListener('invoice-updated', fetchDashboardData);
      window.removeEventListener('property-updated', fetchDashboardData);
    };
  }, [isNormal, initialSummary, initialMonth]);

  // --- Normal Dashboard Implementation (Cambodian House & Room Rental Management) ---
  if (isNormal) {
    const totalUnits = dashSummary?.occupancy?.totalRooms ?? liveRooms.length;
    const occupiedUnits =
      dashSummary?.occupancy?.occupiedRooms ?? liveRooms.filter((r) => r.status === 'occupied').length;
    const vacantUnits = totalUnits - occupiedUnits;
    const occupancyRate =
      dashSummary?.occupancy?.occupancyRate ?? Math.round((occupiedUnits / (totalUnits || 1)) * 100);
    const exchangeRate = dashSummary?.property?.exchangeRate || 4100;
    const expectedMonthlyRent =
      dashSummary?.occupancy?.expectedMonthlyRentUsd ??
      liveRooms
        .filter((r) => r.status === 'occupied')
        .reduce((sum, r) => sum + Number(r.price_usd ?? 0), 0);

    // Live financials — no invented fallbacks: empty data shows zeros.
    const totalBilled =
      dashSummary?.financials?.totalBilledUsd ??
      liveInvoices.reduce((a, c) => a + Number(c.total_usd ?? 0), 0);
    const totalBilledKhr = dashSummary?.financials?.totalBilledKhr ?? Math.round(totalBilled * exchangeRate);
    const collectedRevenueUsd =
      dashSummary?.financials?.actualCollectedRevenueUsd ??
      liveInvoices.filter((i) => i.status === 'paid').reduce((a, c) => a + Number(c.total_usd ?? 0), 0);
    const collectedRevenueKhr =
      dashSummary?.financials?.actualCollectedRevenueKhr ?? Math.round(collectedRevenueUsd * exchangeRate);
    const outstandingUsd =
      dashSummary?.financials?.outstandingInvoicesTotalUsd ?? Math.max(0, totalBilled - collectedRevenueUsd);
    const outstandingKhr =
      dashSummary?.financials?.outstandingInvoicesTotalKhr ?? Math.round(outstandingUsd * exchangeRate);
    const unpaidCount =
      dashSummary?.financials?.unpaidInvoicesCount ?? liveInvoices.filter((i) => i.status !== 'paid').length;
    const paidCount =
      dashSummary?.financials?.paidInvoicesCount ?? liveInvoices.filter((i) => i.status === 'paid').length;
    const monthlyExpensesUsd = dashSummary?.financials?.monthlyOperatingExpensesUsd ?? 0;
    const monthlyExpensesKhr =
      dashSummary?.financials?.monthlyOperatingExpensesKhr ?? Math.round(monthlyExpensesUsd * exchangeRate);
    const netCashFlowUsd = dashSummary?.financials?.netCashFlowUsd ?? collectedRevenueUsd - monthlyExpensesUsd;
    const netCashFlowKhr =
      dashSummary?.financials?.netCashFlowKhr ?? collectedRevenueKhr - monthlyExpensesKhr;

    const pendingRepairs = dashSummary?.maintenance?.pendingCount ?? 0;
    const inProgressRepairs = dashSummary?.maintenance?.inProgressCount ?? 0;

    const propertyName = dashSummary?.property?.name || t.dash_property_badge;
    const abaAccountName = dashSummary?.property?.abaAccountName || '';
    const abaAccountNumber = dashSummary?.property?.abaAccountNumber || '';
    const monthLabel = formatBillingMonth(dashSummary?.month ?? initialMonth, isKh);

    const revBreakdown = dashSummary?.revenueBreakdown || {
      rentUsd: 0,
      electricityKwh: 0,
      electricityCostKhr: 0,
      electricityCostUsd: 0,
      waterM3: 0,
      waterCostKhr: 0,
      waterCostUsd: 0,
      garbageCostKhr: 0,
      garbageCostUsd: 0,
    };

    const recentTransactions = dashSummary?.recentTransactions || [];

    const history = dashSummary?.monthlyHistory || [];
    const trendData = history.map((entry) => ({
      name: formatShortMonth(entry.month, isKh),
      billed: entry.billedUsd || 0,
      collected: entry.collectedUsd || 0,
    }));
    const hasTrend = trendData.some((entry) => entry.billed > 0 || entry.collected > 0);
    const collectedLastSixMonths = history.reduce((sum, entry) => sum + (entry.collectedUsd || 0), 0);

    const displayUnits = liveRooms.map((r) => {
      const inv = liveInvoices.find((i) => i.room_id === r.id);
      const isOccupied = r.status !== 'vacant';
      return {
        id: r.id,
        room: r.room_number.replace(/^(room|បន្ទប់)\s*/i, '').trim() || r.room_number,
        tenant: r.tenant_name
          ? formatLocalizedName(r.tenant_name, isKh)
          : r.status === 'vacant'
            ? t.vacant
            : t.rooms_no_tenant,
        phone: r.tenant_phone || '',
        rent: isOccupied ? Number(r.price_usd ?? 0) : 0,
        total: inv ? Number(inv.total_usd) : isOccupied ? Number(r.price_usd ?? 0) : 0,
        status: inv ? (inv.status === 'paid' ? 'paid' : 'unpaid') : r.status === 'vacant' ? 'vacant' : 'unpaid',
      };
    });

    const collectionRate = totalBilled > 0 ? clampPercent((collectedRevenueUsd / totalBilled) * 100) : 0;
    const rentInvoicedUsd = displayUnits.reduce((sum, unit) => sum + unit.rent, 0);
    const invoicedUsd = displayUnits.reduce((sum, unit) => sum + unit.total, 0);

    const revenueTotalUsd =
      revBreakdown.rentUsd +
      revBreakdown.electricityCostUsd +
      revBreakdown.waterCostUsd +
      revBreakdown.garbageCostUsd;

    const revenueRows = [
      {
        label: t.dash_rev_room_rent,
        amountUsd: revBreakdown.rentUsd,
        detail: `${occupiedUnits} ${t.unit}`,
        color: 'bg-primary',
      },
      {
        label: t.dash_rev_electricity,
        amountUsd: revBreakdown.electricityCostUsd,
        detail: `${revBreakdown.electricityKwh} kWh`,
        color: 'bg-amber-500',
      },
      {
        label: t.dash_rev_water,
        amountUsd: revBreakdown.waterCostUsd,
        detail: `${revBreakdown.waterM3} m³`,
        color: 'bg-sky-500',
      },
      {
        label: t.dash_rev_garbage,
        amountUsd: revBreakdown.garbageCostUsd,
        detail: '',
        color: 'bg-slate-400',
      },
    ];

    return (
      <div className="w-full space-y-5 pb-12 animate-in fade-in slide-in-from-bottom-2 duration-500">
        {/* Page header */}
        <div className="flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-foreground">{t.dash_title}</h1>
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                <Building2 className="size-3 shrink-0 text-primary" aria-hidden />
                <span className="truncate">{propertyName}</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              {monthLabel && (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-3.5" aria-hidden />
                  {monthLabel}
                </span>
              )}
              <span>{t.dash_subtitle}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-11 gap-1.5 rounded-lg text-sm font-medium"
              asChild
            >
              <Link href="/dashboard/residents">
                <Users className="size-3.5 text-muted-foreground" aria-hidden />
                {t.dash_btn_add_tenant}
              </Link>
            </Button>
            <Button size="sm" className="h-11 gap-1.5 rounded-lg text-sm font-semibold" asChild>
              <Link href="/dashboard/meters">
                <Zap className="size-3.5" aria-hidden />
                {t.dash_btn_record_meters}
              </Link>
            </Button>
          </div>
        </div>

        {/* Key metrics */}
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <MetricCard
            label={t.dash_kpi_occupancy}
            value={`${occupancyRate}%`}
            sub={
              isKh
                ? `${occupiedUnits} / ${totalUnits} បន្ទប់មានអ្នកជួល`
                : `${occupiedUnits} of ${totalUnits} units occupied`
            }
            icon={Building2}
            iconClassName="bg-primary/10 text-primary"
            progress={occupancyRate}
          />

          <MetricCard
            label={t.dash_kpi_collected_revenue}
            value={usd(collectedRevenueUsd)}
            sub={`${khr(collectedRevenueKhr)} · ${collectionRate}% ${isKh ? 'នៃវិក្កយបត្រ' : 'of invoiced'}`}
            icon={TrendingUp}
            iconClassName="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            valueClassName="text-emerald-700 dark:text-emerald-400"
            progress={collectionRate}
            progressClassName="bg-emerald-500"
          />

          <MetricCard
            label={isKh ? 'មិនទាន់ទូទាត់' : 'Outstanding'}
            value={usd(outstandingUsd)}
            sub={`${khr(outstandingKhr)} · ${unpaidCount} ${isKh ? 'វិក្កយបត្រ' : 'invoices'}`}
            icon={AlertCircle}
            iconClassName="bg-amber-500/10 text-amber-600 dark:text-amber-400"
            valueClassName={outstandingUsd > 0 ? 'text-amber-700 dark:text-amber-400' : undefined}
          />

          <MetricCard
            label={t.dash_kpi_net_cash_flow}
            value={`${netCashFlowUsd >= 0 ? '+' : '−'}${usd(Math.abs(netCashFlowUsd))}`}
            sub={`${khr(netCashFlowKhr)} · ${isKh ? 'ចំណាយ' : 'expenses'} ${usd(monthlyExpensesUsd)}`}
            icon={netCashFlowUsd >= 0 ? TrendingUp : TrendingDown}
            iconClassName={
              netCashFlowUsd >= 0
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'bg-rose-500/10 text-rose-600'
            }
            valueClassName={netCashFlowUsd >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}
          />
        </div>

        <StepGuide
          title={isKh ? 'ការងារប្រចាំខែ (៤ ជំហាន)' : 'Monthly Workflow'}
          allDoneText={isKh ? 'កិច្ចការប្រចាំខែទាំងអស់បានបញ្ចប់រួចរាល់!' : 'All monthly billing & collection steps are complete!'}
          steps={[
            {
              key: 'tenants',
              title: isKh ? 'បន្ទប់ និងអ្នកជួល' : 'Rooms & Tenants',
              hint: isKh ? 'ចុះឈ្មោះអ្នកជួល និងប្រាក់កក់' : 'Register tenants & deposits',
              href: '/dashboard/residents',
              state: occupiedUnits > 0 ? 'done' : 'active',
              cta: isKh ? 'បន្ថែម' : 'Open',
            },
            {
              key: 'meters',
              title: isKh ? 'កត់ត្រាកុងទ័រ' : 'Record Meters',
              hint: isKh ? 'បញ្ចូលលេខភ្លើង-ទឹកប្រចាំខែ' : 'Enter electric & water dials',
              href: '/dashboard/meters',
              state: totalBilled > 0 ? 'done' : occupiedUnits > 0 ? 'active' : 'todo',
              cta: isKh ? 'កត់ត្រា' : 'Record',
            },
            {
              key: 'invoices',
              title: isKh ? 'ចេញវិក្កយបត្រ' : 'Issue Invoices',
              hint: isKh ? 'ផ្ញើវិក្កយបត្រ និងតំណផតថល' : 'Generate & share bills',
              href: '/dashboard/payments',
              state: totalBilled > 0 ? 'done' : 'todo',
              cta: isKh ? 'មើល' : 'View',
            },
            {
              key: 'collect',
              title: isKh ? 'ប្រមូលប្រាក់' : 'Collect Rent',
              hint: isKh ? 'ABA KHQR / ACLEDA / សាច់ប្រាក់' : 'ABA KHQR, ACLEDA, or Cash',
              href: '/dashboard/payments',
              state: totalBilled > 0 && unpaidCount === 0 ? 'done' : totalBilled > 0 ? 'active' : 'todo',
              cta: isKh ? 'ប្រមូល' : 'Collect',
            },
          ]}
        />

        {/* Things that need a decision today */}
        {(unpaidCount > 0 || pendingRepairs > 0) && (
          <div className="grid gap-3 md:grid-cols-2">
            {unpaidCount > 0 && (
              <Link
                href="/dashboard/payments"
                className="group flex items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/5 px-3.5 py-3 transition-colors hover:bg-amber-500/10"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    <AlertCircle className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {isKh
                        ? `${unpaidCount} វិក្កយបត្រមិនទាន់បង់`
                        : `${unpaidCount} invoices still unpaid`}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {usd(outstandingUsd)} · {khr(outstandingKhr)}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
            )}

            {pendingRepairs > 0 && (
              <Link
                href="/dashboard/maintenance"
                className="group flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-3 transition-colors hover:bg-primary/10"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <Wrench className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {isKh
                        ? `${pendingRepairs} សំណើជួសជុលរង់ចាំ`
                        : `${pendingRepairs} repair ${pendingRepairs === 1 ? 'request' : 'requests'} waiting`}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {inProgressRepairs > 0
                        ? isKh
                          ? `${inProgressRepairs} កំពុងដោះស្រាយ`
                          : `${inProgressRepairs} in progress`
                        : t.dash_kpi_pending_repairs_sub}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
            )}
          </div>
        )}

        {/* Monthly workflow shortcuts */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              href: '/dashboard/meters',
              label: t.dash_quick_meters_title,
              icon: Zap,
              iconClassName: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
            },
            {
              href: '/dashboard/rooms',
              label: t.dash_quick_rooms_title,
              icon: Home,
              iconClassName: 'bg-primary/10 text-primary',
            },
            {
              href: '/dashboard/residents',
              label: t.dash_quick_tenants_title,
              icon: Users,
              iconClassName: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
            },
            {
              href: '/dashboard/payments',
              label: t.dash_quick_payments_title,
              icon: Receipt,
              iconClassName: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
            },
          ].map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="group flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5 shadow-2xs transition-colors hover:border-primary/40 hover:bg-muted/30"
            >
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-lg',
                  action.iconClassName
                )}
              >
                <action.icon className="size-3.5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1 line-clamp-2 text-xs font-semibold leading-snug text-foreground">
                {action.label}
              </span>
              <ChevronRight
                className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          ))}
        </div>

        {/* Units and money */}
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
          {/* Units table + recent activity */}
          <div className="space-y-4 xl:col-span-8">
          <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <Building2 className="size-4 shrink-0 text-primary" aria-hidden />
                <h2 className="truncate text-sm font-semibold text-foreground">{t.dash_units_table_title}</h2>
              </div>
              <Link
                href="/dashboard/rooms"
                className="shrink-0 text-[11px] font-semibold text-primary hover:underline"
              >
                {t.view_all}
              </Link>
            </div>

            {displayUnits.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <Home className="size-5" aria-hidden />
                </span>
                <p className="text-sm font-medium text-foreground">
                  {isKh ? 'មិនទាន់មានបន្ទប់ទេ' : 'No rooms yet'}
                </p>
                <p className="max-w-xs text-xs text-muted-foreground">
                  {isKh
                    ? 'បន្ថែមបន្ទប់ដំបូង ដើម្បីចាប់ផ្តើមគិតថ្លៃជួល។'
                    : 'Add your first room to start tracking rent and utilities.'}
                </p>
                <Button size="sm" className="mt-1 h-8 rounded-lg text-xs" asChild>
                  <Link href="/dashboard/rooms">{isKh ? 'បន្ថែមបន្ទប់' : 'Add a room'}</Link>
                </Button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[340px] text-left">
                    <thead>
                      <tr className="border-b border-border/60 bg-muted/30 text-micro uppercase tracking-wider text-muted-foreground">
                        <th scope="col" className="px-4 py-2 font-medium">
                          {isKh ? 'បន្ទប់' : 'Room'}
                        </th>
                        <th scope="col" className="px-4 py-2 font-medium">
                          {t.rooms_col_tenant}
                        </th>
                        <th scope="col" className="hidden px-4 py-2 text-right font-medium sm:table-cell">
                          {t.rooms_col_rent}
                        </th>
                        <th scope="col" className="px-4 py-2 text-right font-medium">
                          {isKh ? 'វិក្កយបត្រ' : 'Invoice'}
                        </th>
                        <th scope="col" className="px-4 py-2 text-right font-medium">
                          {t.rooms_col_status}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {displayUnits.map((unit) => (
                        <tr key={unit.id} className="transition-colors hover:bg-muted/30">
                          <td className="px-4 py-2.5">
                            <span className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-muted/50 font-mono text-[11px] font-semibold text-foreground">
                              {unit.room}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <p className="truncate text-xs font-medium text-foreground">{unit.tenant}</p>
                            {unit.phone && (
                              <p className="truncate font-mono text-[11px] text-muted-foreground">{unit.phone}</p>
                            )}
                          </td>
                          <td className="hidden whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs text-muted-foreground sm:table-cell">
                            {usd(unit.rent)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right">
                            <p className="font-mono text-xs font-semibold text-foreground">{usd(unit.total)}</p>
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {khr(unit.total * exchangeRate)}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {unit.status === 'paid' ? (
                              <Badge className="gap-1 rounded-md border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="size-2.5" aria-hidden />
                                {t.paid}
                              </Badge>
                            ) : unit.status === 'vacant' ? (
                              <Badge
                                variant="outline"
                                className="rounded-md px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                              >
                                {t.vacant}
                              </Badge>
                            ) : (
                              <Badge className="rounded-md border-rose-500/20 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-700 dark:text-rose-400">
                                {t.unpaid}
                              </Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-border bg-muted/30 text-xs">
                        <td className="px-4 py-2.5" colSpan={2}>
                          <span className="text-[11px] font-medium text-muted-foreground">
                            {isKh ? `${displayUnits.length} បន្ទប់` : `${displayUnits.length} rooms`}
                          </span>
                        </td>
                        <td className="hidden whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold text-foreground sm:table-cell">
                          {usd(rentInvoicedUsd)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold text-foreground">
                          {usd(invoicedUsd)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-[11px] text-muted-foreground">
                          {occupiedUnits} {t.occupied} · {vacantUnits} {t.vacant}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </>
            )}
          </Card>

            <Card className="gap-0 rounded-xl border border-border bg-card p-4 shadow-2xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-foreground">
                    {isKh ? 'និន្នាការប្រមូលចំណូល' : 'Collection trend'}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {isKh
                      ? 'វិក្កយបត្រ និងប្រាក់ប្រមូលបាន ៦ ខែចុងក្រោយ'
                      : 'Invoiced vs collected, last 6 months'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 rounded-sm bg-muted-foreground/25" aria-hidden />
                    {isKh ? 'វិក្កយបត្រ' : 'Invoiced'}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 rounded-sm bg-primary" aria-hidden />
                    {isKh ? 'ប្រមូលបាន' : 'Collected'}
                  </span>
                </div>
              </div>

              <div className="mt-3 h-[168px]">
                {hasTrend ? (
                  <CollectionTrendChart data={trendData} />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-center">
                    <p className="text-xs font-medium text-foreground">
                      {isKh ? 'មិនទាន់មានប្រវត្តិវិក្កយបត្រគ្រប់គ្រាន់' : 'No invoice history yet'}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {isKh
                        ? 'បន្ទាប់ពីចេញវិក្កយបត្រខែដំបូង និន្នាការនឹងបង្ហាញនៅទីនេះ។'
                        : 'Once you invoice a month, the trend appears here.'}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
                <span className="text-[11px] text-muted-foreground">
                  {isKh ? 'ប្រមូលបាន ៦ ខែ' : 'Collected, 6 months'}
                </span>
                <span className="font-mono text-xs font-semibold text-foreground">
                  {usd(collectedLastSixMonths)}
                </span>
              </div>
            </Card>

            {recentTransactions.length > 0 && (
              <RecentActivityCard
                items={recentTransactions}
                title={t.dash_recent_transactions_title}
                viewAll={t.view_all}
              />
            )}
          </div>

          {/* Money column */}
          <div className="space-y-4 xl:col-span-4">
            {/* Collection */}
            <Card className="gap-0 rounded-xl border border-border bg-card p-4 shadow-2xs">
              <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
                <h2 className="text-sm font-semibold text-foreground">
                  {isKh ? 'ការប្រមូលប្រាក់' : 'Rent collection'}
                </h2>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {paidCount + unpaidCount} {isKh ? 'វិក្កយបត្រ' : 'invoices'}
                </span>
              </div>

              <div className="mt-3 flex items-center gap-4">
                <div className="relative shrink-0">
                  <svg viewBox="0 0 36 36" className="size-20 -rotate-90" role="img" aria-label={`${collectionRate}% collected`}>
                    <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" className="stroke-muted" />
                    <circle
                      cx="18"
                      cy="18"
                      r="15.5"
                      fill="none"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      pathLength={100}
                      strokeDasharray={`${collectionRate} ${100 - collectionRate}`}
                      className="stroke-primary"
                    />
                  </svg>
                  <span className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-sm font-semibold text-foreground">{collectionRate}%</span>
                    <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
                      {isKh ? 'ប្រមូល' : 'collected'}
                    </span>
                  </span>
                </div>

                <dl className="min-w-0 flex-1 space-y-1.5 text-xs">
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="truncate text-muted-foreground">{isKh ? 'វិក្កយបត្រសរុប' : 'Billed'}</dt>
                    <dd className="shrink-0 font-mono font-medium text-foreground">{usd(totalBilled)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="truncate text-muted-foreground">{isKh ? 'ប្រមូលបាន' : 'Collected'}</dt>
                    <dd className="shrink-0 font-mono font-medium text-emerald-700 dark:text-emerald-400">
                      {usd(collectedRevenueUsd)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="truncate text-muted-foreground">{isKh ? 'នៅសល់' : 'Outstanding'}</dt>
                    <dd className="shrink-0 font-mono font-medium text-amber-700 dark:text-amber-400">
                      {usd(outstandingUsd)}
                    </dd>
                  </div>
                  <p className="pt-0.5 font-mono text-[11px] text-muted-foreground">
                    {khr(totalBilledKhr)}
                  </p>
                </dl>
              </div>
            </Card>

            {/* Revenue split */}
            <Card className="gap-0 rounded-xl border border-border bg-card p-4 shadow-2xs">
              <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
                <h2 className="text-sm font-semibold text-foreground">{t.dash_revenue_summary_title}</h2>
                <span className="shrink-0 text-[11px] text-muted-foreground">{monthLabel}</span>
              </div>

              <div className="mt-3 space-y-2.5">
                {revenueRows.map((row) => {
                  const share = revenueTotalUsd > 0 ? clampPercent((row.amountUsd / revenueTotalUsd) * 100) : 0;
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="truncate text-muted-foreground">
                          {row.label}
                          {row.detail && (
                            <span className="ml-1 text-[11px] text-muted-foreground/70">({row.detail})</span>
                          )}
                        </span>
                        <span className="shrink-0 font-mono font-medium text-foreground">{usd(row.amountUsd)}</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div className={cn('h-full rounded-full', row.color)} style={{ width: `${share}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex items-baseline justify-between border-t border-dashed border-border pt-3">
                <span className="text-xs font-semibold text-foreground">{t.dash_rev_total}</span>
                <div className="text-right">
                  <p className="font-mono text-base font-semibold tracking-tight text-foreground">
                    {usd(totalBilled)}
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground">{khr(totalBilledKhr)}</p>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                {isKh ? 'រំពឹង' : 'Expected'} {usd(expectedMonthlyRent)} ·{' '}
                {isKh ? `អត្រា ${exchangeRate.toLocaleString()} ៛/$1` : `rate ${exchangeRate.toLocaleString()} ៛/$1`}
              </p>
            </Card>

            {/* ABA receiving account */}
            <Card className="gap-0 rounded-xl border border-border bg-card p-4 shadow-2xs">
              <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
                <h2 className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-foreground">
                  <CreditCard className="size-3.5 shrink-0 text-primary" aria-hidden />
                  <span className="truncate">{t.dash_aba_card_title}</span>
                </h2>
                <Link href="/dashboard/settings" className="shrink-0 text-[11px] font-semibold text-primary hover:underline">
                  {t.edit}
                </Link>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <div className="min-w-0">
                  <dt className="text-[11px] text-muted-foreground">{t.dash_aba_account_name}</dt>
                  <dd className="truncate font-medium text-foreground">{abaAccountName || '—'}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[11px] text-muted-foreground">{t.dash_aba_account_number}</dt>
                  <dd className="truncate font-mono font-medium text-foreground">{abaAccountNumber || '—'}</dd>
                </div>
                <div className="col-span-2 border-t border-border/60 pt-2">
                  <dt className="text-[11px] text-muted-foreground">{t.dash_aba_exchange_rate}</dt>
                  <dd className="font-mono font-medium text-foreground">{exchangeRate.toLocaleString()} ៛ / $1</dd>
                </div>
              </dl>
            </Card>

          </div>
        </div>
      </div>
    );
  }
  return null;
}

function RecentActivityCard({
  items,
  title,
  viewAll,
}: {
  items: DashboardTransaction[];
  title: string;
  viewAll: string;
}) {
  return (
    <Card className="gap-0 rounded-xl border border-border bg-card p-4 shadow-2xs">
      <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
        <h2 className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-foreground">
          <Receipt className="size-3.5 shrink-0 text-primary" aria-hidden />
          <span className="truncate">{title}</span>
        </h2>
        <Link href="/dashboard/expenses" className="shrink-0 text-[11px] font-semibold text-primary hover:underline">
          {viewAll}
        </Link>
      </div>

      <ul className="mt-1 divide-y divide-border/50">
        {items.slice(0, 4).map((tx, index) => {
          const isIncome = tx.type === 'income';
          return (
            <li key={`${tx.id}-${index}`} className="flex items-center justify-between gap-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-lg',
                    isIncome
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'bg-rose-500/10 text-rose-600'
                  )}
                >
                  {isIncome ? (
                    <ArrowUpRight className="size-3.5" aria-hidden />
                  ) : (
                    <ArrowDownRight className="size-3.5" aria-hidden />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-foreground">{tx.title}</p>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">
                    {tx.method} · {new Date(tx.date).toLocaleDateString('en-GB')}
                  </p>
                </div>
              </div>
              <span
                className={cn(
                  'shrink-0 font-mono text-xs font-semibold',
                  isIncome ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'
                )}
              >
                {isIncome ? '+' : '−'}
                {usd(Math.abs(tx.amountUsd))}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}


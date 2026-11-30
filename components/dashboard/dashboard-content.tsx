'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

import { useModal } from '@/contexts/modal-context';
import { useLanguage } from '@/contexts/language-context';
import { currentBillingMonth } from '@/lib/billing';
import { Users, Building2, AlertCircle, TrendingUp, Zap, Wrench, CreditCard, ChevronRight, CheckCircle2, TrendingDown, Receipt, DollarSign } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

function formatLocalizedName(rawName: string | undefined | null, isKh: boolean): string {
  if (!rawName) return isKh ? 'ភ្ញៀវ' : 'Guest';
  const hasKhmer = (str: string) => /[\u1780-\u17FF]/.test(str);
  if (rawName.includes('(')) {
    const parts = rawName.split(/\s*[\(\)]\s*/).filter(Boolean);
    if (parts.length >= 2) {
      const khPart = parts.find(p => hasKhmer(p));
      const enPart = parts.find(p => !hasKhmer(p));
      if (isKh && khPart) return khPart.trim();
      if (!isKh && enPart) return enPart.trim();
    }
  }
  return rawName.replace(/\s*\([^)]*\)/g, '').trim();
}

import { cn } from '@/lib/utils';




interface DashboardContentProps {
  role: 'admin' | 'tenant' | 'chef';
  tier?: 'normal' | 'pro' | 'premium';
  /** Summary rendered by the server page, so the first paint has real totals. */
  initialSummary?: any;
  /** Billing month `initialSummary` was computed for (`YYYY-MM`). */
  initialMonth?: string;
}

export function DashboardContent({
  role,
  tier = 'normal',
  initialSummary = null,
  initialMonth,
}: DashboardContentProps) {
  const { openModal } = useModal();
  const { t, language } = useLanguage();
  const isNormal = tier === 'normal' && role === 'admin';

  const [liveRooms, setLiveRooms] = useState<any[]>(initialSummary?.rooms ?? []);
  const [liveInvoices, setLiveInvoices] = useState<any[]>(initialSummary?.invoices ?? []);
  const [dashSummary, setDashSummary] = useState<any>(initialSummary);

  useEffect(() => {
    if (!isNormal) return;

    let cancelled = false;

    const fetchDashboardData = () => {
      fetch(`/api/dashboard/summary?month=${currentBillingMonth()}`)
        .then(res => res.json())
        .then(data => {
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
    const occupiedUnits = dashSummary?.occupancy?.occupiedRooms ?? liveRooms.filter(r => r.status === 'occupied').length;
    const vacantUnits = totalUnits - occupiedUnits;
    const occupancyRate = dashSummary?.occupancy?.occupancyRate ?? Math.round((occupiedUnits / (totalUnits || 1)) * 100);
    const exchangeRate = dashSummary?.property?.exchangeRate || 4100;
    const expectedMonthlyRent = dashSummary?.occupancy?.expectedMonthlyRentUsd ?? liveRooms
      .filter(r => r.status === 'occupied')
      .reduce((sum, r) => sum + parseFloat(r.price_usd || 0), 0);

    // Live Financials — no invented fallbacks: empty data shows zeros.
    const totalBilled = dashSummary?.financials?.totalBilledUsd ?? liveInvoices.reduce((a, c) => a + parseFloat(c.total_usd || 0), 0);
    const totalBilledKhr = dashSummary?.financials?.totalBilledKhr ?? Math.round(totalBilled * exchangeRate);
    const collectedRevenueUsd = dashSummary?.financials?.actualCollectedRevenueUsd ?? liveInvoices.filter(i => i.status === 'paid').reduce((a, c) => a + parseFloat(c.total_usd || 0), 0);
    const collectedRevenueKhr = dashSummary?.financials?.actualCollectedRevenueKhr ?? Math.round(collectedRevenueUsd * exchangeRate);
    const outstandingUsd = dashSummary?.financials?.outstandingInvoicesTotalUsd ?? Math.max(0, totalBilled - collectedRevenueUsd);
    const outstandingKhr = dashSummary?.financials?.outstandingInvoicesTotalKhr ?? Math.round(outstandingUsd * exchangeRate);
    const unpaidCount = dashSummary?.financials?.unpaidInvoicesCount ?? liveInvoices.filter(i => i.status !== 'paid').length;
    const monthlyExpensesUsd = dashSummary?.financials?.monthlyOperatingExpensesUsd ?? 0;
    const monthlyExpensesKhr = dashSummary?.financials?.monthlyOperatingExpensesKhr ?? Math.round(monthlyExpensesUsd * exchangeRate);
    const netCashFlowUsd = dashSummary?.financials?.netCashFlowUsd ?? (collectedRevenueUsd - monthlyExpensesUsd);
    const netCashFlowKhr = dashSummary?.financials?.netCashFlowKhr ?? (collectedRevenueKhr - monthlyExpensesKhr);

    // Maintenance
    const pendingRepairs = dashSummary?.maintenance?.pendingCount ?? 0;

    // Property Profile
    const abaAccountName = dashSummary?.property?.abaAccountName || '';
    const abaAccountNumber = dashSummary?.property?.abaAccountNumber || '';

    // Live Revenue Breakdown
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

    const displayUnits = liveRooms.length > 0 ? liveRooms.map(r => {
      const inv = liveInvoices.find(i => i.room_id === r.id);
      return {
        room: r.room_number.replace(/\D/g, '') || r.room_number,
        tenant: r.tenant_name ? formatLocalizedName(r.tenant_name, language === 'kh') : (r.status === 'vacant' ? t.vacant : t.rooms_no_tenant),
        phone: r.tenant_phone || (r.status === 'vacant' ? t.rooms_ready_to_rent : '—'),
        rent: parseFloat(r.price_usd || 0),
        total: inv ? parseFloat(inv.total_usd) : parseFloat(r.price_usd || 0),
        status: inv ? (inv.status === 'paid' ? 'paid' : 'unpaid') : (r.status === 'vacant' ? 'vacant' : 'unpaid'),
      };
    }) : [];

    return (
      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500 w-full pb-12">
        {/* Professional Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-5">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                {t.dash_title}
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-muted text-muted-foreground border border-border">
                <Building2 className="size-3 text-primary" />
                {t.dash_property_badge}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {t.dash_subtitle}
            </p>
          </div>
          
          <div className="flex items-center gap-2 flex-wrap">
            <Link href="/dashboard/normal/residents">
              <Button 
                variant="outline" 
                size="sm"
                className="h-8.5 px-3 rounded-lg border-border/80 text-xs font-medium hover:bg-muted/50 gap-1.5"
              >
                <Users className="size-3.5 text-muted-foreground" />
                {t.dash_btn_add_tenant}
              </Button>
            </Link>
            <Link href="/dashboard/normal/meters">
              <Button 
                size="sm"
                className="h-8.5 px-3.5 rounded-lg bg-primary hover:bg-primary/95 text-primary-foreground text-xs font-semibold shadow-2xs gap-1.5"
              >
                <Zap className="size-3.5" />
                {t.dash_btn_record_meters}
              </Button>
            </Link>
          </div>
        </div>

        {/* 4 Clean Executive KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Card className="p-4 rounded-xl border border-border/70 bg-card shadow-2xs space-y-1">
            <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              <span>{t.dash_kpi_total_rooms}</span>
              <Building2 className="size-3.5 text-muted-foreground" />
            </div>
            <div className="text-xl font-bold tracking-tight text-foreground">
              {totalUnits} <span className="text-xs font-normal text-muted-foreground">{t.unit}</span>
            </div>
            <div className="text-xs text-muted-foreground">
              {t.dash_kpi_total_rooms_sub.replace('{occupied}', String(occupiedUnits)).replace('{vacant}', String(vacantUnits))} • {occupancyRate}%
            </div>
          </Card>

          <Card className="p-4 rounded-xl border border-border/70 bg-card shadow-2xs space-y-1">
            <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              <span>{t.dash_kpi_collected_revenue}</span>
              <DollarSign className="size-3.5 text-emerald-600" />
            </div>
            <div className="text-xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 font-mono">
              ${collectedRevenueUsd.toFixed(2)}
            </div>
            <div className="text-xs font-mono text-muted-foreground">
              {collectedRevenueKhr.toLocaleString()} ៛ (រំពឹង: ${expectedMonthlyRent.toFixed(2)})
            </div>
          </Card>

          <Card className="p-4 rounded-xl border border-border/70 bg-card shadow-2xs space-y-1">
            <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              <span>{t.dash_kpi_operating_expenses}</span>
              <TrendingDown className="size-3.5 text-muted-foreground" />
            </div>
            <div className="text-xl font-bold tracking-tight text-foreground font-mono">
              ${monthlyExpensesUsd.toFixed(2)}
            </div>
            <div className="text-xs font-mono text-muted-foreground">
              {monthlyExpensesKhr.toLocaleString()} ៛ (EDC, PPWSA, សំរាម)
            </div>
          </Card>

          <Card className="p-4 rounded-xl border border-border/70 bg-card shadow-2xs space-y-1">
            <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              <span>{t.dash_kpi_net_cash_flow}</span>
              <TrendingUp className="size-3.5 text-primary" />
            </div>
            <div className={cn(
              "text-xl font-bold tracking-tight font-mono",
              netCashFlowUsd >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600"
            )}>
              {netCashFlowUsd >= 0 ? '+' : ''}${netCashFlowUsd.toFixed(2)}
            </div>
            <div className="text-xs font-mono text-muted-foreground">
              {netCashFlowKhr.toLocaleString()} ៛ ({t.dash_kpi_net_cash_flow_sub})
            </div>
          </Card>
        </div>

        {/* Operational Attention Banner (Outstanding Invoices & Pending Maintenance) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="flex items-center justify-between p-3.5 rounded-xl border border-amber-500/20 bg-amber-500/5 text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2.5">
              <span className="flex size-7 rounded-lg bg-amber-500/20 text-amber-600 items-center justify-center shrink-0">
                <AlertCircle className="size-4" />
              </span>
              <div>
                <div className="text-xs font-semibold">
                  {unpaidCount} បន្ទប់មិនទាន់ទូទាត់ប្រាក់ (Outstanding Invoices)
                </div>
                <div className="text-[11px] text-muted-foreground font-mono">
                  នៅខ្វះសរុប៖ ${outstandingUsd.toFixed(2)} ({outstandingKhr.toLocaleString()} ៛)
                </div>
              </div>
            </div>
            <Link href="/dashboard/normal/payments">
              <Button size="sm" variant="outline" className="h-7 text-[11px] rounded-lg border-amber-500/30 hover:bg-amber-500/10">
                {t.view_all}
              </Button>
            </Link>
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-xl border border-blue-500/20 bg-blue-500/5 text-blue-900 dark:text-blue-200">
            <div className="flex items-center gap-2.5">
              <span className="flex size-7 rounded-lg bg-blue-500/20 text-primary items-center justify-center shrink-0">
                <Wrench className="size-4" />
              </span>
              <div>
                <div className="text-xs font-semibold">
                  {pendingRepairs} {t.dash_kpi_pending_repairs} (Pending Repairs)
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t.dash_kpi_pending_repairs_sub}
                </div>
              </div>
            </div>
            <Link href="/dashboard/normal/maintenance">
              <Button size="sm" variant="outline" className="h-7 text-[11px] rounded-lg border-blue-500/30 hover:bg-blue-500/10">
                {t.view_all}
              </Button>
            </Link>
          </div>
        </div>

        {/* Quick Navigation Action Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link href="/dashboard/normal/meters">
            <Card className="p-4 rounded-xl border border-border hover:border-primary/40 hover:bg-muted/30 transition-all cursor-pointer group space-y-1 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="flex size-8 rounded-xl bg-amber-500/10 text-amber-600 items-center justify-center">
                  <Zap className="size-4" />
                </span>
                <ChevronRight className="size-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
              </div>
              <div className="font-semibold text-xs text-foreground pt-1">
                {t.dash_quick_meters_title}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {t.dash_quick_meters_desc}
              </p>
            </Card>
          </Link>

          <Link href="/dashboard/normal/rooms">
            <Card className="p-4 rounded-xl border border-border hover:border-primary/40 hover:bg-muted/30 transition-all cursor-pointer group space-y-1 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="flex size-8 rounded-xl bg-primary/10 text-primary items-center justify-center">
                  <Building2 className="size-4" />
                </span>
                <ChevronRight className="size-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
              </div>
              <div className="font-semibold text-xs text-foreground pt-1">
                {t.dash_quick_rooms_title}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {t.dash_quick_rooms_desc}
              </p>
            </Card>
          </Link>

          <Link href="/dashboard/normal/residents">
            <Card className="p-4 rounded-xl border border-border hover:border-primary/40 hover:bg-muted/30 transition-all cursor-pointer group space-y-1 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="flex size-8 rounded-xl bg-sky-500/10 text-sky-600 items-center justify-center">
                  <Users className="size-4" />
                </span>
                <ChevronRight className="size-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
              </div>
              <div className="font-semibold text-xs text-foreground pt-1">
                {t.dash_quick_tenants_title}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {t.dash_quick_tenants_desc}
              </p>
            </Card>
          </Link>

          <Link href="/dashboard/normal/payments">
            <Card className="p-4 rounded-xl border border-border hover:border-primary/40 hover:bg-muted/30 transition-all cursor-pointer group space-y-1 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="flex size-8 rounded-xl bg-emerald-500/10 text-emerald-600 items-center justify-center">
                  <Receipt className="size-4" />
                </span>
                <ChevronRight className="size-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
              </div>
              <div className="font-semibold text-xs text-foreground pt-1">
                {t.dash_quick_payments_title}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {t.dash_quick_payments_desc}
              </p>
            </Card>
          </Link>
        </div>

        {/* Main Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Live Units Table */}
          <Card className="lg:col-span-8 rounded-xl border border-border bg-card shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-border/60 flex items-center justify-between bg-muted/20">
              <div className="flex items-center gap-2">
                <Building2 className="size-4 text-primary" />
                <h3 className="font-semibold text-xs text-foreground uppercase tracking-wider">
                  {t.dash_units_table_title}
                </h3>
              </div>
              <Link href="/dashboard/normal/meters">
                <Button variant="ghost" size="sm" className="h-7 text-xs text-primary font-medium hover:bg-primary/10">
                  {t.nav_utilities} ➔
                </Button>
              </Link>
            </div>

            <div className="divide-y divide-border/40">
              {displayUnits.map((item, i) => (
                <div key={i} className="p-4 flex items-center justify-between hover:bg-muted/20 transition-colors">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 rounded-xl bg-muted font-bold text-foreground items-center justify-center text-xs font-mono shrink-0">
                      {item.room}
                    </span>
                    <div>
                      <div className="font-semibold text-foreground text-xs leading-tight">
                        {item.tenant}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        {item.phone} · {t.rooms_col_rent}: ${item.rent.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-right">
                    <div>
                      <div className="font-mono font-bold text-xs text-foreground">
                        ${item.total.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-muted-foreground font-mono">
                        {(item.total * 4100).toLocaleString()} ៛
                      </div>
                    </div>
                    {item.status === 'paid' ? (
                      <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px] px-2 py-0.5 rounded-lg">
                        <CheckCircle2 className="size-2.5 mr-1" />
                        {t.paid}
                      </Badge>
                    ) : item.status === 'vacant' ? (
                      <Badge variant="outline" className="text-muted-foreground text-[10px] px-2 py-0.5 rounded-lg">
                        {t.vacant}
                      </Badge>
                    ) : (
                      <Badge className="bg-rose-500/10 text-rose-600 border-rose-500/20 text-[10px] px-2 py-0.5 rounded-lg">
                        {t.unpaid}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Right Column: Financial & Account Summary */}
          <div className="lg:col-span-4 space-y-4">
            {/* Monthly Financial Breakdown */}
            <Card className="p-5 rounded-xl border border-border bg-card shadow-2xs space-y-4">
              <div className="flex items-center justify-between border-b border-border/40 pb-3">
                <h3 className="font-semibold text-xs text-foreground uppercase tracking-wider">
                  {t.dash_revenue_summary_title}
                </h3>
                <TrendingUp className="size-3.5 text-emerald-600" />
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>{t.dash_rev_room_rent}</span>
                  <span className="font-mono font-semibold text-foreground">
                    ${revBreakdown.rentUsd.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>{t.dash_rev_electricity} ({revBreakdown.electricityKwh} kWh)</span>
                  <span className="font-mono font-semibold text-foreground">
                    {revBreakdown.electricityCostKhr.toLocaleString()} ៛ (${revBreakdown.electricityCostUsd.toFixed(2)})
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>{t.dash_rev_water} ({revBreakdown.waterM3} m³)</span>
                  <span className="font-mono font-semibold text-foreground">
                    {revBreakdown.waterCostKhr.toLocaleString()} ៛ (${revBreakdown.waterCostUsd.toFixed(2)})
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>{t.dash_rev_garbage}</span>
                  <span className="font-mono font-semibold text-foreground">
                    {revBreakdown.garbageCostKhr.toLocaleString()} ៛ (${revBreakdown.garbageCostUsd.toFixed(2)})
                  </span>
                </div>

                <div className="pt-3 border-t border-dashed border-border flex items-baseline justify-between">
                  <span className="font-bold text-foreground">{t.dash_rev_total}</span>
                  <div className="text-right">
                    <div className="text-lg font-black text-primary font-mono leading-none">
                      ${totalBilled.toFixed(2)}
                    </div>
                    <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                      {totalBilledKhr.toLocaleString()} ៛
                    </div>
                  </div>
                </div>
              </div>
            </Card>

            {/* ABA Bank Details Card */}
            <Card className="p-5 rounded-xl border border-border bg-card shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-border/40 pb-2">
                <h3 className="font-semibold text-xs text-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <CreditCard className="size-3.5 text-primary" />
                  {t.dash_aba_card_title}
                </h3>
                <Link href="/dashboard/normal/settings">
                  <span className="text-[11px] text-primary hover:underline">{t.edit}</span>
                </Link>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="text-muted-foreground">{t.dash_aba_account_name}</div>
                <div className="font-bold text-foreground text-sm">{abaAccountName}</div>
                <div className="text-muted-foreground pt-1">{t.dash_aba_account_number}</div>
                <div className="font-mono font-bold text-foreground text-sm">{abaAccountNumber}</div>
                <div className="text-[11px] text-muted-foreground pt-1">
                  {t.dash_aba_exchange_rate} <strong className="font-mono text-foreground">{exchangeRate.toLocaleString()} ៛ / $1</strong>
                </div>
              </div>
            </Card>

            {/* Recent Transactions List */}
            {recentTransactions.length > 0 && (
              <Card className="p-5 rounded-xl border border-border bg-card shadow-2xs space-y-3">
                <div className="flex items-center justify-between border-b border-border/40 pb-2">
                  <h3 className="font-semibold text-xs text-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Receipt className="size-3.5 text-primary" />
                    {t.dash_recent_transactions_title}
                  </h3>
                  <Link href="/dashboard/normal/expenses">
                    <span className="text-[11px] text-primary hover:underline">{t.view_all}</span>
                  </Link>
                </div>

                <div className="space-y-2.5 text-xs">
                  {recentTransactions.slice(0, 4).map((tx: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between py-1 border-b border-border/20 last:border-0">
                      <div className="space-y-0.5">
                        <div className="font-medium text-xs text-foreground line-clamp-1">
                          {tx.title}
                        </div>
                        <div className="text-[10px] text-muted-foreground font-mono">
                          {tx.method} • {new Date(tx.date).toLocaleDateString('en-GB')}
                        </div>
                      </div>
                      <div className={cn(
                        "font-mono font-bold text-xs text-right",
                        tx.type === 'income' ? "text-emerald-600" : "text-rose-500"
                      )}>
                        {tx.type === 'income' ? '+' : '-'}${tx.amountUsd.toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>
    );
  }
  return null;
}

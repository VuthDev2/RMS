'use client';

import React, { useState, useEffect } from 'react';
import { FileText, Download, Calendar, Building2, TrendingUp, Zap, Droplets, DollarSign, Printer, RefreshCcw, AlertCircle, Clock } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/contexts/language-context';
import { currentBillingMonth } from '@/lib/billing';
import { cn } from '@/lib/utils';

export interface MonthlyStatement {
  monthKey: string;
  monthKh: string;
  monthEn: string;
  totalRooms: number;
  occupiedRooms: number;
  occupancyRate: string;
  rentCollected: number;
  electricityKwh: number;
  electricityCollected: number;
  waterM3: number;
  waterCollected: number;
  totalCollectedUsd: number;
  totalCollectedKhr: number;
  status: 'Closed' | 'Current';
}

interface ReportsSummary {
  averageOccupancyRate: string;
  totalElectricityKwh: number;
  totalWaterM3: number;
  totalRevenueCollectedUsd: number;
  totalRevenueCollectedKhr: number;
  currentMonthRevenueUsd: number;
  currentMonthRevenueKhr: number;
}

interface ReportsProperty {
  electricRateKhr: number | null;
  waterRateKhr: number | null;
}

type AgingBucketKey = 'current' | '1-30' | '31-60' | '61-90' | '90+';

interface AgingRowView {
  invoiceId: string;
  roomNumber: string;
  tenantName: string;
  tenantPhone: string | null;
  monthYear: string;
  dueDate: string;
  daysPastDue: number;
  bucket: AgingBucketKey;
  balanceUsd: number;
  balanceKhr: number;
}

interface AgingData {
  totals?: { outstandingUsd?: number; overdueUsd?: number };
  buckets?: Record<string, { count?: number; totalUsd?: number; totalKhr?: number }>;
  rows?: AgingRowView[];
}

export function ReportsContent() {
  const { language } = useLanguage();
  const isKh = language === 'kh';
  const [statements, setStatements] = useState<MonthlyStatement[]>([]);
  const [summary, setSummary] = useState<ReportsSummary | null>(null);
  const [property, setProperty] = useState<ReportsProperty | null>(null);
  const [aging, setAging] = useState<AgingData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchReports = () => {
    fetch('/api/reports/summary')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          if (Array.isArray(data.statements)) {
            setStatements(data.statements);
          }
          if (data.summary) {
            setSummary(data.summary);
          }
          setProperty(data.property ?? null);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));

    // Arrears aging is a separate read: it covers every open invoice, not just
    // the months summarised above.
    fetch('/api/reports/aging')
      .then(res => res.json())
      .then(data => {
        if (data.success) setAging(data);
      })
      .catch(console.error);
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleExport = (_format: string) => {
    // Generate real CSV with UTF-8 BOM for perfect Excel compatibility with Khmer script
    const headers = [
      isKh ? "ខែ" : "Month",
      isKh ? "បន្ទប់សរុប" : "Total Units",
      isKh ? "បន្ទប់មានអ្នកជួល" : "Occupied Units",
      isKh ? "អត្រាស្នាក់នៅ" : "Occupancy Rate",
      isKh ? "ចំណូលថ្លៃបន្ទប់ ($)" : "Rent Collected ($ USD)",
      isKh ? "ភ្លើងប្រើប្រាស់ (kWh)" : "Electricity (kWh)",
      isKh ? "ចំណូលថ្លៃភ្លើង ($)" : "Electricity ($ USD)",
      isKh ? "ទឹកប្រើប្រាស់ (m³)" : "Water (m³)",
      isKh ? "ចំណូលថ្លៃទឹក ($)" : "Water ($ USD)",
      isKh ? "ចំណូលសរុប ($)" : "Total Collected ($ USD)",
      isKh ? "ចំណូលសរុប (៛)" : "Total Collected (៛ KHR)",
      isKh ? "ស្ថានភាព" : "Status"
    ];

    const rows = statements.map(s => [
      `"${isKh ? s.monthKh : s.monthEn}"`,
      s.totalRooms,
      s.occupiedRooms,
      `"${s.occupancyRate}"`,
      s.rentCollected.toFixed(2),
      s.electricityKwh,
      s.electricityCollected.toFixed(2),
      s.waterM3,
      s.waterCollected.toFixed(2),
      s.totalCollectedUsd.toFixed(2),
      s.totalCollectedKhr,
      `"${s.status}"`
    ]);

    // Summary row — sums of the months shown, no invented numbers.
    rows.push([
      `"${isKh ? 'សរុបរួម' : 'Total'}"`,
      statements[0]?.totalRooms ?? 0,
      statements[0]?.occupiedRooms ?? 0,
      `"${summary?.averageOccupancyRate ?? '0%'}"`,
      statements.reduce((sum, s) => sum + s.rentCollected, 0).toFixed(2),
      summary?.totalElectricityKwh ?? 0,
      statements.reduce((sum, s) => sum + s.electricityCollected, 0).toFixed(2),
      summary?.totalWaterM3 ?? 0,
      statements.reduce((sum, s) => sum + s.waterCollected, 0).toFixed(2),
      (summary?.totalRevenueCollectedUsd ?? 0).toFixed(2),
      summary?.totalRevenueCollectedKhr ?? 0,
      `"${isKh ? 'បានទូទាត់' : 'Collected'}"`
    ]);

    const reportMonth = statements[0]?.monthKey || currentBillingMonth();
    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `bontob_financial_report_${reportMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Compute breakdown percentages from current or aggregated statements
  const totalRent = statements.reduce((sum, s) => sum + s.rentCollected, 0);
  const totalElectric = statements.reduce((sum, s) => sum + s.electricityCollected, 0);
  const totalWater = statements.reduce((sum, s) => sum + s.waterCollected, 0);
  const totalGrand = totalRent + totalElectric + totalWater;
  const estimatedIprtTaxUsd = totalRent * 0.1;

  const rentPct = totalGrand > 0 ? Math.round((totalRent / totalGrand) * 100) : 0;
  const electricPct = totalGrand > 0 ? Math.round((totalElectric / totalGrand) * 100) : 0;
  const waterPct = totalGrand > 0 ? Math.round((totalWater / totalGrand) * 100) : 0;
  const otherPct = totalGrand > 0 ? Math.max(0, 100 - (rentPct + electricPct + waterPct)) : 0;

  const electricRateKhr = property?.electricRateKhr || 1000;
  const waterRateKhr = property?.waterRateKhr || 2000;
  const totalCollectedUsd = summary?.totalRevenueCollectedUsd ?? 0;
  const totalCollectedKhr = summary?.totalRevenueCollectedKhr ?? 0;
  const currentMonthUsd = summary?.currentMonthRevenueUsd ?? 0;
  const currentMonthKhr = summary?.currentMonthRevenueKhr ?? 0;
  const totalElectricityKwh = summary?.totalElectricityKwh ?? 0;
  const totalWaterM3 = summary?.totalWaterM3 ?? 0;
  const currentStatement = statements[0];
  const currentMonthLabel = currentStatement
    ? (isKh ? currentStatement.monthKh : currentStatement.monthEn)
    : '';
  const occupiedUnits = currentStatement?.occupiedRooms ?? 0;
  const totalUnits = currentStatement?.totalRooms ?? 0;
  const vacantUnits = Math.max(0, totalUnits - occupiedUnits);

  return (
    <div className="space-y-6 animate-in fade-in duration-300 w-full pb-16">
      {/* Executive Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-border/40">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              {isKh ? 'របាយការណ៍ហិរញ្ញវត្ថុ & ការស្នាក់នៅ' : 'Financial & Occupancy Reports'}
            </h1>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
              <TrendingUp className="size-3.5" />
              {isKh ? 'របាយការណ៍សង្ខេប' : 'Summary Report'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            {isKh
              ? 'ទិន្នន័យចំណូលថ្លៃបន្ទប់ ការប្រើប្រាស់ភ្លើង-ទឹក និងអត្រាស្នាក់នៅប្រចាំខែ'
              : 'Monthly rental income, electricity, water usage, and occupancy metrics'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="h-9 px-3 rounded-xl border-border/80 text-xs font-medium hover:bg-muted/50 gap-1.5"
            onClick={fetchReports}
          >
            <RefreshCcw className="size-3.5" />
            {isKh ? 'ផ្ទុកឡើងវិញ' : 'Refresh'}
          </Button>
          <Button
            variant="outline"
            className="h-9 px-4 rounded-xl border-border/80 text-xs font-medium hover:bg-muted/50 gap-1.5"
            onClick={() => handleExport('CSV')}
          >
            <Download className="size-3.5" />
            {isKh ? 'ទាញយក CSV' : 'Export CSV'}
          </Button>
          <Button
            className="h-9 px-4 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground text-xs font-semibold shadow-sm gap-1.5"
            onClick={() => window.print()}
          >
            <Printer className="size-3.5" />
            {isKh ? 'បោះពុម្ពរបាយការណ៍' : 'Print Report'}
          </Button>
        </div>
      </div>

      {/* 4 Clean Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{isKh ? 'ចំណូលសរុបប្រមូលបាន' : 'Total Revenue Collected'}</span>
            <DollarSign className="size-3.5 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 font-mono">
            ${totalCollectedUsd.toFixed(2)}
          </div>
          <div className="text-xs text-muted-foreground font-mono">
            {totalCollectedKhr.toLocaleString()} ៛ {isKh ? '(៤ ខែចុងក្រោយ)' : '(Last 4 months)'}
          </div>
        </Card>

        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{isKh ? 'ចំណូលខែនេះ' : 'Current Month Revenue'}</span>
            <Calendar className="size-3.5 text-primary" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground font-mono">
            ${currentMonthUsd.toFixed(2)}
          </div>
          <div className="text-xs text-muted-foreground font-mono">
            {currentMonthKhr.toLocaleString()} ៛ {currentMonthLabel ? `(${currentMonthLabel})` : ''}
          </div>
        </Card>

        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{isKh ? 'ភ្លើងប្រើប្រាស់សរុប' : 'Total Electricity'}</span>
            <Zap className="size-3.5 text-amber-500" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground font-mono">
            {totalElectricityKwh} <span className="text-xs font-normal text-muted-foreground">kWh</span>
          </div>
          <div className="text-xs text-muted-foreground font-mono">
            {(totalElectricityKwh * electricRateKhr).toLocaleString()} ៛ ({electricRateKhr.toLocaleString()}៛/kWh)
          </div>
        </Card>

        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{isKh ? 'ទឹកប្រើប្រាស់សរុប' : 'Total Water'}</span>
            <Droplets className="size-3.5 text-sky-500" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground font-mono">
            {totalWaterM3} <span className="text-xs font-normal text-muted-foreground">m³</span>
          </div>
          <div className="text-xs text-muted-foreground font-mono">
            {(totalWaterM3 * waterRateKhr).toLocaleString()} ៛ ({waterRateKhr.toLocaleString()}៛/m³)
          </div>
        </Card>
      </div>

      {/* Breakdown by Category */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 rounded-xl border border-border bg-card shadow-2xs lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-foreground">
                {isKh ? 'សមាសភាពចំណូលប្រចាំខែ' : 'Monthly Revenue Breakdown'}
              </h3>
              <p className="text-xs text-muted-foreground">
                {isKh ? 'ការបែងចែកចំណូលតាមប្រភពនីមួយៗ' : 'Breakdown by rental fee and utility tariffs'}
              </p>
            </div>
            <span className="text-xs font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-lg font-mono">
              {isKh ? `ពន្ធជួល 10% (ប៉ាន់ស្មាន): $${estimatedIprtTaxUsd.toFixed(2)}` : `Est. 10% IPRT: $${estimatedIprtTaxUsd.toFixed(2)}`}
            </span>
          </div>

          <div className="space-y-3 pt-2">
            <div>
              <div className="flex justify-between text-xs font-medium mb-1">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Building2 className="size-3.5 text-primary" />
                  {isKh ? 'ថ្លៃបន្ទប់ជួល' : 'Room Rent'}
                </span>
                <span className="font-bold text-foreground font-mono">${totalRent.toFixed(2)} ({rentPct}%)</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${rentPct}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium mb-1">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Zap className="size-3.5 text-amber-500" />
                  {isKh ? `ថ្លៃភ្លើង (${totalElectricityKwh} kWh)` : `Electricity (${totalElectricityKwh} kWh)`}
                </span>
                <span className="font-bold text-foreground font-mono">${totalElectric.toFixed(2)} ({electricPct}%)</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-amber-500 rounded-full transition-all" style={{ width: `${electricPct}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium mb-1">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Droplets className="size-3.5 text-sky-500" />
                  {isKh ? `ថ្លៃទឹក (${totalWaterM3} m³)` : `Water (${totalWaterM3} m³)`}
                </span>
                <span className="font-bold text-foreground font-mono">${totalWater.toFixed(2)} ({waterPct}%)</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-sky-500 rounded-full transition-all" style={{ width: `${waterPct}%` }} />
              </div>
            </div>

            {otherPct > 0 && (
              <div>
                <div className="flex justify-between text-xs font-medium mb-1">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <FileText className="size-3.5 text-muted-foreground" />
                    {isKh ? 'ថ្លៃសំរាម និងសេវាផ្សេងៗ' : 'Garbage & Service Fees'}
                  </span>
                  <span className="font-bold text-foreground font-mono">({otherPct}%)</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-muted-foreground/60 rounded-full transition-all" style={{ width: `${otherPct}%` }} />
                </div>
              </div>
            )}
          </div>
        </Card>

        <Card className="p-5 rounded-xl border border-border bg-card shadow-2xs space-y-4">
          <div>
            <h3 className="text-base font-semibold text-foreground">
              {isKh ? 'អត្រាស្នាក់នៅ' : 'Occupancy Rate'}
            </h3>
            <p className="text-xs text-muted-foreground">
              {isKh ? 'សមាមាត្របន្ទប់ជួល និងបន្ទប់ទំនេរ' : 'Ratio of rented vs vacant rooms'}
            </p>
          </div>

          <div className="flex items-center justify-center py-4">
            <div className="relative flex items-center justify-center">
              <div className="size-32 rounded-full border-8 border-primary/20 border-t-primary flex items-center justify-center">
                <div className="text-center">
                  <div className="text-3xl font-extrabold text-foreground font-mono">{summary?.averageOccupancyRate ?? '0%'}</div>
                  <div className="text-xs text-muted-foreground font-medium">
                    {isKh ? 'អត្រាមធ្យម' : 'Average Occupancy'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-center pt-2 border-t border-border/40">
            <div className="p-2 rounded-xl bg-muted/40">
              <div className="text-xs text-muted-foreground">{isKh ? 'មានអ្នកជួល' : 'Occupied'}</div>
              <div className="text-lg font-bold text-foreground">{occupiedUnits} {isKh ? 'បន្ទប់' : 'units'}</div>
            </div>
            <div className="p-2 rounded-xl bg-muted/40">
              <div className="text-xs text-muted-foreground">{isKh ? 'នៅទំនេរ' : 'Vacant'}</div>
              <div className="text-lg font-bold text-emerald-600">{vacantUnits} {isKh ? 'បន្ទប់' : 'units'}</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Accounts receivable aging */}
      <Card className="border border-border rounded-xl bg-card shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <AlertCircle className="size-4 text-rose-500" />
              {isKh ? 'អាយុកាលប្រាក់ជំពាក់ (Aging)' : 'Arrears Aging'}
            </h3>
            <p className="text-xs text-muted-foreground">
              {isKh
                ? 'វិក្កយបត្រដែលនៅខ្វះ បែងចែកតាមចំនួនថ្ងៃហួសកំណត់'
                : 'Every unpaid invoice, bucketed by how long it has been overdue'}
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted-foreground">{isKh ? 'សរុបនៅខ្វះ' : 'Total outstanding'}</div>
            <div className="text-lg font-bold font-mono text-rose-600 dark:text-rose-400">
              ${Number(aging?.totals?.outstandingUsd ?? 0).toFixed(2)}
            </div>
            <div className="text-xs text-muted-foreground font-mono">
              {isKh ? 'ហួសកំណត់' : 'Overdue'} ${Number(aging?.totals?.overdueUsd ?? 0).toFixed(2)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 divide-x divide-border/40 border-b border-border/40">
          {([
            { key: 'current', label: isKh ? 'មិនទាន់ដល់កំណត់' : 'Current' },
            { key: '1-30', label: '1–30' },
            { key: '31-60', label: '31–60' },
            { key: '61-90', label: '61–90' },
            { key: '90+', label: '90+' },
          ] as const).map((bucket) => {
            const value = aging?.buckets?.[bucket.key];
            return (
              <div key={bucket.key} className="p-3">
                <div className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="size-3" /> {bucket.label}
                </div>
                <div className="text-sm font-bold font-mono text-foreground mt-0.5">
                  ${Number(value?.totalUsd ?? 0).toFixed(2)}
                </div>
                <div className="text-xs text-muted-foreground">
                  {Number(value?.count ?? 0)} {isKh ? 'វិក្កយបត្រ' : 'invoices'}
                </div>
              </div>
            );
          })}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-border/60 bg-muted/30 text-micro uppercase tracking-wider text-muted-foreground">
                <th className="py-2.5 px-4">{isKh ? 'បន្ទប់' : 'Room'}</th>
                <th className="py-2.5 px-4">{isKh ? 'អ្នកជួល' : 'Tenant'}</th>
                <th className="py-2.5 px-4">{isKh ? 'ខែ' : 'Month'}</th>
                <th className="py-2.5 px-4">{isKh ? 'កាលកំណត់' : 'Due'}</th>
                <th className="py-2.5 px-4 text-center">{isKh ? 'ថ្ងៃយឺត' : 'Days late'}</th>
                <th className="py-2.5 px-4 text-right">{isKh ? 'នៅខ្វះ' : 'Balance'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {(aging?.rows ?? []).length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-sm text-muted-foreground">
                    {isKh ? 'គ្មានប្រាក់ជំពាក់ — អ្វីៗគឺល្អ' : 'Nothing outstanding — everything is settled'}
                  </td>
                </tr>
              )}
              {(aging?.rows ?? []).map((row) => (
                <tr key={row.invoiceId} className="hover:bg-muted/20 transition-colors">
                  <td className="py-2.5 px-4 font-mono font-semibold text-foreground">{row.roomNumber}</td>
                  <td className="py-2.5 px-4">
                    <div className="text-xs font-medium text-foreground">{row.tenantName}</div>
                    <div className="text-xs text-muted-foreground font-mono">{row.tenantPhone ?? '—'}</div>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs text-muted-foreground">{row.monthYear}</td>
                  <td className="py-2.5 px-4 font-mono text-xs text-muted-foreground">{row.dueDate}</td>
                  <td className="py-2.5 px-4 text-center">
                    <Badge
                      className={cn(
                        "text-xs font-medium border-none",
                        row.bucket === 'current'
                          ? "bg-muted text-muted-foreground"
                          : row.bucket === '1-30'
                            ? "bg-amber-500/10 text-amber-600"
                            : "bg-rose-500/10 text-rose-600"
                      )}
                    >
                      {row.daysPastDue}
                    </Badge>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold text-foreground">
                    ${Number(row.balanceUsd).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Historical Monthly Statements */}
      <Card className="border border-border rounded-xl bg-card shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              {isKh ? 'កំណត់ត្រាចំណូលប្រចាំខែ' : 'Monthly Statements History'}
            </h3>
            <p className="text-xs text-muted-foreground">
              {isKh ? 'ប្រវត្តិនៃការចេញវិក្កយបត្រ និងការប្រមូលប្រាក់' : 'Billing history and collection ledger'}
            </p>
          </div>
          <Badge variant="outline" className="text-xs font-normal">
            {isKh ? '៤ ខែចុងក្រោយ' : 'Last 4 Months'}
          </Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground">
                <th className="py-3 px-4">{isKh ? 'ខែ / ឆ្នាំ' : 'Month / Year'}</th>
                <th className="py-3 px-4">{isKh ? 'អត្រាស្នាក់នៅ' : 'Occupancy'}</th>
                <th className="py-3 px-4">{isKh ? 'ថ្លៃបន្ទប់ ($)' : 'Rent ($)'}</th>
                <th className="py-3 px-4">{isKh ? 'ភ្លើង (kWh)' : 'Electricity'}</th>
                <th className="py-3 px-4">{isKh ? 'ទឹក (m³)' : 'Water'}</th>
                <th className="py-3 px-4 text-right">{isKh ? 'សរុបជាដុល្លារ ($)' : 'Total (USD)'}</th>
                <th className="py-3 px-4 text-right">{isKh ? 'សរុបជារៀល (៛)' : 'Total (KHR)'}</th>
                <th className="py-3 px-4 text-center">{isKh ? 'ស្ថានភាព' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {statements.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center text-sm text-muted-foreground">
                    {loading
                      ? (isKh ? 'កំពុងផ្ទុករបាយការណ៍...' : 'Loading reports...')
                      : (isKh ? 'មិនទាន់មានទិន្នន័យវិក្កយបត្រសម្រាប់ខែនេះទេ' : 'No invoice data for these months yet')}
                  </td>
                </tr>
              )}
              {statements.map((s, idx) => (
                <tr key={idx} className="hover:bg-muted/20 transition-colors">
                  <td className="py-3 px-4 font-medium text-foreground">{isKh ? s.monthKh : s.monthEn}</td>
                  <td className="py-3 px-4 text-muted-foreground">
                    <span className="font-medium text-foreground">{s.occupiedRooms}/{s.totalRooms}</span> ({s.occupancyRate})
                  </td>
                  <td className="py-3 px-4 font-mono font-medium">${s.rentCollected.toFixed(2)}</td>
                  <td className="py-3 px-4 font-mono text-muted-foreground">{s.electricityKwh} kWh</td>
                  <td className="py-3 px-4 font-mono text-muted-foreground">{s.waterM3} m³</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-foreground">${s.totalCollectedUsd.toFixed(2)}</td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-muted-foreground">{s.totalCollectedKhr.toLocaleString()} ៛</td>
                  <td className="py-3 px-4 text-center">
                    <Badge
                      className={cn(
                        "text-xs font-medium border-none",
                        s.status === 'Current'
                          ? "bg-primary/10 text-primary"
                          : "bg-emerald-500/10 text-emerald-600"
                      )}
                    >
                      {s.status === 'Current' ? (isKh ? 'ខែកំពុងដំណើរការ' : 'Active Month') : (isKh ? 'បានបញ្ចប់' : 'Closed')}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

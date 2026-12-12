'use client';

import React, { useMemo, useState } from 'react';
import { Building2, Phone, Send, Zap, Receipt, CheckCircle2, Wrench, Plus, Home, Clock, Printer, Loader2, Trash2, AlertTriangle, CalendarClock, ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/language-context';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import { LanguageToggle } from '@/components/layout/language-toggle';
import { ThemeToggle } from '@/components/dashboard/theme-toggle';

export interface PortalInvoice {
  id: string;
  invoiceNumber: string;
  month: string;
  roomRentUsd: number;
  electricCostKhr: number;
  waterCostKhr: number;
  garbageCostKhr: number;
  totalUsd: number;
  totalKhr: number;
  status: 'paid' | 'partial' | 'unpaid' | 'overdue';
  paidAt: string | null;
  paidAmountUsd: number;
  balanceUsd: number;
  previousBalanceUsd: number;
}

export interface PortalMeter {
  month: string;
  electricOld: number;
  electricNew: number;
  waterOld: number;
  waterNew: number;
}

export interface PortalTicket {
  id: string;
  category: string;
  description: string;
  priority: string;
  status: string;
  reportedAt: string;
  actualCost: number;
  technicianName: string | null;
  technicianPhone: string | null;
}

export interface PortalData {
  property: {
    id: string;
    name: string;
    address: string;
    phone: string | null;
    abaAccountName: string | null;
    abaAccountNumber: string | null;
    exchangeRate: number;
    electricRateKhr: number;
    waterRateKhr: number;
    billingDay: number;
  };
  room: { id: string; number: string; floor: number; type: string; rentUsd: number };
  tenant: {
    name: string;
    phone: string | null;
    telegram: string | null;
    startDate: string | null;
    leaseEnd: string | null;
    depositUsd: number;
  } | null;
  invoices: PortalInvoice[];
  meters: PortalMeter[];
  tickets: PortalTicket[];
  token: string;
}

const CATEGORY_LABELS: Record<string, { en: string; km: string }> = {
  plumbing: { en: 'Plumbing', km: 'ប្រព័ន្ធទឹក' },
  electrical: { en: 'Electrical', km: 'ប្រព័ន្ធភ្លើង' },
  ac: { en: 'Air conditioning', km: 'ម៉ាស៊ីនត្រជាក់' },
  lock_key: { en: 'Doors & locks', km: 'ទ្វារ និងសោ' },
  general: { en: 'General', km: 'ទូទៅ' },
};

function monthLabel(month: string, isKh: boolean) {
  const [year, m] = month.split('-').map(Number);
  if (!year || !m) return month;
  return new Date(year, m - 1, 1).toLocaleDateString(isKh ? 'km-KH' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });
}

function statusBadge(status: PortalInvoice['status'], isKh: boolean) {
  if (status === 'paid')
    return { label: isKh ? 'បានទូទាត់' : 'Paid', cls: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30' };
  if (status === 'partial')
    return { label: isKh ? 'បង់មួយផ្នែក' : 'Part paid', cls: 'bg-blue-500/10 text-blue-600 border-blue-500/30' };
  if (status === 'overdue')
    return { label: isKh ? 'ហួសកំណត់' : 'Overdue', cls: 'bg-rose-500/10 text-rose-600 border-rose-500/30' };
  return { label: isKh ? 'រង់ចាំបង់' : 'Unpaid', cls: 'bg-amber-500/10 text-amber-600 border-amber-500/30' };
}

export function TenantPortalView({ data }: { data: PortalData }) {
  const { language } = useLanguage();
  const isKh = language === 'kh';

  const [selectedMonth, setSelectedMonth] = useState<string>(data.invoices[0]?.month ?? '');
  const [tickets, setTickets] = useState<PortalTicket[]>(data.tickets);
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState('plumbing');
  const [priority, setPriority] = useState('medium');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const invoice = useMemo(
    () => data.invoices.find(i => i.month === selectedMonth) ?? data.invoices[0] ?? null,
    [data.invoices, selectedMonth]
  );

  const meter = useMemo(
    () => data.meters.find(m => m.month === (invoice?.month ?? '')) ?? null,
    [data.meters, invoice]
  );

  const outstanding = useMemo(
    () => data.invoices.reduce((sum, i) => sum + (i.status === 'paid' ? 0 : i.balanceUsd), 0),
    [data.invoices]
  );

  const electricUsed = meter ? Math.max(0, meter.electricNew - meter.electricOld) : 0;
  const waterUsed = meter ? Math.max(0, meter.waterNew - meter.waterOld) : 0;

  const submitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (description.trim().length < 5) {
      setError(isKh ? 'សូមពិពណ៌នាបញ្ហាបន្តិចបន្តួច' : 'Please describe the problem.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/portal/maintenance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: data.property.id,
          roomId: data.room.id,
          token: data.token,
          category,
          priority,
          description,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.success) {
        setError(payload?.error || 'Could not send the request.');
        return;
      }
      const r = payload.request;
      setTickets(prev => [
        {
          id: r.id,
          category: r.issue_category,
          description: r.description,
          priority: r.priority,
          status: r.status,
          reportedAt: r.reported_at,
          actualCost: 0,
          technicianName: null,
          technicianPhone: null,
        },
        ...prev,
      ]);
      setDescription('');
      setOpen(false);
      setSent(true);
      setTimeout(() => setSent(false), 5000);
    } catch {
      setError(isKh ? 'បញ្ហាបណ្តាញ សូមព្យាយាមម្តងទៀត' : 'Network error, please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted/20 text-foreground">
      <header className="sticky top-0 z-40 w-full h-16 bg-card border-b border-border px-4 sm:px-6 flex items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-9 rounded-xl bg-primary text-primary-foreground font-bold flex items-center justify-center shrink-0">
            <Building2 className="size-4.5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold tracking-tight leading-tight truncate">{data.property.name}</h1>
            <p className="text-xs text-muted-foreground leading-none">
              {isKh ? 'ផតថលអ្នកជួលបន្ទប់' : 'Tenant Portal'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-5">
        {/* Resident header */}
        <div className="p-4 sm:p-5 rounded-2xl bg-card border border-border flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="size-14 rounded-2xl bg-primary text-primary-foreground font-bold flex items-center justify-center text-lg shadow-sm font-mono shrink-0">
              {data.room.number}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold truncate">
                  {data.tenant
                    ? (isKh ? `សួស្តី, ${data.tenant.name}` : `Welcome, ${data.tenant.name}`)
                    : (isKh ? `បន្ទប់ ${data.room.number}` : `Room ${data.room.number}`)}
                </h2>
                <Badge variant="outline" className="text-xs font-semibold bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                  {data.tenant ? (isKh ? 'កិច្ចសន្យាសកម្ម' : 'Active lease') : (isKh ? 'គ្មានអ្នកជួល' : 'Vacant')}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span>E{Math.max(0, (Number(data.room.floor) || 1) - 1)}</span>
                <span>•</span>
                <span>
                  {isKh
                    ? ({ Fan: 'បន្ទប់កង្ហារ', 'Air-Con': 'ម៉ាស៊ីនត្រជាក់', Mezzanine: 'ឡៅតឿ', Studio: 'ស្ទូឌីយោ' }[data.room.type] || data.room.type)
                    : data.room.type}
                </span>
                {data.property.address && (<><span>•</span><span className="truncate">{data.property.address}</span></>)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 print:hidden">
            {data.property.phone && (
              <a
                href={`https://t.me/+${data.property.phone.replace(/\s+/g, '').replace(/^0/, '855')}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 border border-sky-500/20"
              >
                <Send className="size-3.5" /> {isKh ? 'ទាក់ទងម្ចាស់ផ្ទះ' : 'Landlord Telegram'}
              </a>
            )}
            {data.property.phone && (
              <a href={`tel:${data.property.phone}`}
                 className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-muted hover:bg-muted/80 border border-border">
                <Phone className="size-3.5" /> {data.property.phone}
              </a>
            )}
          </div>
        </div>

        {sent && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 flex items-center gap-2 text-xs">
            <CheckCircle2 className="size-4 shrink-0" />
            {isKh ? 'សំណើជួសជុលត្រូវបានផ្ញើទៅម្ចាស់ផ្ទះរួចរាល់។' : 'Your maintenance request has been sent to the landlord.'}
          </div>
        )}

        {outstanding > 0 && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 flex items-center justify-between gap-3 text-xs">
            <span className="flex items-center gap-2">
              <AlertTriangle className="size-4 shrink-0" />
              {isKh ? 'អ្នកមានប្រាក់ត្រូវទូទាត់នៅសល់' : 'You have an outstanding balance'}
            </span>
            <span className="font-mono font-bold">${outstanding.toFixed(2)}</span>
          </div>
        )}

        {/* KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="p-4 rounded-xl border border-border bg-card flex flex-col justify-between min-h-[100px]">
            <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              <span>{isKh ? 'ត្រូវបង់សរុប' : 'Outstanding'}</span>
              <Receipt className="size-3.5 text-primary" />
            </div>
            <div className="text-xl font-bold font-mono">${outstanding.toFixed(2)}</div>
          </Card>
          <Card className="p-4 rounded-xl border border-border bg-card flex flex-col justify-between min-h-[100px]">
            <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              <span>{isKh ? 'វិក្កយបត្រខែនេះ' : 'Latest bill'}</span>
              <CalendarClock className="size-3.5 text-amber-500" />
            </div>
            <div className="text-xl font-bold font-mono">
              ${invoice ? invoice.totalUsd.toFixed(2) : '0.00'}
            </div>
            <div className="text-xs font-mono text-muted-foreground">
              {invoice ? monthLabel(invoice.month, isKh) : (isKh ? 'មិនទាន់មាន' : 'No invoice yet')}
            </div>
          </Card>
          <Card className="p-4 rounded-xl border border-border bg-card flex flex-col justify-between min-h-[100px]">
            <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              <span>{isKh ? 'ភ្លើង និងទឹក' : 'Utilities'}</span>
              <Zap className="size-3.5 text-amber-500" />
            </div>
            <div className="text-xl font-bold font-mono">
              {electricUsed} <span className="text-xs font-normal text-muted-foreground">kWh</span>
            </div>
            <div className="text-xs font-mono text-muted-foreground">{waterUsed} m³</div>
          </Card>
          <Card className="p-4 rounded-xl border border-border bg-card flex flex-col justify-between min-h-[100px]">
            <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              <span>{isKh ? 'ប្រាក់កក់' : 'Deposit'}</span>
              <ShieldCheck className="size-3.5 text-emerald-600" />
            </div>
            <div className="text-xl font-bold font-mono">${(data.tenant?.depositUsd ?? 0).toFixed(2)}</div>
            <div className="text-xs font-mono text-muted-foreground">
              {data.tenant?.leaseEnd
                ? (isKh ? `ផុតកំណត់ ${data.tenant.leaseEnd}` : `Lease ends ${data.tenant.leaseEnd}`)
                : (isKh ? 'គ្មានកាលកំណត់' : 'Open-ended')}
            </div>
          </Card>
        </div>

        {/* Invoice */}
        <Card className="p-5 rounded-2xl border border-border bg-card space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/60">
            <div className="flex items-center gap-2">
              <Receipt className="size-4.5 text-primary" />
              <h3 className="font-bold text-base">
                {invoice ? `${monthLabel(invoice.month, isKh)} ${isKh ? 'វិក្កយបត្រ' : 'invoice'}` : (isKh ? 'វិក្កយបត្រ' : 'Invoice')}
              </h3>
              {invoice && (
                <span className="font-mono text-xs text-muted-foreground">{invoice.invoiceNumber}</span>
              )}
            </div>
            <div className="flex items-center gap-2 print:hidden">
              {data.invoices.length > 1 && (
                <select
                  value={selectedMonth}
                  onChange={e => setSelectedMonth(e.target.value)}
                  className="h-9 rounded-lg border border-border bg-background px-2 text-xs"
                >
                  {data.invoices.map(i => (
                    <option key={i.id} value={i.month}>{monthLabel(i.month, isKh)}</option>
                  ))}
                </select>
              )}
              <Button size="sm" variant="outline" className="h-9 text-xs gap-1.5" onClick={() => window.print()}>
                <Printer className="size-3.5" /> {isKh ? 'បោះពុម្ព' : 'Print'}
              </Button>
            </div>
          </div>

          {!invoice ? (
            <p className="text-xs text-muted-foreground py-6 text-center">
              {isKh ? 'មិនទាន់មានវិក្កយបត្រសម្រាប់បន្ទប់នេះទេ។' : 'No invoice has been issued for this room yet.'}
            </p>
          ) : (
            <>
              <div className="rounded-xl border border-border/80 overflow-hidden text-xs">
                <table className="w-full">
                  <thead className="bg-muted/40 border-b border-border text-muted-foreground">
                    <tr>
                      <th className="py-2.5 px-3.5 text-left">{isKh ? 'មុខទំនិញ' : 'Item'}</th>
                      <th className="py-2.5 px-3 text-center">{isKh ? 'បរិមាណ' : 'Usage'}</th>
                      <th className="py-2.5 px-3 text-right">USD</th>
                      <th className="py-2.5 px-3.5 text-right">KHR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40 font-mono">
                    <tr>
                      <td className="py-2.5 px-3.5 font-sans font-medium">{isKh ? 'ថ្លៃឈ្នួលបន្ទប់' : 'Room rent'}</td>
                      <td className="py-2.5 px-3 text-center">1 {isKh ? 'ខែ' : 'mo'}</td>
                      <td className="py-2.5 px-3 text-right font-semibold">${invoice.roomRentUsd.toFixed(2)}</td>
                      <td className="py-2.5 px-3.5 text-right">{Math.round(invoice.roomRentUsd * data.property.exchangeRate).toLocaleString()} ៛</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3.5 font-sans">
                        <div className="font-medium">{isKh ? 'អគ្គិសនី' : 'Electricity'}</div>
                        {meter && (
                          <div className="text-xs text-muted-foreground font-mono">
                            {meter.electricOld} → {meter.electricNew} = {electricUsed} kWh
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">{electricUsed} kWh</td>
                      <td className="py-2.5 px-3 text-right">${(invoice.electricCostKhr / data.property.exchangeRate).toFixed(2)}</td>
                      <td className="py-2.5 px-3.5 text-right">{Math.round(invoice.electricCostKhr).toLocaleString()} ៛</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3.5 font-sans">
                        <div className="font-medium">{isKh ? 'ទឹកស្អាត' : 'Water'}</div>
                        {meter && (
                          <div className="text-xs text-muted-foreground font-mono">
                            {meter.waterOld} → {meter.waterNew} = {waterUsed} m³
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">{waterUsed} m³</td>
                      <td className="py-2.5 px-3 text-right">${(invoice.waterCostKhr / data.property.exchangeRate).toFixed(2)}</td>
                      <td className="py-2.5 px-3.5 text-right">{Math.round(invoice.waterCostKhr).toLocaleString()} ៛</td>
                    </tr>
                    {invoice.garbageCostKhr > 0 && (
                      <tr>
                        <td className="py-2.5 px-3.5 font-sans font-medium">{isKh ? 'សេវាសំរាម' : 'Garbage'}</td>
                        <td className="py-2.5 px-3 text-center">1</td>
                        <td className="py-2.5 px-3 text-right">${(invoice.garbageCostKhr / data.property.exchangeRate).toFixed(2)}</td>
                        <td className="py-2.5 px-3.5 text-right">{Math.round(invoice.garbageCostKhr).toLocaleString()} ៛</td>
                      </tr>
                    )}
                    {invoice.previousBalanceUsd > 0 && (
                      <tr>
                        <td className="py-2.5 px-3.5 font-sans font-medium">{isKh ? 'ប្រាក់សល់ពីខែមុន' : 'Previous balance'}</td>
                        <td className="py-2.5 px-3 text-center">—</td>
                        <td className="py-2.5 px-3 text-right">${invoice.previousBalanceUsd.toFixed(2)}</td>
                        <td className="py-2.5 px-3.5 text-right">—</td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot className="border-t border-border bg-muted/20 font-mono font-bold text-xs">
                    <tr>
                      <td colSpan={2} className="py-3 px-3.5 font-sans text-sm">
                        {invoice.paidAmountUsd > 0
                          ? (isKh ? 'នៅសល់ត្រូវបង់' : 'Balance due')
                          : (isKh ? 'សរុបត្រូវបង់' : 'Total due')}
                      </td>
                      <td className="py-3 px-3 text-right text-sm">${invoice.balanceUsd.toFixed(2)}</td>
                      <td className="py-3 px-3.5 text-right text-sm">
                        {Math.round(invoice.balanceUsd * data.property.exchangeRate).toLocaleString()} ៛
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="outline" className={cn('font-bold', statusBadge(invoice.status, isKh).cls)}>
                  {statusBadge(invoice.status, isKh).label}
                </Badge>
                <span className="text-muted-foreground">
                  {isKh
                    ? `កាលកំណត់៖ ថ្ងៃទី ${data.property.billingDay} នៃខែ`
                    : `Due: day ${data.property.billingDay} of the month`}
                </span>
                {invoice.paidAmountUsd > 0 && (
                  <span className="text-muted-foreground font-mono">
                    {isKh ? 'បានបង់' : 'Paid'} ${invoice.paidAmountUsd.toFixed(2)}
                    {invoice.paidAt ? ` • ${new Date(invoice.paidAt).toLocaleDateString('en-GB')}` : ''}
                  </span>
                )}
              </div>
            </>
          )}

          {data.property.abaAccountNumber && (
            <div className="p-4 rounded-xl border border-border bg-muted/20 flex flex-col sm:flex-row items-center gap-5">
              <div className="w-36 h-40 rounded-xl bg-white p-2.5 border border-rose-500/20 shadow-sm flex flex-col items-center justify-between shrink-0">
                <div className="w-full bg-[#E1251B] text-white text-micro font-black tracking-widest text-center py-0.5 rounded-sm">KHQR</div>
                {/* eslint-disable-next-line @next/next/no-img-element -- QR codes must be pixel-exact; the image optimizer can resize them out of scannability. */}
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(`ABA:${data.property.abaAccountNumber}`)}`}
                  alt="ABA payment QR"
                  className="size-24 object-contain"
                />
                <div className="text-[8px] font-mono text-slate-500">BAKONG • ABA</div>
              </div>
              <div className="flex-1 space-y-2 text-xs text-center sm:text-left">
                <div className="text-muted-foreground text-xs">
                  {isKh ? 'ស្កេន ឬផ្ទេរទៅគណនីម្ចាស់ផ្ទះ' : 'Pay to the landlord account'}
                </div>
                <div className="font-bold text-sm font-mono">{data.property.abaAccountName || data.property.name}</div>
                <div className="font-mono text-primary font-bold text-xs">ABA: {data.property.abaAccountNumber}</div>
                <p className="text-xs text-muted-foreground">
                  {isKh
                    ? 'បន្ទាប់ពីផ្ទេរប្រាក់ សូមផ្ញើរូបភាពបង្កាន់ដៃទៅម្ចាស់ផ្ទះ។ វិក្កយបត្រនឹងបង្ហាញថាបានបង់នៅពេលម្ចាស់ផ្ទះបញ្ជាក់។'
                    : 'After paying, send the receipt to your landlord. The invoice shows as paid once they confirm it.'}
                </p>
              </div>
            </div>
          )}
        </Card>

        {/* Maintenance */}
        <Card className="p-5 rounded-2xl border border-border bg-card space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border/60">
            <div className="flex items-center gap-2">
              <Wrench className="size-4.5 text-primary" />
              <h3 className="font-bold text-base">{isKh ? 'សំណើជួសជុល' : 'Maintenance requests'}</h3>
            </div>
            <Button size="sm" className="h-9 rounded-xl px-3 text-xs gap-1.5 print:hidden" onClick={() => setOpen(true)}>
              <Plus className="size-3.5" /> {isKh ? 'រាយការណ៍បញ្ហា' : 'Report issue'}
            </Button>
          </div>

          {tickets.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6">
              {isKh ? 'មិនទាន់មានសំណើជួសជុលទេ។' : 'No maintenance requests yet.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {tickets.map(t => {
                const done = t.status === 'completed' || t.status === 'resolved';
                const inProgress = t.status === 'in_progress';
                return (
                  <div key={t.id} className="p-3 rounded-xl border border-border/80 bg-muted/20 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="text-xs bg-background px-2 py-0.5">
                          {CATEGORY_LABELS[t.category]?.[isKh ? 'km' : 'en'] ?? t.category}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {new Date(t.reportedAt).toLocaleDateString('en-GB')}
                        </span>
                      </div>
                      <p className="font-medium leading-relaxed break-words">{t.description}</p>
                      {t.technicianName && (
                        <div className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                          {isKh ? 'ជាង' : 'Technician'}: {t.technicianName}
                          {t.technicianPhone ? ` (${t.technicianPhone})` : ''}
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 text-right space-y-1">
                      <Badge
                        className={cn(
                          'text-xs font-semibold border px-2 py-0.5',
                          done
                            ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                            : inProgress
                            ? 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                            : 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                        )}
                      >
                        {done ? (isKh ? 'រួចរាល់' : 'Resolved')
                          : inProgress ? (isKh ? 'កំពុងធ្វើ' : 'In progress')
                          : (isKh ? 'រង់ចាំ' : 'Pending')}
                      </Badge>
                      {done && t.actualCost > 0 && (
                        <div className="text-xs font-mono text-muted-foreground">${t.actualCost.toFixed(2)}</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* History */}
        {data.invoices.length > 0 && (
          <Card className="p-5 rounded-2xl border border-border bg-card space-y-3">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Clock className="size-4 text-primary" /> {isKh ? 'ប្រវត្តិវិក្កយបត្រ' : 'Billing history'}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="text-muted-foreground border-b border-border/60">
                  <tr>
                    <th className="py-2 text-left font-medium">{isKh ? 'ខែ' : 'Month'}</th>
                    <th className="py-2 text-right font-medium">{isKh ? 'សរុប' : 'Total'}</th>
                    <th className="py-2 text-right font-medium">{isKh ? 'នៅសល់' : 'Balance'}</th>
                    <th className="py-2 text-right font-medium">{isKh ? 'ស្ថានភាព' : 'Status'}</th>
                    <th className="py-2 text-right font-medium print:hidden" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {data.invoices.map(i => {
                    const badge = statusBadge(i.status, isKh);
                    return (
                      <tr key={i.id}>
                        <td className="py-2 font-medium">{monthLabel(i.month, isKh)}</td>
                        <td className="py-2 text-right font-mono">${i.totalUsd.toFixed(2)}</td>
                        <td className="py-2 text-right font-mono">${i.balanceUsd.toFixed(2)}</td>
                        <td className="py-2 text-right">
                          <span className={cn('px-2 py-0.5 rounded-md border text-xs font-semibold', badge.cls)}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-2 text-right print:hidden">
                          <button
                            className="text-primary text-xs hover:underline"
                            onClick={() => setSelectedMonth(i.month)}
                          >
                            {isKh ? 'មើល' : 'View'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card className="p-4 rounded-xl border border-border bg-card space-y-2">
            <h4 className="font-bold text-xs uppercase text-muted-foreground flex items-center gap-1.5">
              <Home className="size-3.5 text-primary" /> {isKh ? 'ព័ត៌មានកិច្ចសន្យា' : 'Lease'}
            </h4>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between border-b border-border/40 py-1">
                <span className="text-muted-foreground">{isKh ? 'ថ្លៃបន្ទប់' : 'Rent'}</span>
                <span className="font-mono font-bold">${data.room.rentUsd.toFixed(2)}/mo</span>
              </div>
              <div className="flex justify-between border-b border-border/40 py-1">
                <span className="text-muted-foreground">{isKh ? 'ចាប់ផ្តើម' : 'Started'}</span>
                <span className="font-mono">{data.tenant?.startDate || '—'}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted-foreground">{isKh ? 'បញ្ចប់' : 'Ends'}</span>
                <span className="font-mono">{data.tenant?.leaseEnd || '—'}</span>
              </div>
            </div>
          </Card>
          <Card className="p-4 rounded-xl border border-border bg-card space-y-2">
            <h4 className="font-bold text-xs uppercase text-muted-foreground flex items-center gap-1.5">
              <Trash2 className="size-3.5 text-emerald-600" /> {isKh ? 'អត្រាគិតថ្លៃ' : 'Applied rates'}
            </h4>
            <div className="space-y-1.5 text-xs font-mono">
              <div className="flex justify-between border-b border-border/40 py-1">
                <span className="text-muted-foreground font-sans">{isKh ? 'ភ្លើង' : 'Electricity'}</span>
                <span>{data.property.electricRateKhr.toLocaleString()} ៛/kWh</span>
              </div>
              <div className="flex justify-between border-b border-border/40 py-1">
                <span className="text-muted-foreground font-sans">{isKh ? 'ទឹក' : 'Water'}</span>
                <span>{data.property.waterRateKhr.toLocaleString()} ៛/m³</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted-foreground font-sans">{isKh ? 'អត្រាប្តូរប្រាក់' : 'Exchange rate'}</span>
                <span>{data.property.exchangeRate.toLocaleString()} ៛/$</span>
              </div>
            </div>
          </Card>
        </div>

        <footer className="text-center py-8 text-xs text-muted-foreground">
          <p>{data.property.name} • {isKh ? 'ផតថលអ្នកជួល BONTOB' : 'BONTOB tenant portal'}</p>
        </footer>
      </main>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md p-6 rounded-2xl bg-card border-border shadow-2xl">
          <form onSubmit={submitTicket} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-bold">
                {isKh ? `រាយការណ៍បញ្ហា (បន្ទប់ ${data.room.number})` : `Report an issue (Room ${data.room.number})`}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {isKh ? 'ម្ចាស់ផ្ទះនឹងទទួលបានសំណើនេះភ្លាមៗ។' : 'Your landlord receives this request immediately.'}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">{isKh ? 'ប្រភេទបញ្ហា' : 'Category'}</label>
                <select value={category} onChange={e => setCategory(e.target.value)}
                        className="w-full h-9 rounded-xl border border-border bg-background px-3 text-xs">
                  {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>{label[isKh ? 'km' : 'en']}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">{isKh ? 'អាទិភាព' : 'Priority'}</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'low', label: isKh ? 'ទាប' : 'Low' },
                    { id: 'medium', label: isKh ? 'មធ្យម' : 'Medium' },
                    { id: 'high', label: isKh ? 'បន្ទាន់' : 'Urgent' },
                  ].map(p => (
                    <button type="button" key={p.id} onClick={() => setPriority(p.id)}
                            className={cn('py-1.5 rounded-lg border text-xs font-semibold',
                              priority === p.id ? 'bg-primary text-primary-foreground border-primary'
                                : 'bg-background text-muted-foreground border-border hover:bg-muted')}>
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="font-semibold block mb-1">{isKh ? 'បរិយាយ' : 'Description'}</label>
                <textarea required rows={3} value={description} onChange={e => setDescription(e.target.value)}
                          placeholder={isKh ? 'ឧ. ក្បាលរ៉ូប៊ីណេទឹកធ្លាយ...' : 'e.g. The sink pipe is leaking...'}
                          className="w-full rounded-xl border border-border bg-background p-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring" />
              </div>
              {error && <p className="text-rose-600 font-medium">{error}</p>}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} className="rounded-xl h-9 text-xs">
                {isKh ? 'បោះបង់' : 'Cancel'}
              </Button>
              <Button type="submit" disabled={submitting} className="rounded-xl h-9 text-xs font-semibold">
                {submitting ? <Loader2 className="size-3.5 animate-spin" /> : (isKh ? 'បញ្ជូន' : 'Submit')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

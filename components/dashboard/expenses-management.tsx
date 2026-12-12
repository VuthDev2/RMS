'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { currentBillingMonth, recentBillingMonths } from '@/lib/billing';
import { Receipt, Plus, DollarSign, TrendingDown, TrendingUp, Zap, Droplets, Wrench, Trash2, Calendar, Building2, Search, CheckCircle2, FileText, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { printReport } from '@/lib/billing/print-report';
import { useLanguage } from '@/contexts/language-context';
import { useConfirm } from '@/contexts/confirm-context';
import { LoadingStatus } from '@/components/system/loading-status';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

interface ExpenseRecord {
  id: string;
  property_id: string;
  room_id: string | null;
  room_number: string | null;
  category: string;
  description: string;
  amount_usd: string;
  amount_khr: string;
  expense_date: string;
  payment_method: string;
  receipt_path: string | null;
  created_at: string;
}

interface ExpenseSummary {
  totalUsd: number;
  totalKhr: number;
  collectedRevenueUsd: number;
  collectedRevenueKhr: number;
  netCashFlowUsd: number;
  netCashFlowKhr: number;
  categoryTotals: Record<string, { usd: number; khr: number; count: number }>;
  count: number;
}

export function ExpensesManagement() {
  const { t, language } = useLanguage();
  const confirm = useConfirm();
  const isKh = language === 'kh';

  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [summary, setSummary] = useState<ExpenseSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(currentBillingMonth());
  const [exchangeRate, setExchangeRate] = useState(4100);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Add Expense Dialog
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formCategory, setFormCategory] = useState('edc_master');
  const [formRoomId, setFormRoomId] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formAmountUsd, setFormAmountUsd] = useState('');
  const [formExpenseDate, setFormExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formPaymentMethod, setFormPaymentMethod] = useState('aba');
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Available Rooms for Room-specific expenses
  const [rooms, setRooms] = useState<{ id: string; room_number: string }[]>([]);

  const fetchExpenses = useCallback(() => {
    fetch(`/api/expenses?month=${month}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setExpenses(data.expenses || []);
          setSummary(data.summary || null);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [month]);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  useEffect(() => {
    fetch('/api/rooms')
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.rooms)) {
          setRooms(data.rooms.map((r: { id: string; room_number: string }) => ({ id: r.id, room_number: r.room_number })));
          if (data.property?.exchangeRate) {
            setExchangeRate(data.property.exchangeRate);
          }
        }
      })
      .catch(console.error);
  }, []);

  const handleDeleteExpense = async (id: string, desc: string) => {
    const confirmMsg = isKh
      ? `តើអ្នកពិតជាចង់លុបការចំណាយ "${desc}" មែនទេ?`
      : `Are you sure you want to delete expense "${desc}"?`;
    const ok = await confirm({
      title: isKh ? 'លុបការចំណាយ?' : 'Delete this expense?',
      message: confirmMsg,
      confirmLabel: isKh ? 'លុប' : 'Delete',
      destructive: true,
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/expenses/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setLoading(true);
        fetchExpenses();
        toast.success(isKh ? 'បានលុបការចំណាយ' : 'Expense deleted');
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || (isKh ? 'មិនអាចលុបការចំណាយបានទេ' : 'Could not delete the expense'));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormSubmitting(true);
    try {
      const payload = {
        category: formCategory,
        roomId: formRoomId || null,
        description: formDescription,
        amountUsd: parseFloat(formAmountUsd),
        expenseDate: formExpenseDate,
        paymentMethod: formPaymentMethod,
      };

      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setIsAddOpen(false);
        setFormDescription('');
        setFormAmountUsd('');
        setFormRoomId('');
        setLoading(true);
        fetchExpenses();
        toast.success(isKh ? 'បានកត់ត្រាការចំណាយ' : 'Expense recorded');
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || (isKh ? 'មិនអាចកត់ត្រាការចំណាយបានទេ' : 'Could not record the expense'));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setFormSubmitting(false);
    }
  };

  const getCategoryMeta = (cat: string) => {
    switch (cat) {
      case 'edc_master':
        return {
          label: isKh ? 'ថ្លៃភ្លើងមេ EDC' : 'EDC Electricity Master',
          badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
          icon: Zap
        };
      case 'ppwsa_master':
        return {
          label: isKh ? 'ថ្លៃទឹកមេ PPWSA' : 'PPWSA Water Master',
          badgeClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20',
          icon: Droplets
        };
      case 'waste_collection':
        return {
          label: isKh ? 'សេវាប្រមូលសំរាម' : 'Waste Collection',
          badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
          icon: Trash2
        };
      case 'maintenance':
        return {
          label: isKh ? 'ជួសជុល & ថែទាំ' : 'Repairs & Maintenance',
          badgeClass: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20',
          icon: Wrench
        };
      case 'cleaning':
        return {
          label: isKh ? 'សម្អាត & សម្ភារៈ' : 'Cleaning & Supplies',
          badgeClass: 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20',
          icon: FileText
        };
      case 'tax_permit':
        return {
          label: isKh ? 'ពន្ធ & ច្បាប់' : 'Taxes & Permits',
          badgeClass: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
          icon: Building2
        };
      default:
        return {
          label: isKh ? 'ចំណាយផ្សេងៗ' : 'Other Expense',
          badgeClass: 'bg-muted text-muted-foreground border-border/40',
          icon: DollarSign
        };
    }
  };

  const filteredExpenses = useMemo(() => {
    return expenses.filter(e => {
      const matchesCategory = categoryFilter === 'all' || e.category === categoryFilter;
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        e.description.toLowerCase().includes(q) ||
        (e.room_number && e.room_number.toLowerCase().includes(q));
      return matchesCategory && matchesSearch;
    });
  }, [expenses, categoryFilter, searchQuery]);

  const handleExportReport = () => {
    const opened = printReport({
      title: isKh ? `របាយការណ៍ចំណាយ ${month}` : `Expense report ${month}`,
      subtitle: isKh ? 'រាល់ចំណាយដែលបានកត់ត្រាក្នុងខែនេះ' : 'All expenses recorded for this period',
      columns: isKh
        ? ['កាលបរិច្ឆេទ', 'ប្រភេទ', 'បរិយាយ', 'បន្ទប់', 'ការទូទាត់', 'USD', 'KHR']
        : ['Date', 'Category', 'Description', 'Room', 'Method', 'USD', 'KHR'],
      rows: filteredExpenses.map(exp => [
        new Date(exp.expense_date).toLocaleDateString('en-GB'),
        getCategoryMeta(exp.category).label,
        exp.description,
        exp.room_number || '—',
        exp.payment_method === 'aba' ? 'ABA KHQR' : exp.payment_method || 'Cash',
        parseFloat(exp.amount_usd).toFixed(2),
        parseInt(exp.amount_khr, 10).toLocaleString(),
      ]),
      summary: [
        { label: isKh ? 'ចំណាយសរុប' : 'Total spent', value: `$${(summary?.totalUsd ?? 0).toFixed(2)}` },
        { label: isKh ? 'ចំណូលប្រមូលបាន' : 'Collected revenue', value: `$${(summary?.collectedRevenueUsd ?? 0).toFixed(2)}` },
        { label: isKh ? 'លំហូរសុទ្ធ' : 'Net cash flow', value: `$${(summary?.netCashFlowUsd ?? 0).toFixed(2)}` },
      ],
      note: `${filteredExpenses.length} item(s) · ${month}`,
    });
    if (!opened) toast.warning('Allow pop-ups to print or save this report as PDF.');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 w-full pb-16">
      <LoadingStatus active={loading} />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-border/40">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              {t.expenses_title}
            </h1>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
              <Receipt className="size-3.5" />
              {t.dash_property_badge}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            {t.expenses_subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Month Selector */}
          <div className="flex items-center gap-1.5 bg-muted/40 border border-border/80 px-3 py-1 rounded-xl text-xs font-semibold">
            <Calendar className="size-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">{isKh ? 'ប្រចាំខែ:' : 'Month:'}</span>
            <select
              value={month}
              onChange={e => setMonth(e.target.value)}
              className="bg-transparent font-mono text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md cursor-pointer"
            >
              {recentBillingMonths(6).map((billingMonth) => (
                <option key={billingMonth} value={billingMonth}>{billingMonth}</option>
              ))}
            </select>
          </div>

          <Button
            variant="outline"
            onClick={handleExportReport}
            className="rounded-xl h-9 px-3 text-xs font-semibold gap-1.5"
            title={isKh ? 'បោះពុម្ព / ទាញយក PDF' : 'Print or save as PDF'}
          >
            <Download className="size-3.5" /> {isKh ? 'PDF' : 'Export'}
          </Button>

          <Button
            onClick={() => setIsAddOpen(true)}
            className="rounded-xl h-9 px-4 font-semibold bg-primary text-primary-foreground shadow-sm text-xs transition-all hover:bg-primary/95 gap-1.5 cursor-pointer"
          >
            <Plus className="size-3.5" /> {t.expenses_btn_add}
          </Button>
        </div>
      </div>

      {/* 4 Financial KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Card 1: Total Monthly Expenses */}
        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{t.expenses_kpi_total}</span>
            <TrendingDown className="size-3.5 text-rose-500" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground font-mono">
            ${summary?.totalUsd.toFixed(2) || '0.00'}
          </div>
          <div className="text-xs font-mono text-muted-foreground">
            ≈ {summary?.totalKhr.toLocaleString() || 0} ៛ ({summary?.count || 0} {isKh ? 'ប្រតិបត្តិការ' : 'items'})
          </div>
        </Card>

        {/* Card 2: Net Cash Flow */}
        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{t.expenses_kpi_net_flow}</span>
            <TrendingUp className="size-3.5 text-emerald-600" />
          </div>
          <div className={cn(
            "text-2xl font-bold tracking-tight font-mono",
            (summary?.netCashFlowUsd || 0) >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
          )}>
            {(summary?.netCashFlowUsd || 0) >= 0 ? '+' : ''}${summary?.netCashFlowUsd.toFixed(2) || '0.00'}
          </div>
          <div className="text-xs text-muted-foreground">
            {isKh ? 'ចំណូលប្រមូលបាន' : 'Collected'} ${summary?.collectedRevenueUsd.toFixed(2) || '0.00'} - {isKh ? 'ចំណាយ' : 'Exp'}
          </div>
        </Card>

        {/* Card 3: Master EDC & PPWSA Utility Bills */}
        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{t.expenses_kpi_master_bills}</span>
            <Zap className="size-3.5 text-amber-500" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground font-mono">
            ${(((summary?.categoryTotals?.['edc_master']?.usd || 0) + (summary?.categoryTotals?.['ppwsa_master']?.usd || 0))).toFixed(2)}
          </div>
          <div className="text-xs text-muted-foreground">
            ⚡ EDC: ${summary?.categoryTotals?.['edc_master']?.usd.toFixed(2) || '0'} · 💧 PPWSA: ${summary?.categoryTotals?.['ppwsa_master']?.usd.toFixed(2) || '0'}
          </div>
        </Card>

        {/* Card 4: Maintenance & Repairs */}
        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{t.expenses_kpi_repairs}</span>
            <Wrench className="size-3.5 text-orange-500" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground font-mono">
            ${(((summary?.categoryTotals?.['maintenance']?.usd || 0) + (summary?.categoryTotals?.['cleaning']?.usd || 0))).toFixed(2)}
          </div>
          <div className="text-xs text-muted-foreground">
            {summary?.categoryTotals?.['maintenance']?.count || 0} {isKh ? 'ជួសជុល' : 'repairs'} · {summary?.categoryTotals?.['cleaning']?.count || 0} {isKh ? 'សម្អាត' : 'cleaning'}
          </div>
        </Card>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="p-2 border border-border bg-card rounded-xl shadow-2xs flex flex-col md:flex-row gap-2.5 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={isKh ? 'ស្វែងរកការចំណាយ...' : 'Search expenses...'}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-xs rounded-lg bg-background border-border"
          />
        </div>

        <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-lg overflow-x-auto w-full md:w-auto">
          {[
            { id: 'all', label: isKh ? 'ទាំងអស់' : 'All' },
            { id: 'edc_master', label: isKh ? 'ភ្លើងមេ EDC' : 'EDC Power' },
            { id: 'ppwsa_master', label: isKh ? 'ទឹកមេ PPWSA' : 'PPWSA Water' },
            { id: 'waste_collection', label: isKh ? 'សេវាសំរាម' : 'Waste' },
            { id: 'maintenance', label: isKh ? 'ជួសជុល' : 'Repairs' },
            { id: 'cleaning', label: isKh ? 'សម្អាត' : 'Cleaning' },
            { id: 'other', label: isKh ? 'ផ្សេងៗ' : 'Other' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setCategoryFilter(tab.id)}
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-medium transition-all whitespace-nowrap cursor-pointer",
                categoryFilter === tab.id
                  ? "bg-background text-foreground shadow-2xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Expenses Table */}
      <Card className="border border-border rounded-xl bg-card shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-muted/40 border-b border-border/60 text-xs font-semibold text-muted-foreground">
                <th className="py-3 px-4">{isKh ? 'កាលបរិច្ឆេទ' : 'Date'}</th>
                <th className="py-3 px-4">{isKh ? 'ប្រភេទចំណាយ' : 'Category'}</th>
                <th className="py-3 px-4">{isKh ? 'បរិយាយ / បន្ទប់' : 'Description / Unit'}</th>
                <th className="py-3 px-4 text-center">{isKh ? 'វិធីទូទាត់' : 'Payment'}</th>
                <th className="py-3 px-4 text-right">{isKh ? 'ចំនួនទឹកប្រាក់' : 'Amount'}</th>
                <th className="py-3 px-4 text-right">{t.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 text-xs">
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted-foreground">
                    <Receipt className="size-8 mx-auto mb-2 opacity-30" />
                    {isKh ? 'មិនមានទិន្នន័យចំណាយសម្រាប់ខែនេះទេ' : 'No expenses recorded for this month'}
                  </td>
                </tr>
              ) : (
                filteredExpenses.map(exp => {
                  const meta = getCategoryMeta(exp.category);
                  const Icon = meta.icon;
                  const dateStr = new Date(exp.expense_date).toLocaleDateString(isKh ? 'km-KH' : 'en-GB', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  });

                  return (
                    <tr key={exp.id} className="hover:bg-muted/20 transition-colors">
                      <td className="py-3 px-4 font-medium text-muted-foreground whitespace-nowrap">
                        {dateStr}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <Badge className={cn("text-xs font-semibold border px-2 py-0.5 rounded-lg gap-1", meta.badgeClass)}>
                          <Icon className="size-3" />
                          {meta.label}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 font-medium text-foreground">
                        <div>{exp.description}</div>
                        {exp.room_number ? (
                          <span className="text-xs text-muted-foreground">
                            {isKh ? `បន្ទប់ ${exp.room_number}` : `Room ${exp.room_number}`}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {isKh ? 'អគារទាំងមូល' : 'Entire Property'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <Badge variant="outline" className="text-micro uppercase font-mono font-bold">
                          {exp.payment_method === 'aba' ? 'ABA KHQR' : exp.payment_method === 'cash' ? (isKh ? 'សាច់ប្រាក់' : 'Cash') : 'Bank'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right font-mono whitespace-nowrap">
                        <div className="font-bold text-foreground text-sm">
                          ${parseFloat(exp.amount_usd).toFixed(2)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {parseInt(exp.amount_khr, 10).toLocaleString()} ៛
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteExpense(exp.id, exp.description)}
                          className="size-7 rounded-lg text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* MODAL: Add New Expense */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-card border border-border/80 shadow-2xl">
          <form onSubmit={handleCreateExpense} className="space-y-4">
            <DialogHeader>
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex size-9 rounded-xl bg-primary/10 text-primary font-bold items-center justify-center text-sm">
                  <Receipt className="size-5" />
                </span>
                <div>
                  <DialogTitle className="text-base font-bold">
                    {t.expenses_btn_add}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground">
                    {isKh ? 'កត់ត្រាការចំណាយរបស់អគារជួល និងបញ្ចូលក្នុងរបាយការណ៍' : 'Record property expense and calculate net cash flow'}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'ប្រភេទចំណាយ *' : 'Category *'}</label>
                  <select
                    value={formCategory}
                    onChange={e => setFormCategory(e.target.value)}
                    className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                  >
                    <option value="edc_master">{isKh ? 'ថ្លៃភ្លើងមេ EDC' : 'EDC Electricity Master'}</option>
                    <option value="ppwsa_master">{isKh ? 'ថ្លៃទឹកមេ PPWSA' : 'PPWSA Water Master'}</option>
                    <option value="waste_collection">{isKh ? 'សេវាប្រមូលសំរាម' : 'Waste Collection'}</option>
                    <option value="maintenance">{isKh ? 'ជួសជុល & ថែទាំ' : 'Repairs & Maintenance'}</option>
                    <option value="cleaning">{isKh ? 'សម្អាត & សម្ភារៈ' : 'Cleaning & Supplies'}</option>
                    <option value="tax_permit">{isKh ? 'ពន្ធ & ច្បាប់' : 'Taxes & Permits'}</option>
                    <option value="other">{isKh ? 'ចំណាយផ្សេងៗ' : 'Other Expense'}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'បន្ទប់ពាក់ព័ន្ធ' : 'Assigned Unit'}</label>
                  <select
                    value={formRoomId}
                    onChange={e => setFormRoomId(e.target.value)}
                    className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                  >
                    <option value="">{isKh ? 'អគារទាំងមូល' : 'Entire Property'}</option>
                    {rooms.map(r => (
                      <option key={r.id} value={r.id}>
                        {isKh ? `បន្ទប់ ${r.room_number}` : `Room ${r.room_number}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-medium text-foreground">{isKh ? 'បរិយាយការចំណាយ *' : 'Description *'}</label>
                <Input
                  required
                  placeholder={isKh ? 'ឧ. បង់ថ្លៃភ្លើងមេ EDC ឬទិញក្បាលរ៉ូប៊ីណេទឹក' : 'e.g. Master EDC electric bill or replaced bathroom tap'}
                  value={formDescription}
                  onChange={e => setFormDescription(e.target.value)}
                  className="h-9 text-xs rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'ចំនួនទឹកប្រាក់ ($) *' : 'Amount ($ USD) *'}</label>
                  <Input
                    required
                    type="number"
                    step="0.1"
                    placeholder="25.00"
                    value={formAmountUsd}
                    onChange={e => setFormAmountUsd(e.target.value)}
                    className="h-9 text-xs rounded-xl font-mono"
                  />
                  {formAmountUsd && (
                    <div className="text-xs text-muted-foreground font-mono">
                      ≈ {(parseFloat(formAmountUsd || '0') * exchangeRate).toLocaleString()} ៛ (អត្រា {exchangeRate.toLocaleString('en-US')})
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'កាលបរិច្ឆេទ *' : 'Date *'}</label>
                  <Input
                    type="date"
                    value={formExpenseDate}
                    onChange={e => setFormExpenseDate(e.target.value)}
                    className="h-9 text-xs rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-medium text-foreground">{isKh ? 'វិធីទូទាត់' : 'Payment Method'}</label>
                <select
                  value={formPaymentMethod}
                  onChange={e => setFormPaymentMethod(e.target.value)}
                  className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                >
                  <option value="aba">{isKh ? 'ABA Bank / KHQR' : 'ABA Bank / KHQR'}</option>
                  <option value="cash">{isKh ? 'សាច់ប្រាក់សុទ្ធ' : 'Cash'}</option>
                  <option value="bank_transfer">{isKh ? 'ធនាគារផ្សេងទៀត' : 'Other Bank Transfer'}</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddOpen(false)}
                className="flex-1 h-10 rounded-xl text-xs cursor-pointer"
              >
                {t.cancel}
              </Button>
              <Button
                type="submit"
                disabled={formSubmitting}
                className="flex-1 h-10 rounded-xl bg-primary text-primary-foreground font-semibold text-xs cursor-pointer shadow-xs gap-1.5"
              >
                <CheckCircle2 className="size-4" />
                {formSubmitting ? t.saving : t.save}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

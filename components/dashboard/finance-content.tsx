'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { currentBillingMonth } from '@/lib/billing';
import { DollarSign, CheckCircle2, Clock, Search, CreditCard, QrCode, Send, Copy, Check, AlertCircle, Receipt, Wallet, RefreshCcw, PlusCircle, FileCheck2, Printer, Users } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { MetricCard } from './metric-card';
import { cn } from '@/lib/utils';
import { PaywayAlertsPanel } from '@/components/dashboard/payway-alerts-panel';
import { printReport } from '@/lib/billing/print-report';
import { loadPortalLinks, getPortalLink } from '@/lib/portal/links';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useLanguage } from '@/contexts/language-context';
import { useConfirm } from '@/contexts/confirm-context';

export interface InvoiceRecord {
  id: string;
  roomId: string;
  room: string;
  tenantName: string;
  tenantPhone: string;
  rentAmount: number;
  electricityKwh: number;
  electricityCost: number;
  waterM3: number;
  waterCost: number;
  garbageCost: number;
  totalUsd: number;
  totalKhr: number;
  paidAmountUsd: number;
  paidAmountKhr: number;
  balanceUsd: number;
  balanceKhr: number;
  status: 'Paid' | 'Partial' | 'Pending' | 'Overdue';
  paymentMethod: 'ABA KHQR' | 'Cash' | 'Wing' | 'Pending';
  paidDate?: string;
  billingMonth: string;
  notes?: string;
  dueDate?: string;
  daysPastDue?: number;
  lateFeeUsd?: number;
  receiptNumber?: string;
  paymentCount?: number;
}

interface FinanceProperty {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  province: string | null;
  khan: string | null;
  sangkat: string | null;
  billing_day: number | string | null;
  exchange_rate: number | string | null;
  aba_account_name: string | null;
  aba_account_number: string | null;
}

interface ReceiptPayment {
  id: string;
  receipt_number: string;
  received_at: string;
  method: string;
  amount_usd: number | string;
  voided_at: string | null;
}

/** Raw invoice row from `/api/invoices`; money columns are numeric strings. */
interface InvoiceApiRow {
  id: string;
  room_id?: string | null;
  room_number: string;
  tenant_name: string;
  tenant_phone: string;
  total_usd: string;
  total_khr: string;
  paid_amount_usd?: string | null;
  balance_usd?: string | null;
  effective_status?: string | null;
  status?: string | null;
  room_rent_usd: string;
  electricity_kwh: string | null;
  electric_cost_khr: string;
  water_m3: string | null;
  water_cost_khr: string;
  garbage_cost_khr: string;
  payment_method?: string | null;
  paid_at?: string | null;
  month_year: string;
  notes?: string | null;
  due_date?: string | null;
  days_past_due?: number | string | null;
  late_fee_usd?: string | null;
  last_receipt_number?: string | null;
  payment_count?: number | string | null;
}

export function FinanceContent() {
  const { t, language } = useLanguage();
  const confirm = useConfirm();
  const isKh = language === 'kh';
  const [selectedMonth, setSelectedMonth] = useState<string>(currentBillingMonth());
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [property, setProperty] = useState<FinanceProperty | null>(null);
  const [portalLinks, setPortalLinks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);
  const [paymentModalInvoice, setPaymentModalInvoice] = useState<InvoiceRecord | null>(null);
  const [receiptModalInvoice, setReceiptModalInvoice] = useState<InvoiceRecord | null>(null);
  const [receiptPayments, setReceiptPayments] = useState<ReceiptPayment[]>([]);
  const [applyingLateFees, setApplyingLateFees] = useState(false);
  
  // Payment recording form state
  const [paymentCurrency, setPaymentCurrency] = useState<'USD' | 'KHR'>('USD');
  const [paymentAmountUsd, setPaymentAmountUsd] = useState<string>('');
  const [paymentAmountKhr, setPaymentAmountKhr] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>('ABA KHQR');
  const [paymentNotes, setPaymentNotes] = useState<string>('');
  const [submittingPayment, setSubmittingPayment] = useState(false);

  const [copiedAccount, setCopiedAccount] = useState(false);
  const [copiedTelegram, setCopiedTelegram] = useState(false);

  // Batch Telegram Broadcast state
  const [batchBroadcastOpen, setBatchBroadcastOpen] = useState(false);
  const [sentReminders, setSentReminders] = useState<Record<string, boolean>>({});
  const [copiedMasterText, setCopiedMasterText] = useState(false);
  const [copiedSingleRoom, setCopiedSingleRoom] = useState<string | null>(null);

  const fetchInvoices = useCallback((monthOverride?: string) => {
    const targetMonth = monthOverride || selectedMonth;
    fetch(`/api/invoices?month=${targetMonth}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.invoices)) {
          const exRate = data.rates?.exchangeRate || 4100;
          setProperty(data.property);
          const mapped: InvoiceRecord[] = (data.invoices as InvoiceApiRow[]).map((inv) => {
            const totalUsd = parseFloat(inv.total_usd);
            const paidUsd = Number(inv.paid_amount_usd || (inv.status === 'paid' ? totalUsd : 0));
            const balanceUsd = Math.max(0, Number(inv.balance_usd ?? totalUsd - paidUsd));
            
            // The server derives the status (paid / partial / overdue) from the
            // payment ledger and the invoice due date.
            const effective = String(inv.effective_status || inv.status || 'pending').toLowerCase();
            let status: InvoiceRecord['status'] = 'Pending';
            if (effective === 'paid') {
              status = 'Paid';
            } else if (effective === 'partial') {
              status = 'Partial';
            } else if (effective === 'overdue') {
              status = 'Overdue';
            }

            return {
              id: inv.id,
              roomId: inv.room_id ?? '',
              room: inv.room_number.replace(/^(room|បន្ទប់)\s*/i, '').trim() || inv.room_number,
              tenantName: inv.tenant_name,
              tenantPhone: inv.tenant_phone,
              rentAmount: parseFloat(inv.room_rent_usd),
              electricityKwh: parseInt(String(inv.electricity_kwh ?? 0), 10) || 0,
              electricityCost: Math.round((parseFloat(inv.electric_cost_khr) / exRate) * 100) / 100,
              waterM3: parseInt(String(inv.water_m3 ?? 0), 10) || 0,
              waterCost: Math.round((parseFloat(inv.water_cost_khr) / exRate) * 100) / 100,
              garbageCost: Math.round((parseFloat(inv.garbage_cost_khr) / exRate) * 100) / 100,
              totalUsd,
              totalKhr: parseInt(inv.total_khr, 10),
              paidAmountUsd: paidUsd,
              paidAmountKhr: Math.round(paidUsd * exRate),
              balanceUsd,
              balanceKhr: Math.round(balanceUsd * exRate),
              status,
              paymentMethod: (inv.payment_method === 'ABA KHQR' || inv.payment_method === 'Cash' || inv.payment_method === 'Wing') 
                ? inv.payment_method 
                : 'Pending',
              paidDate: inv.paid_at ? new Date(inv.paid_at).toLocaleDateString('en-GB') : undefined,
              billingMonth: inv.month_year,
              notes: inv.notes ?? undefined,
              dueDate: inv.due_date
                ? new Date(inv.due_date).toLocaleDateString('en-GB')
                : undefined,
              daysPastDue: Number(inv.days_past_due) || 0,
              lateFeeUsd: Number(inv.late_fee_usd ?? 0),
              receiptNumber: inv.last_receipt_number || undefined,
              paymentCount: Number(inv.payment_count) || 0,
            };
          });
          setInvoices(mapped);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [selectedMonth]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  // The receipt shows the ledger behind the invoice, not just a balance.
  // Closing the receipt drops its ledger during render instead of in an effect.
  if (!receiptModalInvoice && receiptPayments.length > 0) {
    setReceiptPayments([]);
  }

  useEffect(() => {
    const receiptInvoiceId = receiptModalInvoice?.id;
    if (!receiptInvoiceId) return;
    let cancelled = false;
    fetch(`/api/invoices/${receiptInvoiceId}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data.success) setReceiptPayments(data.payments || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [receiptModalInvoice?.id]);

  // Signed tenant-portal URLs (server-minted) for the reminder messages.
  useEffect(() => {
    if (!property?.id) return;
    let cancelled = false;
    loadPortalLinks(property.id).then((map) => {
      if (!cancelled) setPortalLinks(map);
    });
    return () => {
      cancelled = true;
    };
  }, [property?.id]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      const matchSearch =
        inv.tenantName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        inv.room.toLowerCase().includes(searchTerm.toLowerCase()) ||
        inv.tenantPhone.includes(searchTerm);
      const matchStatus = selectedStatus === 'all' || inv.status === selectedStatus;
      return matchSearch && matchStatus;
    });
  }, [invoices, searchTerm, selectedStatus]);

  // Aggregate stats strictly based on recorded payments
  const stats = useMemo(() => {
    const totalBilled = invoices.reduce((acc, cur) => acc + cur.totalUsd, 0);
    const totalPaid = invoices.reduce((acc, cur) => acc + (cur.paidAmountUsd || (cur.status === 'Paid' ? cur.totalUsd : 0)), 0);
    const totalPending = invoices.reduce((acc, cur) => acc + cur.balanceUsd, 0);
    const paidCount = invoices.filter(i => i.status === 'Paid').length;
    const partialCount = invoices.filter(i => i.status === 'Partial').length;
    return {
      totalBilled,
      totalPaid,
      totalPending,
      paidCount,
      partialCount,
      totalCount: invoices.length,
      collectionRate: totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 100) : 0
    };
  }, [invoices]);

  const handleGenerateInvoices = async () => {
    setGenerating(true);
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month: selectedMonth }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setLoading(true);
        fetchInvoices(selectedMonth);
        window.dispatchEvent(new Event('invoice-updated'));
        toast.success(isKh ? 'បានបង្កើតវិក្កយបត្ររួចរាល់' : 'Invoices generated');
      } else {
        toast.error(data.error || (isKh ? 'មិនអាចបង្កើតវិក្កយបត្របានទេ' : 'Failed to generate invoices'));
      }
    } catch (err) {
      console.error(err);
      toast.error(isKh ? 'មានបញ្ហាក្នុងការភ្ជាប់ម៉ាស៊ីនមេ' : 'Network error generating invoices');
    } finally {
      setGenerating(false);
    }
  };

  const openPaymentModal = (inv: InvoiceRecord) => {
    setPaymentModalInvoice(inv);
    setPaymentCurrency('USD');
    const balUsd = inv.balanceUsd > 0 ? inv.balanceUsd : inv.totalUsd;
    setPaymentAmountUsd(balUsd.toString());
    setPaymentAmountKhr(String(Math.round((balUsd * exchangeRate) / 100) * 100));
    setPaymentMethod(inv.paymentMethod === 'Pending' ? 'ABA KHQR' : inv.paymentMethod);
    setPaymentNotes(inv.notes || '');
  };

  const handleRecordPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalInvoice) return;
    setSubmittingPayment(true);

    const paidValUsd =
      paymentCurrency === 'KHR'
        ? (parseFloat(paymentAmountKhr) || 0) / exchangeRate
        : parseFloat(paymentAmountUsd) || 0;
    const paidValKhr =
      paymentCurrency === 'KHR' ? Math.round(parseFloat(paymentAmountKhr) || 0) : undefined;
    const isFull = paidValUsd >= paymentModalInvoice.balanceUsd - 0.01;
    const status = isFull ? 'paid' : paidValUsd > 0 ? 'partial' : 'pending';

    try {
      const res = await fetch(`/api/invoices/${paymentModalInvoice.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          paidAmountUsd: paymentCurrency === 'USD' ? paidValUsd : undefined,
          paidAmountKhr: paidValKhr,
          paymentMethod,
          notes: paymentNotes,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        if (data.payment?.receiptNumber) {
          toast.success(
            isKh
              ? `បានកត់ត្រា $${Number(data.payment.amountUsd).toFixed(2)} — បង្កាន់ដៃ ${data.payment.receiptNumber}`
              : `Recorded $${Number(data.payment.amountUsd).toFixed(2)} — receipt ${data.payment.receiptNumber}`
          );
        }
        setPaymentModalInvoice(null);
        setLoading(true);
        fetchInvoices();
        window.dispatchEvent(new Event('invoice-updated'));
      } else {
        toast.error(data.error || 'Could not record the payment');
      }
    } catch (err) {
      console.error('Error saving payment:', err);
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleVoidPayment = async (paymentId: string, receiptNumber: string) => {
    const ok = await confirm({
      title: isKh ? `បោះបង់បង្កាន់ដៃ ${receiptNumber}?` : `Void receipt ${receiptNumber}?`,
      message: isKh
        ? 'ប្រាក់នឹងត្រូវដកចញពីវិក្កយបត្រ ប៉ុន្តែប្រវត្តិនៅរក្សាទុក។'
        : 'The amount is removed from the invoice, while the audit record stays.',
      confirmLabel: isKh ? 'បោះបង់បង្កាន់ដៃ' : 'Void receipt',
      cancelLabel: isKh ? 'រក្សាទុក' : 'Keep',
      destructive: true,
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/payments/${paymentId}/void`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Voided by the landlord from the receipt view' }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        setReceiptPayments((prev) =>
          prev.map((p) =>
            p.id === paymentId ? { ...p, voided_at: new Date().toISOString() } : p
          )
        );
        setLoading(true);
        fetchInvoices();
        window.dispatchEvent(new Event('invoice-updated'));
      } else {
        toast.error(data.error || 'Could not void the payment');
      }
    } catch (err) {
      console.error('Error voiding payment:', err);
    }
  };

  const handleApplyLateFees = async () => {
    setApplyingLateFees(true);
    try {
      const res = await fetch('/api/invoices/late-fees', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        fetchInvoices();
        window.dispatchEvent(new Event('invoice-updated'));
      } else {
        toast.error(data.error || 'Could not apply late fees');
      }
    } catch (err) {
      console.error('Error applying late fees:', err);
    } finally {
      setApplyingLateFees(false);
    }
  };

  const handleCopyAccount = () => {
    const accNum = property?.aba_account_number || '';
    navigator.clipboard.writeText(accNum);
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 2000);
  };

  const handleCopyTelegram = (inv: InvoiceRecord) => {
    const accName = property?.aba_account_name || '';
    const accNum = property?.aba_account_number || '';
    const text = `📋 វិក្កយបត្រថ្លៃបន្ទប់ជួល #${inv.room} (ខែ ${inv.billingMonth})
👤 អ្នកជួល: ${inv.tenantName}
------------------------
🏠 ថ្លៃបន្ទប់: $${inv.rentAmount.toFixed(2)}
⚡ ថ្លៃភ្លើង (${inv.electricityKwh} kWh): $${inv.electricityCost.toFixed(2)}
💧 ថ្លៃទឹក (${inv.waterM3} m³): $${inv.waterCost.toFixed(2)}
🗑️ សំរាម & សេវា: $${inv.garbageCost.toFixed(2)}
------------------------
💰 សរុបត្រូវបង់: $${inv.totalUsd.toFixed(2)} (~ ${inv.totalKhr.toLocaleString()} ៛)
${inv.paidAmountUsd > 0 ? `✅ បានបង់រួច៖ $${inv.paidAmountUsd.toFixed(2)}\n⚠️ នៅខ្វះ៖ $${inv.balanceUsd.toFixed(2)}\n------------------------` : ''}
🏦 គណនី ABA: ${accNum} (${accName})
សូមអរគុណ!`;
    navigator.clipboard.writeText(text);
    setCopiedTelegram(true);
    setTimeout(() => setCopiedTelegram(false), 2000);
  };

  const abaAccountName = property?.aba_account_name || '';
  const abaAccountNumber = property?.aba_account_number || '';
  const exchangeRate = Number(property?.exchange_rate) || 4100;

  const pendingInvoices = useMemo(() => {
    return invoices.filter((inv) => inv.status !== 'Paid' && inv.balanceUsd > 0);
  }, [invoices]);

  const totalPendingUsd = useMemo(() => {
    return pendingInvoices.reduce((sum, inv) => sum + inv.balanceUsd, 0);
  }, [pendingInvoices]);

  const sentCount = useMemo(() => {
    return pendingInvoices.filter(inv => sentReminders[inv.id]).length;
  }, [pendingInvoices, sentReminders]);

  const getIndividualTelegramUrl = (inv: InvoiceRecord) => {
    const portalUrl = portalLinks[inv.roomId] || '';
    const text = isKh
      ? `📋 សេចក្តីរំលឹកវិក្កយបត្រថ្លៃបន្ទប់ #${inv.room} (ខែ ${inv.billingMonth})
👤 អ្នកជួល៖ ${inv.tenantName} (${inv.tenantPhone})
━━━━━━━━━━━━━━━━━━━━
🏠 ថ្លៃបន្ទប់៖ $${inv.rentAmount.toFixed(2)}
⚡ ថ្លៃភ្លើង (${inv.electricityKwh} kWh)៖ $${inv.electricityCost.toFixed(2)}
💧 ថ្លៃទឹក (${inv.waterM3} m³)៖ $${inv.waterCost.toFixed(2)}
🗑️ សេវាសំរាម៖ $${inv.garbageCost.toFixed(2)}
━━━━━━━━━━━━━━━━━━━━
💰 សរុបត្រូវបង់៖ $${inv.totalUsd.toFixed(2)} (≈ ${inv.totalKhr.toLocaleString()} ៛)
${inv.paidAmountUsd > 0 ? `✅ បានបង់រួច៖ $${inv.paidAmountUsd.toFixed(2)}\n⚠️ នៅខ្វះ៖ $${inv.balanceUsd.toFixed(2)} (≈ ${inv.balanceKhr.toLocaleString()} ៛)\n━━━━━━━━━━━━━━━━━━━━\n` : ''}
🏦 គណនី ABA KHQR ទទួលប្រាក់៖
• ឈ្មោះគណនី៖ ${abaAccountName}
• លេខគណនី៖ ${abaAccountNumber}

${portalUrl ? `📱 ពិនិត្យវិក្កយបត្រ & បង់ប្រាក់ KHQR តាមទូរស័ព្ទ៖
${portalUrl}
` : ''}
សូមអរគុណច្រើន!`
      : `📋 Rental Invoice Reminder #${inv.room} (Month: ${inv.billingMonth})
👤 Resident: ${inv.tenantName} (${inv.tenantPhone})
━━━━━━━━━━━━━━━━━━━━
🏠 Room Rent: $${inv.rentAmount.toFixed(2)}
⚡ Electricity (${inv.electricityKwh} kWh): $${inv.electricityCost.toFixed(2)}
💧 Water (${inv.waterM3} m³): $${inv.waterCost.toFixed(2)}
🗑️ Garbage Fee: $${inv.garbageCost.toFixed(2)}
━━━━━━━━━━━━━━━━━━━━
💰 Total Due: $${inv.totalUsd.toFixed(2)} (≈ ${inv.totalKhr.toLocaleString()} KHR)
${inv.paidAmountUsd > 0 ? `✅ Previously Paid: $${inv.paidAmountUsd.toFixed(2)}\n⚠️ Remaining Balance: $${inv.balanceUsd.toFixed(2)}\n━━━━━━━━━━━━━━━━━━━━\n` : ''}
🏦 ABA KHQR Account:
• Account Name: ${abaAccountName}
• Account Number: ${abaAccountNumber}

${portalUrl ? `📱 Tenant Portal & Direct Payment:
${portalUrl}
` : ''}

Thank you!`;

    return portalUrl
      ? `https://t.me/share/url?url=${encodeURIComponent(portalUrl)}&text=${encodeURIComponent(text)}`
      : `https://t.me/share/url?text=${encodeURIComponent(text)}`;
  };

  const handleCopySingleReminder = async (inv: InvoiceRecord) => {
    const portalUrl =
      portalLinks[inv.roomId] || (await getPortalLink(property?.id, inv.roomId)) || '';
    const text = isKh
      ? `📋 សេចក្តីរំលឹកវិក្កយបត្រថ្លៃបន្ទប់ #${inv.room} (ខែ ${inv.billingMonth})
👤 អ្នកជួល៖ ${inv.tenantName} (${inv.tenantPhone})
━━━━━━━━━━━━━━━━━━━━
🏠 ថ្លៃបន្ទប់៖ $${inv.rentAmount.toFixed(2)}
⚡ ថ្លៃភ្លើង (${inv.electricityKwh} kWh)៖ $${inv.electricityCost.toFixed(2)}
💧 ថ្លៃទឹក (${inv.waterM3} m³)៖ $${inv.waterCost.toFixed(2)}
🗑️ សេវាសំរាម៖ $${inv.garbageCost.toFixed(2)}
━━━━━━━━━━━━━━━━━━━━
💰 សរុបត្រូវបង់៖ $${inv.totalUsd.toFixed(2)} (≈ ${inv.totalKhr.toLocaleString()} ៛)
${inv.paidAmountUsd > 0 ? `✅ បានបង់រួច៖ $${inv.paidAmountUsd.toFixed(2)}\n⚠️ នៅខ្វះ៖ $${inv.balanceUsd.toFixed(2)} (≈ ${inv.balanceKhr.toLocaleString()} ៛)\n━━━━━━━━━━━━━━━━━━━━\n` : ''}
🏦 គណនី ABA KHQR ទទួលប្រាក់៖
• ឈ្មោះគណនី៖ ${abaAccountName}
• លេខគណនី៖ ${abaAccountNumber}

${portalUrl ? `📱 ពិនិត្យវិក្កយបត្រ & បង់ប្រាក់ KHQR តាមទូរស័ព្ទ៖
${portalUrl}
` : ''}
សូមអរគុណច្រើន!`
      : `📋 Rental Invoice Reminder #${inv.room} (Month: ${inv.billingMonth})
👤 Resident: ${inv.tenantName} (${inv.tenantPhone})
━━━━━━━━━━━━━━━━━━━━
🏠 Room Rent: $${inv.rentAmount.toFixed(2)}
⚡ Electricity (${inv.electricityKwh} kWh): $${inv.electricityCost.toFixed(2)}
💧 Water (${inv.waterM3} m³): $${inv.waterCost.toFixed(2)}
🗑️ Garbage Fee: $${inv.garbageCost.toFixed(2)}
━━━━━━━━━━━━━━━━━━━━
💰 Total Due: $${inv.totalUsd.toFixed(2)} (≈ ${inv.totalKhr.toLocaleString()} KHR)
${inv.paidAmountUsd > 0 ? `✅ Previously Paid: $${inv.paidAmountUsd.toFixed(2)}\n⚠️ Remaining Balance: $${inv.balanceUsd.toFixed(2)}\n━━━━━━━━━━━━━━━━━━━━\n` : ''}
🏦 ABA KHQR Account:
• Account Name: ${abaAccountName}
• Account Number: ${abaAccountNumber}

${portalUrl ? `📱 Tenant Portal:
${portalUrl}
` : ''}
Thank you!`;

    navigator.clipboard.writeText(text);
    setCopiedSingleRoom(inv.id);
    setTimeout(() => setCopiedSingleRoom(null), 2000);
  };

  const handleCopyMasterReminder = () => {
    const monthLabel = String(pendingInvoices[0]?.billingMonth || currentBillingMonth()).split('-').reverse().join('/');
    const addressLine = [property?.address, property?.sangkat, property?.khan, property?.province]
      .filter(Boolean)
      .join(', ');
    const dueDay = property?.billing_day ? String(property.billing_day) : null;
    const lines = [
      `📢 សេចក្តីជូនដំណឹងអំពីការទូទាត់ថ្លៃបន្ទប់ជួល (ខែ ${monthLabel})`,
      `🏢 អគារ៖ ${property?.name || 'BONTOB'}${addressLine ? ` (${addressLine})` : ''}`,
      ...(dueDay ? [`📅 កាលបរិច្ឆេទកំណត់បង់៖ ថ្ងៃទី ${dueDay} នៃខែ`] : []),
      `━━━━━━━━━━━━━━━━━━━━━━━━`,
      `សូមជម្រាបជូនបងប្អូនអ្នកជួលទាំងអស់ខាងក្រោម មេត្តាជួយពិនិត្យ និងទូទាត់វិក្កយបត្រខែនេះ៖`,
      ``
    ];

    pendingInvoices.forEach((inv, index) => {
      lines.push(`${index + 1}. បន្ទប់ ${inv.room} (${inv.tenantName})`);
      lines.push(`   👉 នៅខ្វះ៖ $${inv.balanceUsd.toFixed(2)} (≈ ${inv.balanceKhr.toLocaleString()} ៛)`);
    });

    lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`💰 សរុបទឹកប្រាក់ត្រូវប្រមូល៖ $${totalPendingUsd.toFixed(2)} (≈ ${Math.round(totalPendingUsd * exchangeRate).toLocaleString()} ៛)`);
    lines.push(``);
    lines.push(`🏦 គណនី ABA KHQR ទទួលប្រាក់៖`);
    lines.push(`• ឈ្មោះគណនី៖ ${abaAccountName}`);
    lines.push(`• លេខគណនី៖ ${abaAccountNumber}`);
    lines.push(``);
    lines.push(`📱 បងប្អូនអាចស្កេនស្លាក QR នៅមាត់ទ្វារបន្ទប់ដើម្បីពិនិត្យវិក្កយបត្រលម្អិត។`);
    lines.push(``);
    lines.push(`សូមអរគុណច្រើនចំពោះកិច្ចសហការ!`);

    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedMasterText(true);
    setTimeout(() => setCopiedMasterText(false), 2000);
  };

  const handlePrintReport = () => {
    const monthLabel = filteredInvoices[0]?.billingMonth || currentBillingMonth();
    const opened = printReport({
      title: isKh ? `របាយការណ៍វិក្កយបត្រ ${monthLabel}` : `Invoice report ${monthLabel}`,
      subtitle: property?.name
        ? [property.name, property.address].filter(Boolean).join(' · ')
        : 'BONTOB',
      columns: isKh
        ? ['បន្ទប់', 'អ្នកជួល', 'ខែ', 'សរុប ($)', 'បានបង់ ($)', 'នៅសល់ ($)', 'ស្ថានភាព']
        : ['Room', 'Tenant', 'Month', 'Total ($)', 'Paid ($)', 'Balance ($)', 'Status'],
      rows: filteredInvoices.map(inv => [
        inv.room,
        inv.tenantName,
        inv.billingMonth,
        inv.totalUsd.toFixed(2),
        inv.paidAmountUsd.toFixed(2),
        inv.balanceUsd.toFixed(2),
        inv.status,
      ]),
      summary: [
        { label: isKh ? 'សរុបគិតជាថ្លៃ' : 'Total billed', value: `$${stats.totalBilled.toFixed(2)}` },
        { label: isKh ? 'ប្រមូលបាន' : 'Collected', value: `$${stats.totalPaid.toFixed(2)}` },
        { label: isKh ? 'នៅសល់' : 'Outstanding', value: `$${stats.totalPending.toFixed(2)}` },
        { label: isKh ? 'អត្រាប្រមូល' : 'Collection rate', value: `${stats.collectionRate}%` },
      ],
      note: `${filteredInvoices.length} invoice(s) · generated ${new Date().toLocaleDateString('en-GB')}`,
    });
    if (!opened) toast.warning('Allow pop-ups to print or save this report as PDF.');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 w-full pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-border/40">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              {t.payments_title}
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-muted text-muted-foreground border border-border">
              <Wallet className="size-3 text-primary" />
              ABA KHQR
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {t.payments_subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="month"
            value={selectedMonth}
            onChange={(e) => {
              const nextMonth = e.target.value;
              setSelectedMonth(nextMonth);
              setLoading(true);
              fetchInvoices(nextMonth);
            }}
            className="h-9 w-36 rounded-lg border-border bg-background text-xs font-mono"
          />
          {pendingInvoices.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="h-9 px-3 rounded-lg border-border hover:bg-muted text-foreground text-xs font-medium gap-1.5 cursor-pointer"
              onClick={() => setBatchBroadcastOpen(true)}
              title={isKh ? 'ផ្ញើសាររំលឹកបង់ប្រាក់ជាកញ្ចប់តាម Telegram' : 'Batch Telegram Reminder Broadcast'}
            >
              <Send className="size-3.5 text-primary" />
              <span>{isKh ? `ផ្ញើរំលឹក Telegram (${pendingInvoices.length})` : `Batch Telegram (${pendingInvoices.length})`}</span>
            </Button>
          )}

          <Button
            size="sm"
            className="h-9 px-3.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold gap-1.5 shadow-2xs cursor-pointer"
            onClick={handleGenerateInvoices}
            disabled={generating}
          >
            <PlusCircle className="size-3.5" />
            {generating ? (isKh ? 'កំពុងបង្កើត...' : 'Generating...') : (isKh ? 'បង្កើតវិក្កយបត្រខែនេះ' : 'Generate Invoices')}
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="h-9 px-2.5 rounded-lg text-xs text-muted-foreground hover:text-foreground gap-1"
            onClick={handleApplyLateFees}
            disabled={applyingLateFees}
            title={isKh ? 'គិតថ្លៃយឺតតាមគោលការណ៍របស់អចលនទ្រព្យ' : 'Charge late fees on overdue invoices'}
          >
            <AlertCircle className="size-3.5" />
            {isKh ? 'ថ្លៃយឺត' : 'Late fees'}
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="h-9 px-2.5 rounded-lg text-xs text-muted-foreground hover:text-foreground gap-1"
            onClick={handlePrintReport}
            title={isKh ? 'បោះពុម្ព / ទាញយក PDF' : 'Print or save as PDF'}
          >
            <Printer className="size-3.5" />
            {isKh ? 'PDF' : 'Print'}
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="h-9 px-2.5 rounded-lg text-xs text-muted-foreground hover:text-foreground gap-1"
            onClick={() => fetchInvoices()}
          >
            <RefreshCcw className="size-3.5" />
            {t.refresh}
          </Button>
        </div>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard
          label={t.meters_total_billed}
          value={`$${stats.totalBilled.toFixed(2)}`}
          sub={`${stats.totalCount} ${t.unit} · ${currentBillingMonth().split('-').reverse().join('/')}`}
          icon={DollarSign}
          iconClassName="bg-primary/10 text-primary"
        />

        <MetricCard
          label={t.dash_kpi_collected_revenue}
          value={`$${stats.totalPaid.toFixed(2)}`}
          sub={`${Math.round(stats.totalPaid * exchangeRate).toLocaleString()} ៛ · ${stats.paidCount} ${t.paid}`}
          icon={CheckCircle2}
          iconClassName="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          valueClassName="text-emerald-700 dark:text-emerald-400"
          progress={stats.collectionRate}
          progressClassName="bg-emerald-500"
        />

        <MetricCard
          label={isKh ? 'នៅខ្វះមិនទាន់បង់' : 'Outstanding Balance'}
          value={`$${stats.totalPending.toFixed(2)}`}
          sub={`${Math.round(stats.totalPending * exchangeRate).toLocaleString()} ៛ · ${stats.totalCount - stats.paidCount} ${t.pending}`}
          icon={AlertCircle}
          iconClassName="bg-rose-500/10 text-rose-600 dark:text-rose-400"
          valueClassName="text-rose-700 dark:text-rose-400"
          footer={
            pendingInvoices.length > 0 ? (
              <button
                onClick={() => setBatchBroadcastOpen(true)}
                className="flex cursor-pointer items-center gap-1 text-[11px] font-medium text-primary hover:underline"
              >
                <Send className="size-2.5" />
                <span>{isKh ? 'ផ្ញើរំលឹកគ្រប់បន្ទប់ជំពាក់' : 'Broadcast to all pending'}</span>
              </button>
            ) : undefined
          }
        />

        <MetricCard
          label={isKh ? 'អត្រាប្រមូលប្រាក់' : 'Collection Rate'}
          value={`${stats.collectionRate}%`}
          sub={
            isKh
              ? `កាលបរិច្ឆេទកំណត់៖ ថ្ងៃទី ${property?.billing_day ?? 1} នៃខែ`
              : `Due date: the ${property?.billing_day ?? 1}${property?.billing_day === 1 ? 'st' : 'th'} of every month`
          }
          icon={Clock}
          iconClassName="bg-muted text-muted-foreground"
        />
      </div>

      <PaywayAlertsPanel />

      {/* Control Bar: Search and Status Filters */}
      <div className="p-2 border border-border bg-card rounded-xl shadow-2xs flex flex-col sm:flex-row gap-2.5 justify-between items-center">
        <div className="relative w-full sm:w-80">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={t.search_placeholder}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-9 text-xs rounded-lg bg-background border-border"
          />
        </div>

        <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-lg w-full sm:w-auto overflow-x-auto">
          {[
            { id: 'all', label: t.all },
            { id: 'Paid', label: t.paid },
            { id: 'Partial', label: isKh ? 'បង់ខ្លះ' : 'Partial' },
            { id: 'Pending', label: t.pending },
            { id: 'Overdue', label: isKh ? 'ហួសកំណត់' : 'Overdue' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSelectedStatus(tab.id)}
              className={cn(
                "px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap",
                selectedStatus === tab.id
                  ? "bg-background text-foreground shadow-2xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Invoices Table */}
      <Card className="border border-border rounded-xl bg-card shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-muted-foreground">
            {isKh ? 'កំពុងទាញយកទិន្នន័យវិក្កយបត្រ...' : 'Loading invoices...'}
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Receipt className="size-10 text-muted-foreground mx-auto" />
            <h3 className="font-semibold text-sm text-foreground">
              {isKh ? 'មិនទាន់មានវិក្កយបត្រនៅឡើយទេ' : 'No Invoices Found'}
            </h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              {isKh ? 'ចុចប៊ូតុង "បង្កើតវិក្កយបត្រខែនេះ" ដើម្បីបង្កើតវិក្កយបត្រស្វ័យប្រវត្តិតាមកុងទ័រភ្លើង-ទឹក និងតម្លៃបន្ទប់។' : 'Click "Generate Monthly Invoices" to automatically generate invoices from meter readings and room prices.'}
            </p>
            <Button size="sm" onClick={handleGenerateInvoices} className="text-xs rounded-xl">
              <PlusCircle className="size-3.5 mr-1" />
              {isKh ? 'បង្កើតវិក្កយបត្រខែនេះ' : 'Generate Monthly Invoices'}
            </Button>
          </div>
        ) : (
          <>
          <div className="hidden overflow-x-auto xl:block">
            {/* A nine-column ledger cannot be read on a phone: at 390px the
                columns collapse and names, phone numbers and amounts stack
                into vertical slivers. Small screens get cards instead. */}
            <table className="w-full min-w-[920px] text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-border/60 bg-muted/30 text-micro uppercase tracking-wider text-muted-foreground">
                  <th className="py-3 px-4">{t.meters_col_room_tenant}</th>
                  <th className="py-3 px-4">{t.dash_rev_room_rent}</th>
                  <th className="py-3 px-4">{t.dash_rev_electricity}</th>
                  <th className="py-3 px-4">{t.dash_rev_water}</th>
                  <th className="py-3 px-4">{t.dash_rev_garbage}</th>
                  <th className="py-3 px-4 text-right">{t.meters_col_total_due}</th>
                  <th className="py-3 px-4 text-center">{isKh ? 'ប្រមូលបាន / នៅខ្វះ' : 'Paid / Balance'}</th>
                  <th className="py-3 px-4 text-center">{t.status}</th>
                  <th className="py-3 px-4 text-right">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-muted/20 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center justify-center size-8 rounded-xl bg-primary/10 text-primary font-bold text-xs shrink-0 font-mono">
                          {inv.room}
                        </span>
                        <div>
                          <p className="font-semibold text-foreground text-xs leading-snug">{inv.tenantName}</p>
                          <p className="text-xs text-muted-foreground font-mono">{inv.tenantPhone}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs font-medium">${inv.rentAmount.toFixed(2)}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-muted-foreground">
                      ${inv.electricityCost.toFixed(2)} <span className="text-xs">({inv.electricityKwh}k)</span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-muted-foreground">
                      ${inv.waterCost.toFixed(2)} <span className="text-xs">({inv.waterM3}m³)</span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-muted-foreground">${inv.garbageCost.toFixed(2)}</td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="font-mono font-bold text-foreground text-xs">${inv.totalUsd.toFixed(2)}</div>
                      <div className="font-mono text-xs text-muted-foreground">{inv.totalKhr.toLocaleString()} ៛</div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="font-mono text-xs">
                        <span className="text-emerald-600 font-bold">${inv.paidAmountUsd.toFixed(2)}</span>
                        {inv.balanceUsd > 0 && (
                          <span className="text-rose-500 block text-xs">ខ្វះ: ${inv.balanceUsd.toFixed(2)}</span>
                        )}
                        {!!inv.daysPastDue && inv.balanceUsd > 0 && (
                          <span className="text-rose-500/80 block text-[10px] font-sans">
                            {inv.daysPastDue} {isKh ? 'ថ្ងៃយឺត' : 'days late'}
                          </span>
                        )}
                        {!!inv.receiptNumber && (
                          <span className="text-muted-foreground block text-[10px] font-sans">
                            {inv.receiptNumber}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <Badge
                        className={cn(
                          "text-xs font-medium border-none",
                          inv.status === 'Paid'
                            ? "bg-emerald-500/10 text-emerald-600"
                            : inv.status === 'Partial'
                            ? "bg-amber-500/10 text-amber-600"
                            : "bg-rose-500/10 text-rose-600"
                        )}
                      >
                        {inv.status === 'Paid'
                          ? `✓ ${t.paid}`
                          : inv.status === 'Partial'
                            ? (isKh ? 'បង់ខ្លះ' : 'Partial')
                            : inv.status === 'Overdue'
                              ? (isKh ? 'ហួសកំណត់' : 'Overdue')
                              : t.pending}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 px-2.5 rounded-lg text-xs font-medium border-border/80 gap-1 hover:bg-muted"
                          onClick={() => setSelectedInvoice(inv)}
                        >
                          <QrCode className="size-3.5 text-primary" />
                          KHQR
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 px-2.5 rounded-lg text-xs font-medium border-border/80 gap-1 hover:bg-muted"
                          onClick={() => setReceiptModalInvoice(inv)}
                          title={isKh ? 'មើលបង្កាន់ដៃទទួលប្រាក់' : 'View Payment Receipt'}
                        >
                          <Receipt className="size-3.5 text-emerald-600" />
                          {isKh ? 'បង្កាន់ដៃ' : 'Receipt'}
                        </Button>
                        <Button
                          size="sm"
                          variant={inv.status === 'Paid' ? 'ghost' : 'default'}
                          className={cn(
                            "h-9 px-2.5 rounded-lg text-xs font-medium",
                            inv.status === 'Paid'
                              ? "text-muted-foreground hover:bg-muted"
                              : "bg-emerald-600 hover:bg-emerald-700 text-white"
                          )}
                          onClick={() => openPaymentModal(inv)}
                        >
                          <FileCheck2 className="size-3.5 mr-1" />
                          {isKh ? 'កត់ត្រាបង់' : 'Record Pay'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-border/40 xl:hidden">
            {filteredInvoices.map((inv) => (
              <div key={inv.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 font-mono text-xs font-bold text-primary">
                      {inv.room}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold leading-snug text-foreground">
                        {inv.tenantName}
                      </p>
                      <p className="truncate font-mono text-[11px] text-muted-foreground">{inv.tenantPhone}</p>
                    </div>
                  </div>
                  <Badge
                    className={cn(
                      'shrink-0 border-none text-[11px] font-medium',
                      inv.status === 'Paid'
                        ? 'bg-emerald-500/10 text-emerald-600'
                        : inv.status === 'Partial'
                          ? 'bg-amber-500/10 text-amber-600'
                          : 'bg-rose-500/10 text-rose-600',
                    )}
                  >
                    {inv.status === 'Paid'
                      ? `✓ ${t.paid}`
                      : inv.status === 'Partial'
                        ? isKh ? 'បង់ខ្លះ' : 'Partial'
                        : inv.status === 'Overdue'
                          ? isKh ? 'ហួសកំណត់' : 'Overdue'
                          : t.pending}
                  </Badge>
                </div>

                <dl className="grid grid-cols-2 gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-[11px] font-mono tabular-nums">
                  <div>
                    <dt className="font-sans text-muted-foreground">{isKh ? 'ត្រូវបង់សរុប' : 'Total due'}</dt>
                    <dd className="font-semibold text-foreground">${inv.totalUsd.toFixed(2)}</dd>
                    <dd className="text-muted-foreground">{inv.totalKhr.toLocaleString()} ៛</dd>
                  </div>
                  <div className="text-right">
                    <dt className="font-sans text-muted-foreground">
                      {isKh ? 'បានបង់ / នៅខ្វះ' : 'Paid / balance'}
                    </dt>
                    <dd className="font-semibold text-emerald-600">${inv.paidAmountUsd.toFixed(2)}</dd>
                    <dd className={inv.balanceUsd > 0 ? 'text-rose-500' : 'text-muted-foreground'}>
                      {inv.balanceUsd > 0
                        ? `−$${inv.balanceUsd.toFixed(2)}`
                        : isKh ? 'គ្មាន' : 'settled'}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  <span>{isKh ? 'ថ្លៃជួល' : 'Rent'} ${inv.rentAmount.toFixed(2)}</span>
                  <span>⚡ {inv.electricityKwh} kWh · ${inv.electricityCost.toFixed(2)}</span>
                  <span>💧 {inv.waterM3} m³ · ${inv.waterCost.toFixed(2)}</span>
                  {!!inv.daysPastDue && inv.balanceUsd > 0 && (
                    <span className="font-medium text-rose-500">
                      {inv.daysPastDue} {isKh ? 'ថ្ងៃយឺត' : 'days late'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 flex-1 gap-1 rounded-lg px-2 text-xs font-medium"
                    onClick={() => setSelectedInvoice(inv)}
                  >
                    <QrCode className="size-3.5 text-primary" />
                    KHQR
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 flex-1 gap-1 rounded-lg px-2 text-xs font-medium"
                    onClick={() => setReceiptModalInvoice(inv)}
                  >
                    <Receipt className="size-3.5 text-emerald-600" />
                    {isKh ? 'បង្កាន់ដៃ' : 'Receipt'}
                  </Button>
                  <Button
                    size="sm"
                    variant={inv.status === 'Paid' ? 'ghost' : 'default'}
                    className={cn(
                      'h-9 flex-1 gap-1 rounded-lg px-2 text-xs font-medium',
                      inv.status === 'Paid'
                        ? 'text-muted-foreground hover:bg-muted'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700',
                    )}
                    onClick={() => openPaymentModal(inv)}
                  >
                    <FileCheck2 className="size-3.5" />
                    {isKh ? 'កត់ត្រាបង់' : 'Record'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
          </>
        )}
      </Card>

      {/* Record Payment (Full & Partial) Modal */}
      <Dialog open={!!paymentModalInvoice} onOpenChange={(open) => !open && setPaymentModalInvoice(null)}>
        <DialogContent className="max-w-md p-6 rounded-2xl bg-card border-border shadow-xl">
          {paymentModalInvoice && (
            <form onSubmit={handleRecordPaymentSubmit} className="space-y-4">
              <DialogHeader>
                <DialogTitle className="text-base font-bold flex items-center gap-2">
                  <CreditCard className="size-4 text-primary" />
                  {isKh ? `កត់ត្រាការបង់ប្រាក់ - បន្ទប់ ${paymentModalInvoice.room}` : `Record Payment - Room ${paymentModalInvoice.room}`}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  {paymentModalInvoice.tenantName} • {paymentModalInvoice.tenantPhone}
                </DialogDescription>
              </DialogHeader>

              {/* Bill Details Box */}
              <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{isKh ? 'វិក្កយបត្រសរុប (Total Billed):' : 'Total Billed:'}</span>
                  <span className="font-mono font-bold text-foreground">${paymentModalInvoice.totalUsd.toFixed(2)} ({paymentModalInvoice.totalKhr.toLocaleString()} ៛)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{isKh ? 'បានបង់ពីមុន (Previously Paid):' : 'Previously Paid:'}</span>
                  <span className="font-mono text-emerald-600 font-semibold">${paymentModalInvoice.paidAmountUsd.toFixed(2)}</span>
                </div>
                <div className="border-t border-border/40 pt-1 flex justify-between font-bold">
                  <span>{isKh ? 'នៅខ្វះ (Current Balance):' : 'Current Balance:'}</span>
                  <span className="font-mono text-rose-500">${paymentModalInvoice.balanceUsd.toFixed(2)}</span>
                </div>
              </div>

              {/* Payment Amount Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-foreground">
                    {isKh ? 'ចំនួនប្រាក់បង់ជាក់ស្ដែង:' : 'Payment Amount:'}
                  </label>
                  <div className="flex items-center rounded-lg border border-border bg-muted/40 p-0.5 text-[11px] font-semibold">
                    {(['USD', 'KHR'] as const).map((curr) => (
                      <button
                        key={curr}
                        type="button"
                        onClick={() => setPaymentCurrency(curr)}
                        className={cn(
                          'px-2 py-0.5 rounded-md transition-colors cursor-pointer',
                          paymentCurrency === curr
                            ? 'bg-background text-foreground shadow-2xs'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {curr === 'USD' ? '$ USD' : '៛ KHR'}
                      </button>
                    ))}
                  </div>
                </div>
                {paymentCurrency === 'USD' ? (
                  <div className="relative">
                    <DollarSign className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      max={paymentModalInvoice.balanceUsd}
                      value={paymentAmountUsd}
                      onChange={(e) => setPaymentAmountUsd(e.target.value)}
                      className="pl-9 h-10 font-mono text-sm rounded-xl font-bold"
                      placeholder="0.00"
                      required
                    />
                  </div>
                ) : (
                  <div className="relative">
                    <span className="text-sm font-bold absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">៛</span>
                    <Input
                      type="number"
                      step="100"
                      min="0"
                      value={paymentAmountKhr}
                      onChange={(e) => setPaymentAmountKhr(e.target.value)}
                      className="pl-8 h-10 font-mono text-sm rounded-xl font-bold"
                      placeholder="0"
                      required
                    />
                  </div>
                )}
                <p className="text-[11px] text-muted-foreground font-mono">
                  {paymentCurrency === 'USD'
                    ? `≈ ${Math.round((parseFloat(paymentAmountUsd) || 0) * exchangeRate).toLocaleString()} ៛`
                    : `≈ $${((parseFloat(paymentAmountKhr) || 0) / exchangeRate).toFixed(2)} USD`}
                </p>
              </div>

              {/* Payment Method Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  {isKh ? 'វិធីសាស្ត្រទូទាត់ (Payment Method):' : 'Payment Method:'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['ABA KHQR', 'ACLEDA', 'Wing', 'Cash'] as const).map((method) => (
                    <button
                      type="button"
                      key={method}
                      onClick={() => setPaymentMethod(method)}
                      className={cn(
                        "py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer",
                        paymentMethod === method
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-muted-foreground hover:bg-muted/40"
                      )}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  {isKh ? 'កំណត់សម្គាល់ (Notes):' : 'Notes:'}
                </label>
                <Input
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  placeholder={isKh ? 'ឧទាហរណ៍៖ បង់សាច់ប្រាក់នៅបន្ទប់ផ្ទាល់...' : 'e.g., Paid cash at the room...'}
                  className="h-9 text-xs rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPaymentModalInvoice(null)}
                  className="h-9 text-xs rounded-xl"
                >
                  {t.cancel}
                </Button>
                <Button
                  type="submit"
                  disabled={submittingPayment}
                  className="h-9 text-xs rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  {submittingPayment ? (isKh ? 'កំពុងរក្សាទុក...' : 'Saving...') : (isKh ? 'រក្សាទុកការបង់ប្រាក់' : 'Save Payment')}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* ABA KHQR Invoice Modal */}
      <Dialog open={!!selectedInvoice} onOpenChange={(open) => !open && setSelectedInvoice(null)}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-card border-border/80 shadow-2xl">
          {selectedInvoice && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-bold font-mono">
                    {selectedInvoice.room}
                  </div>
                  <div>
                    <DialogTitle className="font-bold text-sm text-foreground">
                      {isKh ? `វិក្កយបត្របន្ទប់ ${selectedInvoice.room}` : `Invoice Room ${selectedInvoice.room}`}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground">{selectedInvoice.tenantName}</DialogDescription>
                  </div>
                </div>
                <Badge
                  className={cn(
                    "text-xs font-medium border-none",
                    selectedInvoice.status === 'Paid'
                      ? "bg-emerald-500/10 text-emerald-600"
                      : "bg-amber-500/10 text-amber-600"
                  )}
                >
                  {selectedInvoice.status === 'Paid' ? (isKh ? 'បានបង់រួច' : 'Paid') : (isKh ? 'រង់ចាំទូទាត់' : 'Pending')}
                </Badge>
              </div>

              {/* Itemized Breakdown */}
              <div className="bg-muted/30 rounded-2xl p-3.5 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{isKh ? 'ថ្លៃបន្ទប់ជួល (Room Rent):' : 'Room Rent:'}</span>
                  <span className="font-mono font-medium">${selectedInvoice.rentAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {isKh ? `ថ្លៃភ្លើង (${selectedInvoice.electricityKwh} kWh × 1,000៛):` : `Electricity (${selectedInvoice.electricityKwh} kWh):`}
                  </span>
                  <span className="font-mono font-medium">${selectedInvoice.electricityCost.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {isKh ? `ថ្លៃទឹក (${selectedInvoice.waterM3} m³ × 2,000៛):` : `Water (${selectedInvoice.waterM3} m³):`}
                  </span>
                  <span className="font-mono font-medium">${selectedInvoice.waterCost.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{isKh ? 'ថ្លៃសំរាម & សេវា (5,000៛):' : 'Garbage & Service:'}</span>
                  <span className="font-mono font-medium">${selectedInvoice.garbageCost.toFixed(2)}</span>
                </div>
                <div className="border-t border-border/60 pt-2 flex justify-between items-center font-bold text-sm">
                  <span className="text-foreground">{isKh ? 'សរុបត្រូវបង់ (Total Due):' : 'Total Due:'}</span>
                  <div className="text-right">
                    <span className="font-mono text-primary">${selectedInvoice.totalUsd.toFixed(2)}</span>
                    <span className="block text-xs font-normal text-muted-foreground font-mono">
                      ~ {selectedInvoice.totalKhr.toLocaleString()} ៛
                    </span>
                  </div>
                </div>
              </div>

              {/* ABA Bakong KHQR Badge & QR Box */}
              <div className="border border-border/80 rounded-2xl p-4 bg-background text-center space-y-2.5">
                <div className="flex items-center justify-center gap-2">
                  <div className="h-6 px-2.5 rounded-md bg-[#D91B24] text-white font-black text-xs tracking-wider flex items-center justify-center">
                    KHQR
                  </div>
                  <span className="text-xs font-semibold text-muted-foreground">Bakong / ABA Mobile</span>
                </div>

                <div className="mx-auto size-44 bg-white p-3 rounded-2xl border border-border shadow-xs flex items-center justify-center">
                  <div className="relative size-full flex flex-col items-center justify-center border border-dashed border-gray-300 rounded-xl bg-gray-50/50 p-2">
                    <QrCode className="size-28 text-slate-800" strokeWidth={1.5} />
                    <span className="text-micro font-bold tracking-widest text-[#D91B24] uppercase mt-1">
                      ABA PAY
                    </span>
                  </div>
                </div>

                <div className="space-y-1 text-xs">
                  <p className="font-bold text-foreground">{abaAccountName}</p>
                  <p className="font-mono text-xs text-muted-foreground tracking-wider flex items-center justify-center gap-1.5">
                    {abaAccountNumber}
                    <button
                      onClick={handleCopyAccount}
                      className="p-1 hover:bg-muted rounded transition-colors text-primary"
                    >
                      {copiedAccount ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
                    </button>
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2 pt-2">
                <Button
                  variant="outline"
                  className="rounded-xl h-10 text-xs font-medium gap-1.5 border-border/80 hover:bg-muted/60"
                  onClick={() => handleCopyTelegram(selectedInvoice)}
                >
                  <Send className="size-3.5 text-sky-500" />
                  {copiedTelegram ? (isKh ? 'បានចម្លង!' : 'Copied!') : (isKh ? 'ផ្ញើ Telegram' : 'Share Telegram')}
                </Button>
                <Button
                  className="rounded-xl h-10 text-xs font-semibold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => {
                    setSelectedInvoice(null);
                    openPaymentModal(selectedInvoice);
                  }}
                >
                  <CheckCircle2 className="size-3.5" />
                  {isKh ? 'កត់ត្រាបង់ប្រាក់' : 'Record Pay'}
                </Button>
              </div>

              {selectedInvoice.paidAmountUsd > 0 && (
                <div className="pt-1">
                  <Button
                    variant="outline"
                    className="w-full rounded-xl h-9 text-xs font-semibold gap-1.5 border-border"
                    onClick={() => {
                      const inv = selectedInvoice;
                      setSelectedInvoice(null);
                      setReceiptModalInvoice(inv);
                    }}
                  >
                    <Receipt className="size-3.5 text-emerald-600" />
                    {isKh ? 'មើលបង្កាន់ដៃទទួលប្រាក់ផ្លូវការ' : 'View Official Payment Receipt'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Official Cambodian Rent Payment Receipt Modal */}
      <Dialog open={!!receiptModalInvoice} onOpenChange={(open) => !open && setReceiptModalInvoice(null)}>
        <DialogContent className="max-w-lg p-6 rounded-2xl bg-card border-border shadow-2xl">
          {receiptModalInvoice && (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-border/80 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="size-9 rounded-xl bg-primary/10 text-primary font-bold flex items-center justify-center text-sm font-mono">
                      {receiptModalInvoice.room}
                    </span>
                    <div>
                      <DialogTitle className="font-bold text-base text-foreground">
                        {isKh ? 'បង្កាន់ដៃទទួលប្រាក់ឈ្នួលបន្ទប់' : 'Official Payment Receipt'}
                      </DialogTitle>
                      <DialogDescription className="text-xs text-muted-foreground">
                        {property?.name || '—'} • {property?.phone || '—'}
                      </DialogDescription>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <Badge variant="outline" className="font-mono text-xs font-bold text-emerald-600 bg-emerald-500/10 border-emerald-500/20">
                    {receiptModalInvoice.status === 'Paid' ? 'PAID / បានទូទាត់រួច' : 'PARTIAL / បង់ខ្លះ'}
                  </Badge>
                  <p className="text-xs text-muted-foreground font-mono mt-1">
                    {receiptModalInvoice.receiptNumber ?? '—'}
                  </p>
                </div>
              </div>

              {/* Receipt Metadata */}
              <div className="grid grid-cols-2 gap-3 text-xs bg-muted/30 p-3.5 rounded-xl border border-border/60">
                <div>
                  <span className="text-muted-foreground block text-xs">{isKh ? 'ឈ្មោះអ្នកជួល (Resident):' : 'Resident Name:'}</span>
                  <span className="font-bold text-foreground">{receiptModalInvoice.tenantName}</span>
                  <span className="text-muted-foreground font-mono block text-xs">{receiptModalInvoice.tenantPhone}</span>
                </div>
                <div className="text-right">
                  <span className="text-muted-foreground block text-xs">{isKh ? 'កាលបរិច្ឆេទ & ខែ:' : 'Month & Date:'}</span>
                  <span className="font-bold text-foreground font-mono">{receiptModalInvoice.billingMonth}</span>
                  <span className="text-muted-foreground block text-xs">{receiptModalInvoice.paidDate ?? '—'}</span>
                </div>
              </div>

              {/* Itemized Table */}
              <div className="border border-border/60 rounded-xl overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-muted/50 border-b border-border/60 text-xs text-muted-foreground font-semibold">
                    <tr>
                      <th className="py-2.5 px-3">{isKh ? 'បរិយាយសេវា' : 'Description'}</th>
                      <th className="py-2.5 px-3 text-center">{isKh ? 'បរិមាណ' : 'Qty'}</th>
                      <th className="py-2.5 px-3 text-right">{isKh ? 'ទឹកប្រាក់ ($)' : 'Amount ($)'}</th>
                      <th className="py-2.5 px-3 text-right">{isKh ? 'ស្មើប្រាក់រៀល' : 'Amount (៛)'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40 font-mono">
                    <tr>
                      <td className="py-2.5 px-3 font-sans font-medium text-foreground">{isKh ? 'ថ្លៃបន្ទប់ប្រចាំខែ' : 'Room Rent'}</td>
                      <td className="py-2.5 px-3 text-center">1 {isKh ? 'ខែ' : 'mo'}</td>
                      <td className="py-2.5 px-3 text-right">${receiptModalInvoice.rentAmount.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right">{(receiptModalInvoice.rentAmount * exchangeRate).toLocaleString()} ៛</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-sans font-medium text-foreground">{isKh ? 'ថ្លៃភ្លើងអគ្គិសនី' : 'Electricity (EDC)'}</td>
                      <td className="py-2.5 px-3 text-center">{receiptModalInvoice.electricityKwh} kWh</td>
                      <td className="py-2.5 px-3 text-right">${receiptModalInvoice.electricityCost.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right">{(receiptModalInvoice.electricityKwh * 1000).toLocaleString()} ៛</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-sans font-medium text-foreground">{isKh ? 'ថ្លៃទឹកស្អាត' : 'Water (PPWSA)'}</td>
                      <td className="py-2.5 px-3 text-center">{receiptModalInvoice.waterM3} m³</td>
                      <td className="py-2.5 px-3 text-right">${receiptModalInvoice.waterCost.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right">{(receiptModalInvoice.waterM3 * 2000).toLocaleString()} ៛</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-sans font-medium text-foreground">{isKh ? 'សេវាសំរាម & ថែទាំ' : 'Garbage & Service'}</td>
                      <td className="py-2.5 px-3 text-center">1 {isKh ? 'កញ្ចប់' : 'flat'}</td>
                      <td className="py-2.5 px-3 text-right">${receiptModalInvoice.garbageCost.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right">5,000 ៛</td>
                    </tr>
                  </tbody>
                  <tfoot className="border-t border-border bg-muted/20 font-mono font-bold text-xs">
                    <tr>
                      <td colSpan={2} className="py-2.5 px-3 font-sans text-foreground">{isKh ? 'សរុបវិក្កយបត្រ (Total Billed):' : 'Total Billed:'}</td>
                      <td className="py-2.5 px-3 text-right text-foreground">${receiptModalInvoice.totalUsd.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right text-foreground">{receiptModalInvoice.totalKhr.toLocaleString()} ៛</td>
                    </tr>
                    <tr className="text-emerald-600 bg-emerald-500/5">
                      <td colSpan={2} className="py-2 px-3 font-sans">{isKh ? '✓ ប្រាក់បានបង់ (Amount Paid):' : '✓ Amount Paid:'}</td>
                      <td className="py-2 px-3 text-right">${receiptModalInvoice.paidAmountUsd.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right">{(Math.round(receiptModalInvoice.paidAmountUsd * exchangeRate)).toLocaleString()} ៛</td>
                    </tr>
                    {receiptModalInvoice.balanceUsd > 0 && (
                      <tr className="text-rose-500 bg-rose-500/5">
                        <td colSpan={2} className="py-2 px-3 font-sans">{isKh ? '⚠️ នៅខ្វះ (Remaining Balance):' : '⚠️ Remaining Balance:'}</td>
                        <td className="py-2 px-3 text-right">${receiptModalInvoice.balanceUsd.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right">{(Math.round(receiptModalInvoice.balanceUsd * exchangeRate)).toLocaleString()} ៛</td>
                      </tr>
                    )}
                  </tfoot>
                </table>
              </div>

              {/* Payment ledger: every payment, with the receipt it produced */}
              {receiptPayments.length > 0 && (
                <div className="border border-border/60 rounded-xl overflow-hidden">
                  <div className="px-3 py-2 bg-muted/40 border-b border-border/60 text-xs font-semibold text-foreground">
                    {isKh ? 'ប្រវត្តិការទូទាត់' : 'Payment history'}
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead className="text-[10px] uppercase tracking-wider text-muted-foreground bg-muted/20">
                      <tr>
                        <th className="py-1.5 px-3">{isKh ? 'បង្កាន់ដៃ' : 'Receipt'}</th>
                        <th className="py-1.5 px-3">{isKh ? 'កាលបរិច្ឆេទ' : 'Date'}</th>
                        <th className="py-1.5 px-3">{isKh ? 'វិធី' : 'Method'}</th>
                        <th className="py-1.5 px-3 text-right">{isKh ? 'ទឹកប្រាក់' : 'Amount'}</th>
                        <th className="py-1.5 px-3 text-right">{''}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40 font-mono">
                      {receiptPayments.map((payment) => (
                        <tr key={payment.id} className={cn(payment.voided_at && 'opacity-50 line-through')}>
                          <td className="py-1.5 px-3">{payment.receipt_number}</td>
                          <td className="py-1.5 px-3">
                            {new Date(payment.received_at).toLocaleDateString('en-GB')}
                          </td>
                          <td className="py-1.5 px-3 font-sans text-muted-foreground">{payment.method}</td>
                          <td className="py-1.5 px-3 text-right">
                            ${Number(payment.amount_usd).toFixed(2)}
                          </td>
                          <td className="py-1.5 px-3 text-right">
                            {!payment.voided_at && (
                              <button
                                type="button"
                                onClick={() => handleVoidPayment(payment.id, payment.receipt_number)}
                                className="text-[10px] font-sans font-medium text-rose-500 hover:underline cursor-pointer"
                              >
                                {isKh ? 'បោះបង់' : 'Void'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Landlord Payment Info & Verification Note */}
              <div className="flex items-center justify-between text-xs text-muted-foreground p-3 rounded-xl border border-border/60 bg-background">
                <div>
                  <span className="font-semibold text-foreground">{isKh ? 'វិធីទូទាត់ប្រាក់៖' : 'Payment Method:'}</span> {receiptPayments.find((p) => !p.voided_at)?.method ?? (receiptModalInvoice.paidAmountUsd > 0 ? 'Recorded' : 'Pending')}
                  <div className="font-mono text-xs">ABA: {abaAccountName} ({abaAccountNumber})</div>
                </div>
                <div className="text-right">
                  <span className="font-semibold text-foreground">{isKh ? 'ហត្ថលេខាម្ចាស់ផ្ទះ' : 'Landlord Signature'}</span>
                  <div className="text-xs text-emerald-600 font-bold">✓ {abaAccountName || '—'} (Confirmed)</div>
                </div>
              </div>

              {/* Actions: Print & Telegram Share */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
                <Button
                  variant="outline"
                  onClick={() => window.print()}
                  className="rounded-xl h-9 text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  {isKh ? 'បោះពុម្ពបង្កាន់ដៃ' : 'Print Receipt'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleCopyTelegram(receiptModalInvoice)}
                  className="rounded-xl h-9 text-xs font-semibold gap-1.5 text-sky-600 hover:bg-sky-50 cursor-pointer"
                >
                  <Send className="size-3.5" />
                  {copiedTelegram ? (isKh ? 'បានចម្លង!' : 'Copied!') : (isKh ? 'ផ្ញើ Telegram' : 'Share Telegram')}
                </Button>
                <Button
                  onClick={() => setReceiptModalInvoice(null)}
                  className="rounded-xl h-9 text-xs font-semibold cursor-pointer"
                >
                  {isKh ? 'បិទ' : 'Close'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* =========================================================================
          BATCH BROADCAST TELEGRAM MODAL (ផ្ញើសាររំលឹកបង់ប្រាក់ជាកញ្ចប់)
         ========================================================================= */}
      <Dialog open={batchBroadcastOpen} onOpenChange={setBatchBroadcastOpen}>
        <DialogContent className="max-w-2xl p-6 rounded-2xl bg-card border-border shadow-2xl max-h-[90vh] flex flex-col">
          <DialogHeader className="space-y-1.5 pb-3 border-b border-border/60">
            <div className="flex items-center justify-between">
              <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <Send className="size-4.5 text-sky-500" />
                <span>{isKh ? 'ផ្ញើសាររំលឹកបង់ប្រាក់ជាកញ្ចប់ (Batch Telegram Reminder)' : 'Batch Telegram Reminder Broadcast'}</span>
              </DialogTitle>
              <Badge className="bg-rose-500/10 text-rose-600 border-rose-500/20 text-xs px-2.5 py-0.5 font-mono">
                {pendingInvoices.length} {isKh ? 'បន្ទប់ជំពាក់' : 'Pending Rooms'}
              </Badge>
            </div>
            <DialogDescription className="text-xs text-muted-foreground">
              {isKh
                ? 'ដោះស្រាយការលំបាកចុចផ្ញើម្តងមួយបន្ទប់៖ ផ្ញើតាមជួរលំដាប់លំដោយរហ័ស ឬចម្លងសារសរុបទាំងអស់ចូលក្នុង Telegram Group បន្ទប់ជួលក្នុងពេលតែមួយ។'
                : 'Send reminders sequentially to each tenant or copy a master announcement for your property Telegram group.'}
            </DialogDescription>
          </DialogHeader>

          {/* Quick Metrics & Progress */}
          <div className="grid grid-cols-3 gap-3 py-2.5">
            <div className="p-3 rounded-xl bg-muted/30 border border-border/70">
              <span className="text-micro text-muted-foreground uppercase font-semibold block">{isKh ? 'ចំនួនបន្ទប់នៅខ្វះ' : 'Pending Units'}</span>
              <div className="text-base font-bold font-mono text-foreground mt-0.5">
                {pendingInvoices.length} <span className="text-xs text-muted-foreground font-normal">/ {invoices.length}</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-muted/30 border border-border/70">
              <span className="text-micro text-muted-foreground uppercase font-semibold block">{isKh ? 'ទឹកប្រាក់នៅសល់សរុប' : 'Total Outstanding'}</span>
              <div className="text-base font-bold font-mono text-rose-600 dark:text-rose-400 mt-0.5">
                ${totalPendingUsd.toFixed(2)}
              </div>
              <div className="text-xs text-muted-foreground font-mono">
                ≈ {Math.round(totalPendingUsd * exchangeRate).toLocaleString()} ៛
              </div>
            </div>

            <div className="p-3 rounded-xl bg-muted/30 border border-border/70">
              <span className="text-micro text-muted-foreground uppercase font-semibold block">{isKh ? 'វឌ្ឍនភាពផ្ញើរំលឹក' : 'Reminders Sent'}</span>
              <div className="text-base font-bold font-mono text-foreground mt-0.5">
                {sentCount} / {pendingInvoices.length}
              </div>
              <div className="text-xs text-muted-foreground font-mono">
                {pendingInvoices.length > 0 ? Math.round((sentCount / pendingInvoices.length) * 100) : 100}% {isKh ? 'រួចរាល់' : 'Done'}
              </div>
            </div>
          </div>

          {/* Master Copy Announcement Box */}
          <div className="p-3.5 rounded-xl bg-muted/40 border border-border/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Users className="size-3.5 text-primary" />
                <span>{isKh ? 'សារសេចក្តីជូនដំណឹងរួម (សម្រាប់ផុសក្នុង Group Telegram)' : 'Master Announcement (For Property Group)'}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                {isKh ? 'ចម្លងសារសរុបបន្ទប់ជំពាក់ទាំងអស់ និងលេខគណនី ABA KHQR តែមួយចុច' : 'Copy combined list of pending rooms and ABA payment details in one click.'}
              </p>
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={handleCopyMasterReminder}
              className="h-9 px-3 rounded-lg border-border hover:bg-muted text-foreground text-xs font-medium gap-1.5 cursor-pointer shrink-0"
            >
              {copiedMasterText ? (
                <>
                  <Check className="size-3.5 text-emerald-600" />
                  <span className="text-emerald-600 font-semibold">{isKh ? 'បានចម្លង!' : 'Copied!'}</span>
                </>
              ) : (
                <>
                  <Copy className="size-3.5" />
                  <span>{isKh ? 'ចម្លងសារសរុប' : 'Copy Master List'}</span>
                </>
              )}
            </Button>
          </div>

          {/* Scrollable Tenant Dispatch Queue */}
          <div className="flex-1 overflow-y-auto space-y-2.5 my-2 pr-1 divide-y divide-border/40 min-h-[160px]">
            {pendingInvoices.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <CheckCircle2 className="size-10 text-emerald-600 mx-auto" />
                <h4 className="text-sm font-bold text-foreground">
                  {isKh ? 'អបអរសាទរ! គ្រប់បន្ទប់បានបង់ប្រាក់រួចរាល់ទាំងអស់' : 'All Rooms Paid in Full!'}
                </h4>
                <p className="text-xs text-muted-foreground">
                  {isKh ? 'គ្មានបន្ទប់ណាជំពាក់ប្រាក់សម្រាប់ខែនេះឡើយ។' : 'No outstanding balances for this billing period.'}
                </p>
              </div>
            ) : (
              pendingInvoices.map((inv) => {
                const isSent = !!sentReminders[inv.id];
                const telegramUrl = getIndividualTelegramUrl(inv);

                return (
                  <div key={inv.id} className="pt-2.5 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-muted/30 transition-colors">
                    {/* Room & Tenant Info */}
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "size-10 rounded-xl font-mono font-bold text-sm flex items-center justify-center shrink-0 border",
                        isSent
                          ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                          : "bg-primary/10 text-primary border-primary/20"
                      )}>
                        {inv.room}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-foreground">{inv.tenantName}</span>
                          {isSent && (
                            <Badge className="bg-emerald-500/15 text-emerald-600 border-none text-micro px-1.5 py-0 flex items-center gap-0.5">
                              <Check className="size-2.5" />
                              <span>{isKh ? 'បានរំលឹក' : 'Sent'}</span>
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5 font-mono">
                          <span>{inv.tenantPhone}</span>
                          <span>•</span>
                          <span>បន្ទប់: ${inv.rentAmount}</span>
                          <span>•</span>
                          <span>ភ្លើង: {inv.electricityKwh}k</span>
                          <span>•</span>
                          <span>ទឹក: {inv.waterM3}m³</span>
                        </div>
                      </div>
                    </div>

                    {/* Amount & Actions */}
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-xs font-bold font-mono text-rose-600">
                          ${inv.balanceUsd.toFixed(2)}
                        </div>
                        <div className="text-xs text-muted-foreground font-mono">
                          ≈ {inv.balanceKhr.toLocaleString()} ៛
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {/* 1-Click Send Telegram */}
                        <a
                          href={telegramUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => {
                            setSentReminders(prev => ({ ...prev, [inv.id]: true }));
                          }}
                        >
                          <Button
                            size="sm"
                            className={cn(
                              "h-9 px-2.5 rounded-lg text-xs font-semibold gap-1 cursor-pointer",
                              isSent
                                ? "bg-muted text-muted-foreground hover:bg-muted/80"
                                : "bg-primary hover:bg-primary/90 text-primary-foreground shadow-2xs"
                            )}
                          >
                            <Send className="size-3" />
                            <span>{isSent ? (isKh ? 'ផ្ញើម្តងទៀត' : 'Resend') : (isKh ? 'ផ្ញើ Telegram' : 'Send')}</span>
                          </Button>
                        </a>

                        {/* Copy Individual Reminder */}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleCopySingleReminder(inv)}
                          className="h-9 px-2 rounded-lg text-xs border-border hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                          title={isKh ? 'ចម្លងសារបន្ទប់នេះ' : 'Copy message'}
                        >
                          {copiedSingleRoom === inv.id ? (
                            <Check className="size-3 text-emerald-600" />
                          ) : (
                            <Copy className="size-3" />
                          )}
                        </Button>

                        {/* Shortcut to Record Payment */}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setBatchBroadcastOpen(false);
                            openPaymentModal(inv);
                          }}
                          className="h-9 px-2 rounded-lg text-xs text-emerald-600 hover:bg-emerald-500/10 cursor-pointer"
                          title={isKh ? 'កត់ត្រាបង់លុយភ្លាមៗ' : 'Record payment'}
                        >
                          <FileCheck2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Modal Footer */}
          <div className="pt-3 border-t border-border/60 flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-foreground">{isKh ? 'គណនី ABA ទទួលប្រាក់៖' : 'ABA Account:'}</span>
              <span className="font-mono text-primary font-bold">{abaAccountNumber} ({abaAccountName})</span>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setBatchBroadcastOpen(false)}
              className="h-9 px-3 rounded-lg text-xs cursor-pointer"
            >
              {isKh ? 'បិទផ្ទាំង' : 'Close'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { currentBillingMonth } from '@/lib/billing';
import { utilityCostKhr, type TariffMode } from '@/lib/billing/tariffs';
import { Zap, Droplets, Search, CheckCircle2, Copy, Check, Building2, SlidersHorizontal, QrCode, DollarSign, RefreshCw, Save, Calendar, Send, FileCheck2, LayoutGrid, List, RotateCcw, Phone, Receipt } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useMediaQuery } from '@/hooks/use-media-query';

/** Raw row from `/api/meters`: numeric columns arrive as strings from Postgres. */
interface MeterRoomRow {
  id: string;
  roomNumber: string;
  floor: number | string | null;
  tenantName: string | null;
  tenantPhone: string | null;
  roomPriceUsd: number | string | null;
  electricOld: number | string | null;
  electricNew: number | string | null;
  waterOld: number | string | null;
  waterNew: number | string | null;
  status: string | null;
  invoice?: {
    id?: string;
    total_usd?: number | string | null;
    total_khr?: number | string | null;
    payment_method?: string | null;
  } | null;
}
import { useLanguage } from '@/contexts/language-context';
import { useConfirm } from '@/contexts/confirm-context';

export interface RoomMeterRecord {
  id: string;
  invoiceId?: string;
  invoiceTotalUsd?: number;
  invoiceTotalKhr?: number;
  roomNumber: string;
  floor: number;
  tenantName: string;
  phone: string;
  roomRentUSD: number;
  electricity: {
    oldReading: number;
    newReading: number;
  };
  water: {
    oldReading: number;
    newReading: number;
  };
  garbageFeeKHR: number;
  status: 'Paid' | 'Unpaid' | 'Pending';
  paidMethod?: 'ABA KHQR' | 'Cash' | 'Acleda';
}

// Helpers to cleanly strip bilingual dictionary parentheses
function formatLocalizedName(rawName: string | undefined | null, isKh: boolean): string {
  if (!rawName) return isKh ? 'ភ្ញៀវ' : 'Guest';
  const hasKhmer = (str: string) => /[\u1780-\u17FF]/.test(str);
  if (rawName.includes('(')) {
    const parts = rawName.split(/\s*\((.*?)\)/).filter(Boolean);
    if (parts.length >= 2) {
      const khPart = parts.find(p => hasKhmer(p)) || parts[0];
      const enPart = parts.find(p => !hasKhmer(p)) || parts[parts.length - 1];
      return (isKh ? khPart : enPart).trim();
    }
  }
  return rawName.replace(/\s*\([^)]*\)/g, '').trim();
}

function formatLocalizedProperty(rawName: string | undefined | null, isKh: boolean): string {
  if (!rawName) return isKh ? 'ផ្ទះជួលរបស់អ្នក' : 'Your property';
  const hasKhmer = (str: string) => /[\u1780-\u17FF]/.test(str);
  if (rawName.includes('(')) {
    const parts = rawName.split(/\s*\((.*?)\)/).filter(Boolean);
    if (parts.length >= 2) {
      const khPart = parts.find(p => hasKhmer(p)) || parts[0];
      const enPart = parts.find(p => !hasKhmer(p)) || parts[parts.length - 1];
      return (isKh ? khPart : enPart).trim();
    }
  }
  return rawName.replace(/\s*\([^)]*\)/g, '').trim();
}

export function MetersManagement({
  title,
}: {
  title?: string;
  tier?: string;
}) {
  const { t, language } = useLanguage();
  const confirm = useConfirm();
  const isKh = language === 'kh';

  // Dynamic clean title
  const pageTitle = (title && !title.includes('(')) ? title : (isKh ? 'កត់ត្រាកុងទ័រភ្លើង-ទឹក' : 'Utility Meter Readings');

  // Utility Rates in Cambodia (EDC, PPWSA, Fixed Waste, Exchange Rate)
  const [electricityRateKHR, setElectricityRateKHR] = useState<number>(1000);
  const [waterRateKHR, setWaterRateKHR] = useState<number>(2000);
  const [garbageRateKHR, setGarbageRateKHR] = useState<number>(4000);
  const [exchangeRate, setExchangeRate] = useState<number>(4100);

  // Property Details
  const [propertyInfo, setPropertyInfo] = useState<{
    id?: string;
    rawName: string;
    abaAccountName: string;
    abaAccountNumber: string;
    phone?: string;
  }>({
    // Empty until the real property loads — no invented owner details.
    rawName: '',
    abaAccountName: '',
    abaAccountNumber: '',
  });
  const [isSavingProperty, setIsSavingProperty] = useState(false);
  const [propertySaveSuccess, setPropertySaveSuccess] = useState(false);

  const [records, setRecords] = useState<RoomMeterRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFloor, setSelectedFloor] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards' | null>(null);

  // The 7-column editable table is too wide for an iPad (especially with the
  // sidebar open), so default to the card view below the desktop breakpoint.
  // An explicit toggle choice still wins.
  const isTablet = useMediaQuery('(max-width: 1279px)');
  const activeViewMode = viewMode ?? (isTablet ? 'cards' : 'table');

  const [selectedRecord, setSelectedRecord] = useState<RoomMeterRecord | null>(null);
  const [copiedSlip, setCopiedSlip] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [showRateSettings, setShowRateSettings] = useState(false);
  const [electricTariffMode, setElectricTariffMode] = useState<TariffMode>('flat');
  const [waterTariffMode, setWaterTariffMode] = useState<TariffMode>('flat');
  const [billingMonth] = useState(currentBillingMonth());

  // 1. Fetch live rooms and meter readings
  const fetchMeters = useCallback(() => {
    return fetch(`/api/meters?month=${billingMonth}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.rooms) {
        const mapped: RoomMeterRecord[] = data.rooms.map((r: MeterRoomRow) => ({
          id: r.id,
          invoiceId: r.invoice?.id || undefined,
          invoiceTotalUsd: r.invoice?.total_usd !== undefined && r.invoice?.total_usd !== null ? Number(r.invoice.total_usd) : undefined,
          invoiceTotalKhr: r.invoice?.total_khr !== undefined && r.invoice?.total_khr !== null ? Number(r.invoice.total_khr) : undefined,
          roomNumber: r.roomNumber.replace(/^Room\s*/i, ''),
          floor: r.floor || 1,
          tenantName: r.tenantName || (isKh ? 'គ្មានអ្នកជួល' : 'Vacant'),
          phone: r.tenantPhone || '',
          roomRentUSD: r.roomPriceUsd || 0,
          electricity: {
            oldReading: r.electricOld || 0,
            newReading: r.electricNew || r.electricOld || 0,
          },
          water: {
            oldReading: r.waterOld || 0,
            newReading: r.waterNew || r.waterOld || 0,
          },
          garbageFeeKHR: data.rates?.garbageFeeKhr || 4000,
          status: r.status === 'paid' ? 'Paid' : 'Unpaid',
          paidMethod: r.invoice?.payment_method || undefined,
        }));
        setRecords(mapped);

        if (data.property) {
          setPropertyInfo({
            id: data.property.id,
            rawName: data.property.name || '',
            abaAccountName: data.property.abaAccountName || '',
            abaAccountNumber: data.property.abaAccountNumber || '',
            phone: data.property.phone,
          });
        }

        if (data.rates) {
          setElectricityRateKHR(data.rates.electricRateKhr || 1000);
          setWaterRateKHR(data.rates.waterRateKhr || 2000);
          setElectricTariffMode((data.rates.electricTariffMode as TariffMode) || 'flat');
          setWaterTariffMode((data.rates.waterTariffMode as TariffMode) || 'flat');
          setGarbageRateKHR(data.rates.garbageFeeKhr || 4000);
          setExchangeRate(data.rates.exchangeRate || 4100);
        }
        }
      })
      .catch((err) => {
        console.error('Failed to load meters:', err);
      })
      .finally(() => setIsLoading(false));
  }, [billingMonth, isKh]);

  useEffect(() => {
    fetchMeters();
  }, [fetchMeters]);

  // 2. Save property and rates settings
  const handleSavePropertySettings = async () => {
    try {
      setIsSavingProperty(true);
      const res = await fetch('/api/properties', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: propertyInfo.rawName,
          abaAccountName: propertyInfo.abaAccountName,
          abaAccountNumber: propertyInfo.abaAccountNumber,
          electricRateKhr: electricityRateKHR,
          waterRateKhr: waterRateKHR,
          garbageFeeKhr: garbageRateKHR,
          exchangeRate: exchangeRate,
        }),
      });
      if (res.ok) {
        setPropertySaveSuccess(true);
        setTimeout(() => setPropertySaveSuccess(false), 3000);
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || (isKh ? 'មិនអាចរក្សាទុកការកំណត់បានទេ' : 'Could not save the settings'));
      }
    } catch (err) {
      console.error('Failed to update property settings:', err);
    } finally {
      setIsSavingProperty(false);
    }
  };

  // 3. Save batch meter readings with validation & authorized correction workflow
  const handleSaveReadings = async () => {
    try {
      setIsSaving(true);

      // Validate that current readings cannot be lower than previous readings without explicit landlord authorization
      const hasLowerReadings = records.some(
        (r) =>
          (r.electricity.newReading > 0 && r.electricity.newReading < r.electricity.oldReading) ||
          (r.water.newReading > 0 && r.water.newReading < r.water.oldReading)
      );

      if (hasLowerReadings) {
        const confirmed = await confirm({
          title: isKh ? 'កែតម្រូវលេខកុងទ័រ?' : 'Authorize reading correction?',
          message: isKh
            ? 'មានលេខកុងទ័រមួយចំនួនទាបជាងខែមុន។ តើអ្នកពិតជាចង់អនុញ្ញាតឱ្យកែតម្រូវលេខកុងទ័រនេះមែនទេ?'
            : 'Some current readings are lower than the previous month. Do you want to authorize this correction?',
          confirmLabel: isKh ? 'អនុញ្ញាត' : 'Authorize',
        });
        if (!confirmed) {
          setIsSaving(false);
          return;
        }
      }

      const payload = {
        month: billingMonth,
        readings: records.map((r) => ({
          roomId: r.id,
          electricOld: r.electricity.oldReading,
          electricNew: r.electricity.newReading,
          waterOld: r.water.oldReading,
          waterNew: r.water.newReading,
        })),
      };

      const res = await fetch('/api/meters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setSaveSuccess(true);
        setHasUnsavedChanges(false);
        setTimeout(() => setSaveSuccess(false), 3000);
        toast.success(isKh ? 'បានរក្សាទុកការអានម៉ែត្រទាំងអស់' : 'All meter readings saved');
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || (isKh ? 'មិនអាចរក្សាទុកការអានម៉ែត្របានទេ' : 'Could not save the meter readings'));
      }
    } catch (err) {
      console.error('Failed to save readings:', err);
    } finally {
      setIsSaving(false);
    }
  };

  // Calculation helpers
  const calculateBill = useCallback((record: RoomMeterRecord) => {
    const electricityUsage = Math.max(0, record.electricity.newReading - record.electricity.oldReading);
    const waterUsage = Math.max(0, record.water.newReading - record.water.oldReading);

    const electricityCostKHR = utilityCostKhr({
      kind: 'electric',
      usage: electricityUsage,
      mode: electricTariffMode,
      flatRateKhr: electricityRateKHR,
    });
    const waterCostKHR = utilityCostKhr({
      kind: 'water',
      usage: waterUsage,
      mode: waterTariffMode,
      flatRateKhr: waterRateKHR,
    });
    const garbageCostKHR = record.garbageFeeKHR || garbageRateKHR;

    const totalUtilitiesKHR = electricityCostKHR + waterCostKHR + garbageCostKHR;
    const totalUtilitiesUSD = totalUtilitiesKHR / exchangeRate;

    const totalBillUSD = record.invoiceTotalUsd ?? (record.roomRentUSD + totalUtilitiesUSD);
    const totalBillKHR = record.invoiceTotalKhr ?? Math.round((totalBillUSD * exchangeRate) / 100) * 100;

    return {
      electricityUsage,
      electricityCostKHR,
      electricityCostUSD: electricityCostKHR / exchangeRate,
      waterUsage,
      waterCostKHR,
      waterCostUSD: waterCostKHR / exchangeRate,
      garbageCostKHR,
      garbageCostUSD: garbageCostKHR / exchangeRate,
      totalUtilitiesKHR,
      totalUtilitiesUSD,
      totalBillUSD,
      totalBillKHR,
    };
  }, [electricityRateKHR, waterRateKHR, electricTariffMode, waterTariffMode, garbageRateKHR, exchangeRate]);

  const handleReadingChange = (
    id: string,
    type: 'electricity' | 'water',
    value: number
  ) => {
    setHasUnsavedChanges(true);
    setRecords((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        return {
          ...r,
          [type]: {
            ...r[type],
            newReading: isNaN(value) ? 0 : value,
          },
        };
      })
    );
  };

  // 4. Mark as Paid and persist invoice
  const handleMarkAsPaid = async (id: string) => {
    setRecords((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, status: 'Paid', paidMethod: 'ABA KHQR' } : r
      )
    );
    if (selectedRecord && selectedRecord.id === id) {
      setSelectedRecord((prev) => (prev ? { ...prev, status: 'Paid', paidMethod: 'ABA KHQR' } : null));
    }

    const rec = records.find((r) => r.id === id);
    if (rec) {
      const bill = calculateBill(rec);
      try {
        const res = rec.invoiceId
          ? await fetch(`/api/invoices/${rec.invoiceId}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ status: 'paid', paymentMethod: 'ABA KHQR' }),
            })
          : await fetch('/api/meters/invoice', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                roomId: id,
                monthYear: billingMonth,
                roomRentUsd: rec.roomRentUSD,
                electricCostKhr: bill.electricityCostKHR,
                waterCostKhr: bill.waterCostKHR,
                garbageCostKhr: bill.garbageCostKHR,
                totalKhr: bill.totalBillKHR,
                totalUsd: bill.totalBillUSD,
                status: 'paid',
              }),
            });
        if (!res.ok) {
          throw new Error('Failed to update invoice');
        }
        toast.success(isKh ? 'បានសម្គាល់ថាបានបង់ប្រាក់' : 'Invoice marked as paid');
      } catch (err) {
        console.error('Failed to persist invoice:', err);
        toast.error(isKh ? 'មិនអាចរក្សាទុកវិក្កយបត្របានទេ' : 'Could not save the invoice');
      }
    }
  };

  // 5. Unmark as paid
  const handleMarkAsUnpaid = async (id: string) => {
    setRecords((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, status: 'Unpaid', paidMethod: undefined } : r
      )
    );
    if (selectedRecord && selectedRecord.id === id) {
      setSelectedRecord((prev) => (prev ? { ...prev, status: 'Unpaid', paidMethod: undefined } : null));
    }

    const rec = records.find((r) => r.id === id);
    if (rec) {
      const bill = calculateBill(rec);
      try {
        if (rec.invoiceId) {
          await fetch(`/api/invoices/${rec.invoiceId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'unpaid' }),
          });
        } else {
          await fetch('/api/meters/invoice', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              roomId: id,
              monthYear: billingMonth,
              roomRentUsd: rec.roomRentUSD,
              electricCostKhr: bill.electricityCostKHR,
              waterCostKhr: bill.waterCostKHR,
              garbageCostKhr: bill.garbageCostKHR,
              totalKhr: bill.totalBillKHR,
              totalUsd: bill.totalBillUSD,
              status: 'unpaid',
            }),
          });
        }
      } catch (err) {
        console.error('Failed to update invoice status:', err);
      }
    }
  };

  // KPI Calculations
  const stats = useMemo(() => {
    const totalRooms = records.length;
    let totalElectricityUsage = 0;
    let totalWaterUsage = 0;
    let totalBilledUSD = 0;
    let unpaidRoomsCount = 0;
    let unpaidAmountUSD = 0;
    let paidAmountUSD = 0;

    records.forEach((r) => {
      const bill = calculateBill(r);
      totalElectricityUsage += bill.electricityUsage;
      totalWaterUsage += bill.waterUsage;
      totalBilledUSD += bill.totalBillUSD;
      if (r.status !== 'Paid') {
        unpaidRoomsCount += 1;
        unpaidAmountUSD += bill.totalBillUSD;
      } else {
        paidAmountUSD += bill.totalBillUSD;
      }
    });

    return {
      totalRooms,
      totalElectricityUsage,
      totalWaterUsage,
      totalBilledUSD,
      totalBilledKHR: Math.round(totalBilledUSD * exchangeRate),
      unpaidRoomsCount,
      paidRoomsCount: totalRooms - unpaidRoomsCount,
      unpaidAmountUSD,
      paidAmountUSD,
    };
  }, [records, calculateBill, exchangeRate]);

  // Pre-formatted polite Telegram message in Khmer / English
  const getTelegramSlipText = (record: RoomMeterRecord) => {
    const bill = calculateBill(record);
    const tenantClean = formatLocalizedName(record.tenantName, isKh);

    if (isKh) {
      return `ជម្រាបសួរ ${tenantClean}! 🙏
នេះជាវិក្កយបត្រថ្លៃបន្ទប់លេខ ${record.roomNumber} ប្រចាំខែ ${billingMonth}៖

១. ថ្លៃបន្ទប់៖ $${record.roomRentUSD.toFixed(2)} (${Math.round(record.roomRentUSD * exchangeRate).toLocaleString()} ៛)
២. ថ្លៃភ្លើង (${bill.electricityUsage} kWh × ${electricityRateKHR.toLocaleString()}៛)៖ ${bill.electricityCostKHR.toLocaleString()} ៛
៣. ថ្លៃទឹក (${bill.waterUsage} m³ × ${waterRateKHR.toLocaleString()}៛)៖ ${bill.waterCostKHR.toLocaleString()} ៛
៤. ថ្លៃសំរាម៖ ${bill.garbageCostKHR.toLocaleString()} ៛

👉 សរុបត្រូវបង់៖ $${bill.totalBillUSD.toFixed(2)} (ស្មើ ${bill.totalBillKHR.toLocaleString()} ៛)
━━━━━━━━━━━━━━━━━━━━
📲 គណនី ABA សម្រាប់បង់ប្រាក់៖
• ឈ្មោះ៖ ${propertyInfo.abaAccountName || '—'}
• លេខគណនី៖ ${propertyInfo.abaAccountNumber || '—'}

សូមអរគុណ!`;
    }

    return `Hello ${tenantClean}! 🙏
Here is your monthly invoice for Room ${record.roomNumber} (${billingMonth}):

1. Room Rent: $${record.roomRentUSD.toFixed(2)} (${Math.round(record.roomRentUSD * exchangeRate).toLocaleString()} KHR)
2. Electricity (${bill.electricityUsage} kWh × ${electricityRateKHR.toLocaleString()} KHR): ${bill.electricityCostKHR.toLocaleString()} KHR
3. Water (${bill.waterUsage} m³ × ${waterRateKHR.toLocaleString()} KHR): ${bill.waterCostKHR.toLocaleString()} KHR
4. Garbage Fee: ${bill.garbageCostKHR.toLocaleString()} KHR

👉 Total Due: $${bill.totalBillUSD.toFixed(2)} (approx. ${bill.totalBillKHR.toLocaleString()} KHR)
━━━━━━━━━━━━━━━━━━━━
📲 ABA Bank Payment Account:
• Name: ${propertyInfo.abaAccountName || '—'}
• Account: ${propertyInfo.abaAccountNumber || '—'}

Thank you!`;
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSlip(true);
    setTimeout(() => setCopiedSlip(false), 2500);
  };

  const copyAccountNumber = (acc: string) => {
    navigator.clipboard.writeText(acc.replace(/\s+/g, ''));
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 2000);
  };

  // Floor extraction
  const floors = useMemo(() => {
    const list = Array.from(new Set(records.map(r => r.floor))).sort((a, b) => a - b);
    return list;
  }, [records]);

  // Filtered rows
  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        r.roomNumber.toLowerCase().includes(q) ||
        r.tenantName.toLowerCase().includes(q) ||
        r.phone.includes(q);
      const matchesFloor = selectedFloor === 'all' || r.floor === parseInt(selectedFloor, 10);
      return matchesSearch && matchesFloor;
    });
  }, [records, searchTerm, selectedFloor]);

  const displayPropertyName = formatLocalizedProperty(propertyInfo.rawName, isKh);

  return (
    <div className="space-y-6 w-full pb-16 animate-in fade-in duration-300">
      {/* 1. Header with Property Branding and Action Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              {pageTitle}
            </h1>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
              <Building2 className="size-3.5" />
              {displayPropertyName}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            {isKh
              ? 'កត់ត្រាលេខកុងទ័រភ្លើង-ទឹកប្រចាំខែ គណនាថ្លៃសេវាស្វ័យប្រវត្តិ និងផ្ញើវិក្កយបត្រ ABA KHQR'
              : 'Record monthly meter readings, calculate electric & water bills, and generate ABA KHQR invoices'}
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Month Selector */}
          <div className="flex items-center bg-card border border-border/80 rounded-xl px-3 py-1.5 shadow-2xs">
            <Calendar className="size-3.5 text-muted-foreground mr-1.5" />
            <span className="text-xs font-medium text-muted-foreground mr-1">
              {isKh ? 'ប្រចាំខែ៖' : 'Month:'}
            </span>
            <span className="text-xs font-bold font-mono text-foreground">
              {billingMonth}
            </span>
          </div>

          {/* Rates Drawer Toggle */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowRateSettings(!showRateSettings)}
            className="rounded-xl border-border/80 text-xs font-semibold h-9 shadow-2xs cursor-pointer hover:bg-muted/50"
          >
            <SlidersHorizontal className="size-3.5 mr-1.5 text-primary" />
            {isKh ? 'អត្រាតម្លៃ & ABA' : 'Tariffs & ABA'}
          </Button>

          {/* Refresh */}
          <Button
            variant="outline"
            size="icon"
            onClick={fetchMeters}
            disabled={isLoading}
            className="rounded-xl border-border/80 size-9 shadow-2xs cursor-pointer"
            title={t.refresh}
          >
            <RefreshCw className={cn("size-3.5 text-muted-foreground", isLoading && "animate-spin")} />
          </Button>

          {/* Save Readings Primary Action */}
          <Button
            onClick={handleSaveReadings}
            disabled={isSaving}
            className={cn(
              "rounded-xl text-xs font-bold h-9 px-4 transition-all shadow-sm cursor-pointer",
              saveSuccess
                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                : hasUnsavedChanges
                ? "bg-primary hover:bg-primary/90 text-primary-foreground animate-pulse"
                : "bg-primary hover:bg-primary/95 text-primary-foreground"
            )}
          >
            {saveSuccess ? (
              <>
                <Check className="size-3.5 mr-1.5" />
                {t.saved}
              </>
            ) : (
              <>
                <Save className="size-3.5 mr-1.5" />
                {isSaving ? t.saving : (isKh ? 'រក្សាទុកកុងទ័រ' : 'Save Readings')}
              </>
            )}
          </Button>
        </div>
      </div>

      {/* 2. Four Production Cambodian KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Card 1: Total Expected Revenue */}
        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{isKh ? 'ចំណូលវិក្កយបត្រសរុប' : 'Total Monthly Billed'}</span>
            <DollarSign className="size-4 text-emerald-600" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground font-mono">
            ${stats.totalBilledUSD.toFixed(2)}
          </div>
          <div className="text-xs text-muted-foreground font-mono">
            ≈ {stats.totalBilledKHR.toLocaleString()} ៛ ({isKh ? `អត្រា ${exchangeRate.toLocaleString()}` : `Rate ${exchangeRate.toLocaleString()}`})
          </div>
        </Card>

        {/* Card 2: Collection Status (Paid vs Unpaid) */}
        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{isKh ? 'ស្ថានភាពប្រមូលប្រាក់' : 'Collection Status'}</span>
            <CheckCircle2 className="size-4 text-blue-600" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground">
            {stats.paidRoomsCount} <span className="text-xs font-normal text-muted-foreground">/ {stats.totalRooms} {isKh ? 'បន្ទប់' : 'Units'}</span>
          </div>
          <div className="text-xs">
            {stats.unpaidRoomsCount > 0 ? (
              <span className="text-rose-600 dark:text-rose-400 font-medium">
                {isKh
                  ? `${stats.unpaidRoomsCount} បន្ទប់មិនទាន់បង់ ($${stats.unpaidAmountUSD.toFixed(2)})`
                  : `${stats.unpaidRoomsCount} pending ($${stats.unpaidAmountUSD.toFixed(2)})`}
              </span>
            ) : (
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                ✓ {isKh ? 'ប្រមូលបានគ្រប់បន្ទប់' : 'All rooms paid'}
              </span>
            )}
          </div>
        </Card>

        {/* Card 3: Electricity Usage */}
        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{isKh ? 'ការប្រើប្រាស់ភ្លើងសរុប' : 'Electricity Usage'}</span>
            <Zap className="size-4 text-amber-500" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground font-mono">
            {stats.totalElectricityUsage} <span className="text-xs font-normal text-muted-foreground">kWh</span>
          </div>
          <div className="text-xs text-muted-foreground font-mono">
            ≈ {(stats.totalElectricityUsage * electricityRateKHR).toLocaleString()} ៛ ({electricityRateKHR.toLocaleString()}៛/kWh)
          </div>
        </Card>

        {/* Card 4: Water Usage */}
        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{isKh ? 'ការប្រើប្រាស់ទឹកសរុប' : 'Water Usage'}</span>
            <Droplets className="size-4 text-sky-500" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground font-mono">
            {stats.totalWaterUsage} <span className="text-xs font-normal text-muted-foreground">m³</span>
          </div>
          <div className="text-xs text-muted-foreground font-mono">
            ≈ {(stats.totalWaterUsage * waterRateKHR).toLocaleString()} ៛ ({waterRateKHR.toLocaleString()}៛/m³)
          </div>
        </Card>
      </div>

      {/* 3. Rates & Tariffs Drawer (Collapsible) */}
      {showRateSettings ? (
        <Card className="p-5 rounded-xl border border-border bg-card space-y-5 animate-in slide-in-from-top-2 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/40 pb-3">
            <div>
              <h3 className="text-sm font-bold text-foreground">
                {isKh ? 'កំណត់អត្រាតម្លៃភ្លើង-ទឹក និង គណនី ABA KHQR' : 'Configure Tariffs & ABA Receiving Account'}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isKh
                  ? 'អត្រាតម្លៃទាំងនេះត្រូវបានប្រើប្រាស់ដោយស្វ័យប្រវត្តិក្នងការគណនាវិក្កយបត្រប្រចាំខែ'
                  : 'These tariffs are automatically used to calculate monthly tenant utility invoices'}
              </p>
            </div>
            <Button
              size="sm"
              onClick={handleSavePropertySettings}
              disabled={isSavingProperty}
              className={cn(
                "rounded-xl text-xs font-semibold h-9 transition-all cursor-pointer",
                propertySaveSuccess ? "bg-emerald-600 text-white hover:bg-emerald-700" : "bg-primary text-primary-foreground"
              )}
            >
              {propertySaveSuccess ? (
                <>
                  <Check className="size-3.5 mr-1.5" /> {t.saved}
                </>
              ) : (
                <>
                  <Save className="size-3.5 mr-1.5" />
                  {isSavingProperty ? t.saving : t.save}
                </>
              )}
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                {isKh ? 'ឈ្មោះផ្ទះជួល / អាគារ' : 'Property Name'}
              </label>
              <Input
                type="text"
                value={propertyInfo.rawName}
                onChange={(e) => setPropertyInfo({ ...propertyInfo, rawName: e.target.value })}
                className="rounded-xl text-xs h-9"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                {isKh ? 'ឈ្មោះម្ចាស់គណនី ABA' : 'ABA Account Name'}
              </label>
              <Input
                type="text"
                value={propertyInfo.abaAccountName}
                onChange={(e) => setPropertyInfo({ ...propertyInfo, abaAccountName: e.target.value })}
                className="rounded-xl text-xs h-9"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                {isKh ? 'លេខគណនី ABA' : 'ABA Account Number'}
              </label>
              <Input
                type="text"
                value={propertyInfo.abaAccountNumber}
                onChange={(e) => setPropertyInfo({ ...propertyInfo, abaAccountNumber: e.target.value })}
                className="rounded-xl font-mono text-xs h-9"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground flex items-center justify-between">
                <span>{isKh ? 'ថ្លៃភ្លើង EDC' : 'Electricity Tariff'}</span>
                <Badge variant="outline" className="text-micro">EDC</Badge>
              </label>
              <div className="relative">
                <Input
                  type="number"
                  value={electricityRateKHR}
                  onChange={(e) => setElectricityRateKHR(Number(e.target.value) || 0)}
                  className="rounded-xl font-mono text-xs pr-14 h-9"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-muted-foreground">
                  ៛/kWh
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground flex items-center justify-between">
                <span>{isKh ? 'ថ្លៃទឹក PPWSA' : 'Water Tariff'}</span>
                <Badge variant="outline" className="text-micro">PPWSA</Badge>
              </label>
              <div className="relative">
                <Input
                  type="number"
                  value={waterRateKHR}
                  onChange={(e) => setWaterRateKHR(Number(e.target.value) || 0)}
                  className="rounded-xl font-mono text-xs pr-14 h-9"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-muted-foreground">
                  ៛/m³
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                {isKh ? 'សេវាសំរាម' : 'Garbage Fee'}
              </label>
              <div className="relative">
                <Input
                  type="number"
                  value={garbageRateKHR}
                  onChange={(e) => setGarbageRateKHR(Number(e.target.value) || 0)}
                  className="rounded-xl font-mono text-xs pr-14 h-9"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-muted-foreground">
                  ៛/ខែ
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                {isKh ? 'អត្រាប្តូរប្រាក់' : 'Exchange Rate'}
              </label>
              <div className="relative">
                <Input
                  type="number"
                  value={exchangeRate}
                  onChange={(e) => setExchangeRate(Number(e.target.value) || 4100)}
                  className="rounded-xl font-mono text-xs pr-14 h-9"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-muted-foreground">
                  ៛/$1
                </span>
              </div>
            </div>
          </div>
        </Card>
      ) : null}

      {/* 4. Floor Chips & Filter Bar */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
          <button
            onClick={() => setSelectedFloor('all')}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer whitespace-nowrap border",
              selectedFloor === 'all'
                ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                : "bg-card text-muted-foreground border-border hover:bg-muted/50"
            )}
          >
            🏢 {isKh ? 'គ្រប់ជាន់ទាំងអស់' : 'All Floors'} ({records.length})
          </button>
          {floors.map(floorNum => {
            const count = records.filter(r => r.floor === floorNum).length;
            const floorLabel = floorNum === 1
              ? (isKh ? 'ជាន់ផ្ទាល់ដី (E0)' : 'Ground Floor (E0)')
              : (isKh ? `ជាន់ទី ${floorNum - 1} (E${floorNum - 1})` : `Floor ${floorNum - 1} (E${floorNum - 1})`);
            return (
              <button
                key={floorNum}
                onClick={() => setSelectedFloor(String(floorNum))}
                className={cn(
                  "px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer whitespace-nowrap border",
                  selectedFloor === String(floorNum)
                    ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                    : "bg-card text-muted-foreground border-border hover:bg-muted/50"
                )}
              >
                {floorLabel} ({count})
              </button>
            );
          })}
        </div>

        {/* Search, Unit Count & View Switcher */}
        <div className="p-2 border border-border bg-card rounded-xl shadow-2xs flex flex-col md:flex-row gap-2.5 items-center justify-between">
          <div className="relative w-full md:w-80">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder={isKh ? 'ស្វែងរកបន្ទប់, ឈ្មោះអ្នកជួល, លេខទូរស័ព្ទ...' : 'Search room, tenant name, phone...'}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 rounded-lg text-xs h-9 bg-background border-border"
            />
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto justify-between md:justify-end">
            <span className="text-xs font-medium text-muted-foreground">
              {filteredRecords.length} {isKh ? 'បន្ទប់' : 'Units'}
            </span>

            {hasUnsavedChanges && (
              <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
                <span className="size-2 rounded-full bg-amber-500 animate-ping" />
                {isKh ? 'មានទិន្នន័យមិនទាន់រក្សាទុក' : 'Unsaved changes'}
              </span>
            )}

            {/* View Switcher Toggle */}
            <div className="inline-flex rounded-lg border border-border p-0.5 bg-muted/40">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer",
                  activeViewMode === 'table'
                    ? "bg-background text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <List className="size-3.5" />
                <span>{isKh ? 'តារាង' : 'Table'}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer",
                  activeViewMode === 'cards'
                    ? "bg-background text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <LayoutGrid className="size-3.5" />
                <span>{isKh ? 'កាតបន្ទប់' : 'Cards'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Main Meter Recordings Workspace */}
      <Card className="rounded-xl border border-border bg-card shadow-2xs overflow-hidden">
        {activeViewMode === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/40 text-xs font-semibold text-muted-foreground border-b border-border/60">
                <tr>
                  <th className="py-3 px-4">{isKh ? 'បន្ទប់ និង អ្នកជួល' : 'Room & Tenant'}</th>
                  <th className="py-3 px-4">{isKh ? 'ថ្លៃបន្ទប់' : 'Room Rent'}</th>
                  <th className="py-3 px-4 min-w-[210px]">{isKh ? 'កុងទ័រភ្លើង (kWh)' : 'Electricity (kWh)'}</th>
                  <th className="py-3 px-4 min-w-[210px]">{isKh ? 'កុងទ័រទឹក (m³)' : 'Water (m³)'}</th>
                  <th className="py-3 px-4">{isKh ? 'សរុបត្រូវបង់' : 'Total Due'}</th>
                  <th className="py-3 px-4">{isKh ? 'ស្ថានភាព' : 'Status'}</th>
                  <th className="py-3 px-4 text-right min-w-[190px]">{isKh ? 'សកម្មភាព' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-muted-foreground">
                      <RefreshCw className="size-5 animate-spin mx-auto mb-2 text-primary" />
                      {isKh ? 'កំពុងទាញយកទិន្នន័យកុងទ័រ...' : 'Loading meter data...'}
                    </td>
                  </tr>
                ) : filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-muted-foreground">
                      {isKh ? 'ពុំមានបន្ទប់ត្រូវបង្ហាញឡើយ' : 'No rooms match your filter.'}
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((record) => {
                    const bill = calculateBill(record);
                    const isPaid = record.status === 'Paid';
                    const tenantClean = formatLocalizedName(record.tenantName, isKh);

                    return (
                      <tr
                        key={record.id}
                        className={cn(
                          "hover:bg-muted/20 transition-colors",
                          isPaid && "bg-emerald-500/[0.015]"
                        )}
                      >
                        {/* Room & Tenant */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <span className="flex size-9 rounded-xl bg-muted font-bold text-foreground items-center justify-center text-xs font-mono shrink-0 shadow-2xs">
                              {record.roomNumber}
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold text-foreground text-xs leading-tight truncate">
                                {tenantClean}
                              </div>
                              <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                                <Phone className="size-2.5" />
                                <span>{record.phone || (isKh ? 'គ្មានលេខ' : 'No phone')}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Room Rent */}
                        <td className="py-3 px-4 font-mono font-semibold text-foreground text-xs">
                          <div>${record.roomRentUSD.toFixed(2)}</div>
                          <div className="text-xs text-muted-foreground font-normal">
                            {Math.round(record.roomRentUSD * exchangeRate).toLocaleString()} ៛
                          </div>
                        </td>

                        {/* Electricity Input & Usage */}
                        <td className="py-3 px-4">
                          {(() => {
                            const isElectricLower = record.electricity.newReading > 0 && record.electricity.newReading < record.electricity.oldReading;
                            const isElectricSpike = bill.electricityUsage > 100;
                            return (
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-mono text-muted-foreground w-12 text-right">
                                    {record.electricity.oldReading}
                                  </span>
                                  <span className="text-muted-foreground/60 text-xs">➔</span>
                                  <Input
                                    type="number"
                                    value={record.electricity.newReading || ''}
                                    onChange={(e) =>
                                      handleReadingChange(
                                        record.id,
                                        'electricity',
                                        Number(e.target.value)
                                      )
                                    }
                                    className={cn(
                                      "w-20 h-9 rounded-lg font-mono text-xs px-2.5 font-bold",
                                      isElectricLower && "border-rose-500 text-rose-600 bg-rose-500/5"
                                    )}
                                    disabled={isPaid}
                                  />
                                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400 font-mono">
                                    +{bill.electricityUsage} kWh
                                  </span>
                                  {isElectricSpike && (
                                    <span className="text-micro bg-amber-500/10 text-amber-600 px-1.5 py-0.5 rounded font-semibold">
                                      ⚠️ {isKh ? 'កើនខ្ពស់' : 'Spike'}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 text-xs font-medium font-mono mt-0.5 pl-16">
                                  <span className="text-muted-foreground">= {bill.electricityCostKHR.toLocaleString()} ៛</span>
                                  {isElectricLower && (
                                    <span className="text-rose-500 font-bold">⚠️ {isKh ? 'ទាបជាងមុន!' : 'Lower!'}</span>
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                        </td>

                        {/* Water Input & Usage */}
                        <td className="py-3 px-4">
                          {(() => {
                            const isWaterLower = record.water.newReading > 0 && record.water.newReading < record.water.oldReading;
                            const isWaterSpike = bill.waterUsage > 12;
                            return (
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-mono text-muted-foreground w-12 text-right">
                                    {record.water.oldReading}
                                  </span>
                                  <span className="text-muted-foreground/60 text-xs">➔</span>
                                  <Input
                                    type="number"
                                    value={record.water.newReading || ''}
                                    onChange={(e) =>
                                      handleReadingChange(
                                        record.id,
                                        'water',
                                        Number(e.target.value)
                                      )
                                    }
                                    className={cn(
                                      "w-20 h-9 rounded-lg font-mono text-xs px-2.5 font-bold",
                                      isWaterLower && "border-rose-500 text-rose-600 bg-rose-500/5"
                                    )}
                                    disabled={isPaid}
                                  />
                                  <span className="text-xs font-bold text-sky-600 dark:text-sky-400 font-mono">
                                    +{bill.waterUsage} m³
                                  </span>
                                  {isWaterSpike && (
                                    <span className="text-micro bg-sky-500/10 text-sky-600 px-1.5 py-0.5 rounded font-semibold">
                                      ⚠️ {isKh ? 'កើនខ្ពស់' : 'Spike'}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 text-xs font-medium font-mono mt-0.5 pl-16">
                                  <span className="text-muted-foreground">= {bill.waterCostKHR.toLocaleString()} ៛</span>
                                  {isWaterLower && (
                                    <span className="text-rose-500 font-bold">⚠️ {isKh ? 'ទាបជាងមុន!' : 'Lower!'}</span>
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                        </td>

                        {/* Total Due */}
                        <td className="py-3 px-4">
                          <div className="font-bold font-mono text-foreground text-sm">
                            ${bill.totalBillUSD.toFixed(2)}
                          </div>
                          <div className="text-xs text-muted-foreground font-mono">
                            {bill.totalBillKHR.toLocaleString()} ៛
                          </div>
                        </td>

                        {/* Status Badge */}
                        <td className="py-3 px-4">
                          {isPaid ? (
                            <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-medium text-xs px-2 py-0.5 rounded-lg">
                              <CheckCircle2 className="size-3 mr-1" />
                              {isKh ? 'បានបង់រួច' : 'Paid'}
                            </Badge>
                          ) : (
                            <Badge className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 font-medium text-xs px-2 py-0.5 rounded-lg">
                              {isKh ? 'មិនទាន់បង់' : 'Unpaid'}
                            </Badge>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {isPaid ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setSelectedRecord(record)}
                                  className="rounded-xl text-xs font-semibold h-9 border-border/80 hover:bg-primary/5 hover:text-primary cursor-pointer gap-1"
                                >
                                  <Receipt className="size-3.5 text-primary" />
                                  <span>{isKh ? 'វិក្កយបត្រ' : 'Invoice'}</span>
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => handleMarkAsUnpaid(record.id)}
                                  className="rounded-xl size-9 text-muted-foreground hover:text-rose-600 cursor-pointer"
                                  title={isKh ? 'ប្តូរជាមិនទាន់បង់' : 'Mark as Unpaid'}
                                >
                                  <RotateCcw className="size-3" />
                                </Button>
                              </>
                            ) : (
                              <>
                                {/* 1-Click Mark as Paid */}
                                <Button
                                  size="sm"
                                  onClick={() => handleMarkAsPaid(record.id)}
                                  className="rounded-xl text-xs font-bold h-9 bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs gap-1 px-2.5 cursor-pointer"
                                >
                                  <Check className="size-3.5" />
                                  <span>{isKh ? 'បង់រួច' : 'Mark Paid'}</span>
                                </Button>

                                {/* Invoice & ABA Modal */}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setSelectedRecord(record)}
                                  className="rounded-xl text-xs font-semibold h-9 border-border/80 hover:bg-primary/5 hover:text-primary cursor-pointer gap-1"
                                >
                                  <QrCode className="size-3.5 text-primary" />
                                  <span>{isKh ? 'KHQR' : 'Invoice'}</span>
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* Cards View for Mobile / Tablets */
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredRecords.map((record) => {
              const bill = calculateBill(record);
              const isPaid = record.status === 'Paid';
              const tenantClean = formatLocalizedName(record.tenantName, isKh);

              return (
                <Card
                  key={record.id}
                  className={cn(
                    "p-4 rounded-xl border border-border bg-card space-y-3.5 shadow-2xs transition-all",
                    isPaid && "border-emerald-500/30 bg-emerald-500/[0.015]"
                  )}
                >
                  <div className="flex items-start justify-between gap-2 border-b border-border/40 pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-10 rounded-xl bg-muted font-bold text-foreground items-center justify-center text-sm font-mono shadow-2xs">
                        {record.roomNumber}
                      </span>
                      <div>
                        <div className="font-bold text-foreground text-sm">
                          {tenantClean}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {record.phone || (isKh ? 'គ្មានលេខទូរស័ព្ទ' : 'No phone')}
                        </div>
                      </div>
                    </div>

                    {isPaid ? (
                      <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-medium text-xs px-2 py-0.5 rounded-lg">
                        <CheckCircle2 className="size-3 mr-1" />
                        {isKh ? 'បានបង់រួច' : 'Paid'}
                      </Badge>
                    ) : (
                      <Badge className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 font-medium text-xs px-2 py-0.5 rounded-lg">
                        {isKh ? 'មិនទាន់បង់' : 'Unpaid'}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{isKh ? 'ថ្លៃបន្ទប់' : 'Room Rent'}:</span>
                    <span className="font-bold font-mono text-foreground">${record.roomRentUSD.toFixed(2)}</span>
                  </div>

                  {/* Electric Reading Row */}
                  <div className="p-2.5 rounded-xl bg-muted/30 border border-border/40 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                      <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                        <Zap className="size-3.5" />
                        <span>{isKh ? 'កុងទ័រភ្លើង' : 'Electricity'}</span>
                      </span>
                      <span className="font-mono text-muted-foreground text-xs">
                        {record.electricity.oldReading} ➔
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <Input
                        type="number"
                        inputMode="decimal"
                        aria-label={isKh ? 'លេខកុងទ័រភ្លើងថ្មី' : 'New electricity meter reading'}
                        value={record.electricity.newReading || ''}
                        onChange={(e) =>
                          handleReadingChange(
                            record.id,
                            'electricity',
                            Number(e.target.value)
                          )
                        }
                        className="h-11 w-28 rounded-lg px-3 font-mono text-base font-bold"
                        disabled={isPaid}
                      />
                      <div className="text-right font-mono">
                        <div className="text-xs font-bold text-amber-600 dark:text-amber-400">
                          +{bill.electricityUsage} kWh
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {bill.electricityCostKHR.toLocaleString()} ៛
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Water Reading Row */}
                  <div className="p-2.5 rounded-xl bg-muted/30 border border-border/40 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                      <span className="flex items-center gap-1 text-sky-600 dark:text-sky-400">
                        <Droplets className="size-3.5" />
                        <span>{isKh ? 'កុងទ័រទឹក' : 'Water'}</span>
                      </span>
                      <span className="font-mono text-muted-foreground text-xs">
                        {record.water.oldReading} ➔
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <Input
                        type="number"
                        inputMode="decimal"
                        aria-label={isKh ? 'លេខកុងទ័រទឹកថ្មី' : 'New water meter reading'}
                        value={record.water.newReading || ''}
                        onChange={(e) =>
                          handleReadingChange(
                            record.id,
                            'water',
                            Number(e.target.value)
                          )
                        }
                        className="h-11 w-28 rounded-lg px-3 font-mono text-base font-bold"
                        disabled={isPaid}
                      />
                      <div className="text-right font-mono">
                        <div className="text-xs font-bold text-sky-600 dark:text-sky-400">
                          +{bill.waterUsage} m³
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {bill.waterCostKHR.toLocaleString()} ៛
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-border/40 flex items-center justify-between">
                    <div>
                      <div className="text-micro uppercase font-bold text-muted-foreground">
                        {isKh ? 'សរុបត្រូវបង់' : 'Total Due'}
                      </div>
                      <div className="text-lg font-bold font-mono text-foreground leading-tight">
                        ${bill.totalBillUSD.toFixed(2)}
                      </div>
                      <div className="text-xs text-muted-foreground font-mono">
                        {bill.totalBillKHR.toLocaleString()} ៛
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!isPaid && (
                        <Button
                          size="sm"
                          onClick={() => handleMarkAsPaid(record.id)}
                          className="rounded-xl text-xs font-bold h-9 bg-emerald-600 hover:bg-emerald-700 text-white gap-1 px-3 cursor-pointer"
                        >
                          <Check className="size-3" />
                          <span>{isKh ? 'បង់រួច' : 'Mark Paid'}</span>
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedRecord(record)}
                        className="rounded-xl text-xs font-semibold h-9 border-border/80 hover:bg-primary/5 cursor-pointer"
                      >
                        <QrCode className="size-3.5 text-primary mr-1" />
                        <span>{isKh ? 'KHQR' : 'Invoice'}</span>
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </Card>

      {/* 6. Professional Cambodian ABA KHQR & Invoice Modal */}
      {selectedRecord ? (
        <Dialog open={!!selectedRecord} onOpenChange={() => setSelectedRecord(null)}>
          <DialogContent className="sm:max-w-[430px] p-0 overflow-hidden rounded-3xl border-border/80 shadow-2xl bg-card">
            {/* Modal Header */}
            <div className="p-5 pb-4 border-b border-border/40 flex items-start justify-between bg-muted/20">
              <div>
                <span className="text-micro font-semibold text-muted-foreground uppercase tracking-wider">
                  {displayPropertyName}
                </span>
                <DialogTitle className="text-base font-bold text-foreground mt-0.5">
                  {isKh ? `វិក្កយបត្របន្ទប់ ${selectedRecord.roomNumber}` : `Room ${selectedRecord.roomNumber} Invoice`}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  {formatLocalizedName(selectedRecord.tenantName, isKh)} · {isKh ? 'ប្រចាំខែ' : 'Billing Month'} {billingMonth}
                </DialogDescription>
              </div>
              <Badge
                className={cn(
                  "text-xs font-semibold border px-2 py-0.5 rounded-lg",
                  selectedRecord.status === 'Paid'
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                    : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                )}
              >
                {selectedRecord.status === 'Paid' ? (isKh ? '✓ បានបង់រួច' : 'Paid') : (isKh ? '⚠️ មិនទាន់បង់' : 'Unpaid')}
              </Badge>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              {/* Itemized Calculation Breakdown */}
              {(() => {
                const b = calculateBill(selectedRecord);
                return (
                  <div className="p-3.5 rounded-2xl bg-muted/30 border border-border/40 space-y-2 text-xs">
                    <div className="flex justify-between py-0.5 text-muted-foreground">
                      <span>{isKh ? 'ថ្លៃបន្ទប់' : 'Room Rent'}</span>
                      <span className="font-mono font-medium text-foreground">
                        ${selectedRecord.roomRentUSD.toFixed(2)}
                      </span>
                    </div>

                    <div className="flex justify-between py-0.5 text-muted-foreground">
                      <span>
                        {isKh ? 'ថ្លៃភ្លើង' : 'Electricity'} ({b.electricityUsage} kWh × {electricityRateKHR.toLocaleString()}៛)
                      </span>
                      <span className="font-mono font-medium text-foreground">
                        {b.electricityCostKHR.toLocaleString()} ៛
                      </span>
                    </div>

                    <div className="flex justify-between py-0.5 text-muted-foreground">
                      <span>
                        {isKh ? 'ថ្លៃទឹក' : 'Water'} ({b.waterUsage} m³ × {waterRateKHR.toLocaleString()}៛)
                      </span>
                      <span className="font-mono font-medium text-foreground">
                        {b.waterCostKHR.toLocaleString()} ៛
                      </span>
                    </div>

                    <div className="flex justify-between py-0.5 text-muted-foreground">
                      <span>{isKh ? 'សេវាសំរាម' : 'Garbage Fee'}</span>
                      <span className="font-mono font-medium text-foreground">
                        {b.garbageCostKHR.toLocaleString()} ៛
                      </span>
                    </div>

                    {/* Total Highlight */}
                    <div className="pt-2.5 border-t border-border/60 flex items-baseline justify-between font-bold text-xs text-foreground">
                      <span>{isKh ? 'សរុបត្រូវបង់' : 'Total Due'}</span>
                      <div className="text-right">
                        <div className="text-lg font-bold text-primary font-mono leading-none">
                          ${b.totalBillUSD.toFixed(2)}
                        </div>
                        <div className="text-xs font-normal text-muted-foreground font-mono mt-0.5">
                          ≈ {b.totalBillKHR.toLocaleString()} ៛
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Scannable ABA KHQR Code Visual Box */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-rose-500/20 text-center space-y-2">
                <div className="text-xs font-bold text-rose-600 flex items-center justify-center gap-1.5">
                  <QrCode className="size-3.5" /> ABA KHQR · Bakong
                </div>

                {propertyInfo.abaAccountNumber ? (
                  <div className="flex justify-center py-1">
                    <div className="size-36 bg-white p-2 rounded-xl shadow-xs border border-border/80 flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element -- QR codes must be pixel-exact; the image optimizer can resize them out of scannability. */}
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=https://checkout.payway.com.kh/khqr?acc=${propertyInfo.abaAccountNumber.replace(/\s+/g, '')}&name=${encodeURIComponent(propertyInfo.abaAccountName)}&cur=USD&amt=${calculateBill(selectedRecord).totalBillUSD.toFixed(2)}`}
                        alt="ABA KHQR"
                        className="size-32 object-contain"
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground py-6">
                    {isKh
                      ? 'សូមកំណត់គណនី ABA នៅក្នុងការកំណត់ ដើម្បីបង្កើតកូដ KHQR'
                      : 'Set your ABA account in Settings to generate a KHQR code'}
                  </p>
                )}

                <div className="font-mono font-bold text-xs text-foreground uppercase tracking-wider">
                  {propertyInfo.abaAccountName || '—'}
                </div>
                <div className="flex items-center justify-center gap-1.5 text-xs font-mono text-muted-foreground">
                  <span>{propertyInfo.abaAccountNumber || '—'}</span>
                  <button
                    onClick={() => copyAccountNumber(propertyInfo.abaAccountNumber)}
                    className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    title={t.copy_account_number}
                  >
                    {copiedAccount ? (
                      <Check className="size-3 text-emerald-600" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                {/* 1. Copy Telegram Bill Message */}
                <Button
                  onClick={() => copyToClipboard(getTelegramSlipText(selectedRecord))}
                  variant="outline"
                  className="w-full rounded-xl text-xs font-semibold h-9 border-border/80 hover:bg-muted gap-1.5 cursor-pointer"
                >
                  {copiedSlip ? (
                    <>
                      <Check className="size-3.5 text-emerald-600" />
                      <span className="text-emerald-600 font-bold">{isKh ? 'បានចម្លងរួចរាល់' : 'Copied to Clipboard'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-3.5 text-primary" />
                      <span>{isKh ? 'ចម្លងព័ត៌មានវិក្កយបត្រ' : 'Copy Invoice Text'}</span>
                    </>
                  )}
                </Button>

                {/* 2. Direct Telegram Share Link */}
                <a
                  href={`https://t.me/share/url?url=${encodeURIComponent(typeof window !== 'undefined' ? `${window.location.origin}/dashboard/meters` : 'https://t.me')}&text=${encodeURIComponent(getTelegramSlipText(selectedRecord))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold h-9 bg-sky-500/10 text-sky-600 dark:text-sky-400 hover:bg-sky-500/20 transition-colors cursor-pointer"
                >
                  <Send className="size-3.5" />
                  <span>{isKh ? 'ផ្ញើផ្ទាល់តាម Telegram' : 'Share via Telegram'}</span>
                </a>

                {/* 3. Mark as Paid Direct Button */}
                {selectedRecord.status !== 'Paid' ? (
                  <Button
                    onClick={() => handleMarkAsPaid(selectedRecord.id)}
                    className="w-full rounded-xl text-xs font-bold h-9 bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <CheckCircle2 className="size-3.5" />
                    <span>{isKh ? 'បញ្ជាក់ថាបានបង់ប្រាក់រួច' : 'Mark as Paid'}</span>
                  </Button>
                ) : (
                  <div className="text-center py-1.5 text-xs text-emerald-600 font-semibold flex items-center justify-center gap-1">
                    <FileCheck2 className="size-4" />
                    <span>{isKh ? 'វិក្កយបត្រនេះបានបង់រួចរាល់' : 'Invoice is marked as paid'}</span>
                  </div>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}

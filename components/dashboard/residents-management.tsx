'use client';

import { Search, Grid3x3, List, Download, ChevronLeft, ChevronRight, Users, Send, Phone, AlertCircle, CheckCircle2, Edit2, LogOut, MoreHorizontal, Activity, UserPlus, Wallet, Plus, X, Printer, RefreshCw } from 'lucide-react';
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { MetricCard } from './metric-card';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { useModal } from '@/contexts/modal-context';
import { toast } from 'sonner';
import { ResidentFormContent } from '@/components/modals/modal-contents';
import { useLanguage } from '@/contexts/language-context';
import { LoadingStatus } from '@/components/system/loading-status';
import { printReport } from '@/lib/billing/print-report';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export interface Resident {
  id: string;
  name: string;
  rawName?: string;
  email: string;
  phone: string;
  room: string;
  roomId?: string;
  floor: string;
  status: 'Active' | 'Pending' | 'Inactive' | 'Moving-Out';
  joinDate: string;
  leaseEnd: string;
  paymentStatus: 'Paid' | 'Pending' | 'Overdue';
  emergencyContact?: string;
  workplace?: string;
  nationalId?: string;
  nationality?: string;
  depositUsd?: number;
  leaseEndDate?: string;
  leaseStatus?: 'open' | 'expiring_soon' | 'expired' | 'month_to_month';
  leaseDaysToEnd?: number | null;
}

interface ResidentsManagementProps {
  title?: string;
  description?: string;
  residents?: Resident[];
}

const ITEMS_PER_PAGE = 8;

function formatLocalizedName(rawName: string | undefined | null, isKh: boolean): string {
  if (!rawName) return isKh ? 'អ្នកជួល' : 'Tenant';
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

interface ResidentApiRow {
  id: string;
  full_name: string;
  telegram?: string | null;
  phone: string;
  room_id?: string | null;
  room_number?: string | null;
  floor?: number | string | null;
  status?: string | null;
  start_date?: string | null;
  lease_end?: string | null;
  payment_status?: string | null;
  emergency_contact?: string | null;
  national_id?: string | null;
  nationality?: string | null;
  lease_status?: string | null;
  lease_days_to_end?: number | string | null;
  deposit_usd?: number | string | null;
}

interface MoveOutDeduction {
  label: string;
  amountUsd: number | string;
}

interface SettlementPreviewView {
  roomNumber: string;
  depositHeldUsd: number;
  outstandingUsd: number;
  suggestedRefundUsd?: number;
  rentCredit?: { creditUsd: number; applies: boolean } | null;
}

interface SettlementStatement {
  tenantName: string;
  roomNumber: string;
  moveOutDate: string;
  depositHeldUsd: number;
  appliedToArrearsUsd: number;
  refundUsd: number;
  remainingArrearsUsd: number;
  deductions: MoveOutDeduction[];
}

export function ResidentsManagement({ title: _title, description: _description, residents = [] }: ResidentsManagementProps) {
  const { openModal } = useModal();
  const { t, language } = useLanguage();
  const isKh = language === 'kh';
  const [residentList, setResidentList] = useState<Resident[]>(() =>
    residents.map(r => ({ ...r, name: formatLocalizedName(r.name, isKh) }))
  );
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedFloor, setSelectedFloor] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const [currentPage, setCurrentPage] = useState(1);

  // Move-out settlement
  const [settlementTenant, setSettlementTenant] = useState<{ id: string; name: string } | null>(null);
  const [settlement, setSettlement] = useState<SettlementPreviewView | null>(null);
  const [settlementLoading, setSettlementLoading] = useState(false);
  const [deductions, setDeductions] = useState<{ label: string; amountUsd: string }[]>([]);
  const [moveOutDate, setMoveOutDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [submittingSettlement, setSubmittingSettlement] = useState(false);
  const [statement, setStatement] = useState<SettlementStatement | null>(null);

  const fetchResidents = useCallback(() => {
    fetch('/api/residents')
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.tenants)) {
          const mapped: Resident[] = (data.tenants as ResidentApiRow[]).map((t) => ({
            id: t.id,
            name: formatLocalizedName(t.full_name, isKh),
            rawName: t.full_name,
            email: t.telegram || '',
            phone: t.phone,
            room: t.room_number ? (t.room_number.replace(/^(room|បន្ទប់)\s*/i, '').trim() || t.room_number) : 'N/A',
            roomId: t.room_id || undefined,
            floor: t.floor ? t.floor.toString() : '1',
            status: t.status === 'Active' ? 'Active' : t.status === 'Moving-Out' ? 'Moving-Out' : 'Pending',
            joinDate: t.start_date ? new Date(t.start_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '—',
            leaseEnd: t.lease_end ? new Date(t.lease_end).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '—',
            paymentStatus: t.payment_status === 'paid' ? 'Paid' : 'Pending',
            emergencyContact: t.emergency_contact || '—',
            nationalId: t.national_id || '—',
            nationality: t.nationality || 'Cambodian',
            depositUsd: t.deposit_usd !== null && t.deposit_usd !== undefined ? Number(t.deposit_usd) : 0,
            leaseEndDate: t.lease_end ? new Date(t.lease_end).toISOString().slice(0, 10) : undefined,
            leaseStatus: (t.lease_status as Resident['leaseStatus']) || undefined,
            leaseDaysToEnd: t.lease_days_to_end === null || t.lease_days_to_end === undefined ? null : Number(t.lease_days_to_end),
          }));
          setResidentList(mapped);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [isKh]);

  const loadSettlement = async (tenantId: string, date: string) => {
    setSettlementLoading(true);
    try {
      const res = await fetch(`/api/residents/${tenantId}/settlement?moveOutDate=${encodeURIComponent(date)}`);
      const data = await res.json();
      if (data.success) {
        setSettlement(data.settlement);
      } else {
        toast.error(data.error || (isKh ? 'មិនអាចទាញយកទិន្នន័យបានទេ' : 'Could not load the settlement'));
        setSettlementTenant(null);
      }
    } catch (err) {
      console.error(err);
      setSettlementTenant(null);
    } finally {
      setSettlementLoading(false);
    }
  };

  const handleMoveOut = async (tenantId: string, name: string) => {
    setSettlementTenant({ id: tenantId, name });
    setSettlement(null);
    setStatement(null);
    setDeductions([]);
    const today = new Date().toISOString().slice(0, 10);
    setMoveOutDate(today);
    await loadSettlement(tenantId, today);
  };

  // Renewal
  const [renewTenant, setRenewTenant] = useState<{ id: string; name: string; leaseEndDate?: string } | null>(null);
  const [renewLeaseEnd, setRenewLeaseEnd] = useState('');
  const [renewRent, setRenewRent] = useState('');
  const [renewDeposit, setRenewDeposit] = useState('');
  const [renewSubmitting, setRenewSubmitting] = useState(false);

  const openRenew = (resident: Resident) => {
    setRenewTenant({ id: resident.id, name: resident.name, leaseEndDate: resident.leaseEndDate });
    setRenewLeaseEnd('');
    setRenewRent('');
    setRenewDeposit('');
  };

  const submitRenew = async () => {
    if (!renewTenant || !renewLeaseEnd) return;
    setRenewSubmitting(true);
    try {
      const res = await fetch(`/api/residents/${renewTenant.id}/renew`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leaseEnd: renewLeaseEnd,
          ...(renewRent.trim() !== '' ? { rentUsd: parseFloat(renewRent) } : {}),
          ...(renewDeposit.trim() !== '' ? { depositUsd: parseFloat(renewDeposit) } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        toast.success(data.message || (isKh ? 'បានបន្តកិច្ចសន្យា' : 'Lease renewed'));
        setRenewTenant(null);
        fetchResidents();
      } else {
        toast.error(data.error || (isKh ? 'មិនអាចបន្តកិច្ចសន្យាបានទេ' : 'Could not renew the lease'));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setRenewSubmitting(false);
    }
  };

  const deductionsTotal = deductions.reduce(
    (sum, d) => sum + (parseFloat(d.amountUsd) || 0),
    0
  );
  const depositHeld = Number(settlement?.depositHeldUsd) || 0;
  const outstanding = Number(settlement?.outstandingUsd) || 0;
  const appliedToArrears = Math.min(depositHeld, outstanding);
  // Deductions can only come out of what arrears leave behind — the server
  // rejects anything above this, so the UI must validate against it too.
  const availableAfterArrears = Math.max(0, depositHeld - appliedToArrears);
  const rentCreditUsd = settlement?.rentCredit?.applies ? Number(settlement.rentCredit.creditUsd) || 0 : 0;
  const refundPreview = Math.max(0, availableAfterArrears - deductionsTotal) + rentCreditUsd;

  const submitMoveOut = async () => {
    if (!settlementTenant) return;
    setSubmittingSettlement(true);
    try {
      const res = await fetch(`/api/residents/${settlementTenant.id}/move-out`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moveOutDate,
          deductions: deductions
            .filter((d) => (parseFloat(d.amountUsd) || 0) > 0)
            .map((d) => ({ label: d.label, amountUsd: parseFloat(d.amountUsd) || 0 })),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setStatement(data.statement);
        setLoading(true);
        fetchResidents();
        window.dispatchEvent(new Event('room-updated'));
        window.dispatchEvent(new Event('invoice-updated'));
        toast.success(data.message);
      } else {
        toast.error(data.error || (isKh ? 'មិនអាចរើចេញបានទេ' : 'Could not complete the checkout'));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingSettlement(false);
    }
  };

  const printStatement = () => {
    if (!statement) return;
    printReport({
      title: isKh ? 'របាយការណ៍បញ្ចប់កិច្ចសន្យា' : 'Move-out Settlement Statement',
      subtitle: `${statement.tenantName} · ${isKh ? 'បន្ទប់' : 'Room'} ${statement.roomNumber} · ${statement.moveOutDate}`,
      columns: [
        isKh ? 'បរិយាយ' : 'Description',
        isKh ? 'ទឹកប្រាក់ ($)' : 'Amount (USD)',
      ],
      rows: [
        [isKh ? 'ប្រាក់កក់ដែលកាន់កាប់' : 'Deposit held', statement.depositHeldUsd.toFixed(2)],
        [isKh ? 'កាត់សងប្រាក់ជំពាក់' : 'Applied to arrears', `-${statement.appliedToArrearsUsd.toFixed(2)}`],
        ...statement.deductions.map((d) => [d.label, `-${Number(d.amountUsd).toFixed(2)}`]),
        [isKh ? 'ប្រាក់ត្រូវសងវិញ' : 'Refunded to tenant', statement.refundUsd.toFixed(2)],
      ],
      summary: [
        { label: isKh ? 'ប្រាក់កក់សរុប' : 'Deposit held', value: `$${statement.depositHeldUsd.toFixed(2)}` },
        { label: isKh ? 'ប្រាក់សងវិញ' : 'Refund', value: `$${statement.refundUsd.toFixed(2)}` },
        { label: isKh ? 'នៅជំពាក់' : 'Still owed', value: `$${statement.remainingArrearsUsd.toFixed(2)}` },
      ],
      note: isKh
        ? 'ប្រាក់កក់ត្រូវបានកាត់សងប្រាក់ជំពាក់មុន បន្ទាប់មកកាត់តម្លៃខូចខាត និងសងប្រាក់នៅសល់វិញ។'
        : 'The deposit settles arrears first, then documented deductions, and the remainder is refunded.',
    });
  };

  useEffect(() => {
    fetchResidents();
    const handleUpdate = () => {
      setLoading(true);
      fetchResidents();
    };
    window.addEventListener('resident-updated', handleUpdate);
    return () => window.removeEventListener('resident-updated', handleUpdate);
  }, [fetchResidents]);

  // Extract unique values
  const floors = useMemo(() => [...new Set(residentList.map(r => r.floor))].sort((a, b) => parseInt(a) - parseInt(b)), [residentList]);
  const statuses = useMemo(() => [...new Set(residentList.map(r => r.status))], [residentList]);

  // Filter residents
  const filteredResidents = useMemo(() => {
    return residentList.filter(resident => {
      const matchesSearch = resident.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        resident.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        resident.room.toLowerCase().includes(searchTerm.toLowerCase()) ||
        resident.phone.toLowerCase().includes(searchTerm.toLowerCase()) ||
        resident.emergencyContact?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = selectedStatus === 'all' || resident.status === selectedStatus;
      const matchesFloor = selectedFloor === 'all' || resident.floor === selectedFloor;
      return matchesSearch && matchesStatus && matchesFloor;
    });
  }, [residentList, searchTerm, selectedStatus, selectedFloor]);

  // Calculate stats
  const stats = useMemo(() => ({
    total: residentList.length,
    active: residentList.filter(r => r.status === 'Active').length,
    pending: residentList.filter(r => r.status === 'Pending').length,
    movingOut: residentList.filter(r => r.status === 'Moving-Out').length,
    paidUp: residentList.filter(r => r.paymentStatus === 'Paid').length,
    overdue: residentList.filter(r => r.paymentStatus === 'Overdue').length,
  }), [residentList]);

  // Pagination
  const totalPages = Math.ceil(filteredResidents.length / ITEMS_PER_PAGE);
  const paginatedResidents = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredResidents.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredResidents, currentPage]);

  const getStatusColor = (status: Resident['status']) => {
    switch (status) {
      case 'Active': return 'bg-emerald-500/10 text-emerald-600';
      case 'Pending': return 'bg-amber-500/10 text-amber-600';
      case 'Moving-Out': return 'bg-orange-500/10 text-orange-600';
      case 'Inactive': return 'bg-muted text-muted-foreground';
      default: return 'bg-blue-500/10 text-blue-600';
    }
  };

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 w-full pb-12">
      <LoadingStatus active={loading} />

      {/* Header: Clean & Focused */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-border/40">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">{t.tenants_title}</h1>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              <Users className="size-3 shrink-0 text-primary" aria-hidden />
              {t.nav_tenants}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{t.tenants_subtitle}</p>
        </div>
        <div className="flex items-center gap-3">
          <Button 
            className="rounded-xl h-9 px-5 font-semibold bg-primary text-primary-foreground shadow-sm text-xs transition-all hover:bg-primary/95"
            onClick={() => openModal({
              id: 'add-resident',
              title: t.tenants_btn_register,
              component: <ResidentFormContent mode="create" />,
              size: 'lg'
            })}
          >
            <UserPlus className="w-4 h-4 mr-1.5" /> {t.tenants_btn_register}
          </Button>
        </div>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard
          label={t.tenants_kpi_total}
          value={String(stats.total)}
          unit={isKh ? 'នាក់' : undefined}
          sub={`${stats.active} ${t.tenants_kpi_active}`}
          icon={Users}
          iconClassName="bg-primary/10 text-primary"
        />

        <MetricCard
          label={t.tenants_kpi_active}
          value={String(stats.active)}
          unit={isKh ? 'នាក់' : undefined}
          sub={`${stats.active} / ${stats.total}`}
          icon={CheckCircle2}
          iconClassName="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          valueClassName="text-emerald-700 dark:text-emerald-400"
          progress={stats.total > 0 ? (stats.active / stats.total) * 100 : 0}
          progressClassName="bg-emerald-500"
        />

        <MetricCard
          label={t.tenants_kpi_paid}
          value={String(stats.paidUp)}
          unit={isKh ? 'នាក់' : undefined}
          sub={`${stats.paidUp} ${t.paid}`}
          icon={Activity}
          iconClassName="bg-primary/10 text-primary"
        />

        <MetricCard
          label={t.tenants_kpi_pending}
          value={String(stats.pending + stats.overdue)}
          unit={isKh ? 'នាក់' : undefined}
          sub={`${stats.pending + stats.overdue} ${t.pending}`}
          icon={AlertCircle}
          iconClassName="bg-rose-500/10 text-rose-600 dark:text-rose-400"
          valueClassName="text-rose-700 dark:text-rose-400"
        />
      </div>

      {/* Control Bar: Modern & Functional */}
      <div className="p-2 border border-border bg-card rounded-xl shadow-2xs">
        <div className="flex flex-col lg:flex-row gap-2.5 items-center justify-between">
          {/* Main Search */}
          <div className="relative w-full lg:w-80">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={t.search_placeholder}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9 h-9 text-xs bg-background border border-border rounded-lg"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-between lg:justify-end">
            {/* View Toggle */}
            <div className="inline-flex rounded-lg border border-border p-0.5 bg-muted/40">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer",
                  viewMode === 'list'
                    ? "bg-background text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <List className="size-3.5" />
                <span>{t.rooms_view_list}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer",
                  viewMode === 'grid'
                    ? "bg-background text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Grid3x3 className="size-3.5" />
                <span>{t.rooms_view_grid}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedStatus}
                onChange={(e) => { setSelectedStatus(e.target.value); setCurrentPage(1); }}
                className="h-9 px-3 rounded-lg border border-border bg-background text-xs font-medium text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring shadow-2xs"
              >
                <option value="all">{isKh ? 'គ្រប់ស្ថានភាព' : 'All Status'}</option>
                {statuses.map(status => (
                  <option key={status} value={status}>
                    {status === 'Active' ? (isKh ? 'សកម្ម (Active)' : 'Active') :
                     status === 'Pending' ? (isKh ? 'រង់ចាំ (Pending)' : 'Pending') :
                     status === 'Moving-Out' ? (isKh ? 'ជិតរើចេញ (Moving-Out)' : 'Moving-Out') : status}
                  </option>
                ))}
              </select>

              <select
                value={selectedFloor}
                onChange={(e) => { setSelectedFloor(e.target.value); setCurrentPage(1); }}
                className="h-9 px-3 rounded-lg border border-border bg-background text-xs font-medium text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring shadow-2xs"
              >
                <option value="all">{isKh ? 'គ្រប់ជាន់' : 'All Levels'}</option>
                {floors.map(floor => (
                  <option key={floor} value={floor}>
                    {isKh 
                      ? (floor === '1' ? 'ជាន់ផ្ទាល់ដី (E0)' : `ជាន់ទី ${parseInt(floor) - 1} (E${parseInt(floor) - 1})`)
                      : `Level ${floor}`}
                  </option>
                ))}
              </select>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="h-9 px-3 rounded-lg border border-border bg-background text-xs font-medium hover:bg-muted transition-all cursor-pointer shadow-2xs flex items-center gap-1.5"
              onClick={() => {
                const headers = ['Name', 'Room', 'Floor', 'Phone', 'Telegram', 'National ID', 'Deposit ($)', 'Lease End', 'Status', 'Payment'];
                const escape = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
                const rows = filteredResidents.map((r) => [
                  r.name,
                  r.room,
                  `E${Math.max(0, (parseInt(r.floor, 10) || 1) - 1)}`,
                  r.phone,
                  r.email || '',
                  r.nationalId || '',
                  r.depositUsd ?? 0,
                  r.leaseEndDate || '',
                  r.status,
                  r.paymentStatus,
                ]);
                const csv = '\uFEFF' + [headers, ...rows].map((row) => row.map(escape).join(',')).join('\n');
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `residents-${new Date().toISOString().slice(0, 10)}.csv`;
                a.click();
                URL.revokeObjectURL(url);
                toast.success(isKh ? 'បានទាញយកបញ្ជីអ្នកជួលជា CSV' : 'Exported resident list to CSV');
              }}
            >
              <Download className="size-3.5" />
              <span>{isKh ? 'ទាញយក CSV' : 'Export CSV'}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Registry Content: Dossiers & Ledgers */}
      <div className="relative min-h-[400px]">
        <AnimatePresence mode="wait">
          {filteredResidents.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute inset-0 flex items-center justify-center"
            >
              <Card className="p-12 border-border/40 bg-background/50 backdrop-blur-sm rounded-3xl flex flex-col items-center justify-center text-center space-y-4 border border-dashed">
                <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center text-muted-foreground/40">
                  <Users className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-lg font-bold text-foreground">{t.no_results}</h4>
                  <p className="text-xs text-muted-foreground/60 max-w-sm">{t.no_residents_match}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => { setSearchTerm(''); setSelectedStatus('all'); setSelectedFloor('all'); }} className="rounded-xl px-6 font-bold text-micro uppercase tracking-wider">{t.reset_filters}</Button>
              </Card>
            </motion.div>
          ) : (
            <motion.div
              layout
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
            >
              {/* Grid View: Resident Dossier Mode */}
              {viewMode === 'grid' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {paginatedResidents.map((resident, idx) => (
                    <motion.div
                      key={resident.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.02 }}
                    >
                      <Card className="group relative border-border/40 bg-background/50 backdrop-blur-sm rounded-[1.5rem] overflow-hidden hover:shadow-lg transition-all duration-300 border">
                        <div className="p-6 space-y-6">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3">
                              <div className="relative">
                                <Avatar className="h-12 w-12 rounded-xl border border-background shadow-sm">
                                  <AvatarFallback className="bg-primary/5 text-primary font-bold text-sm">{getInitials(resident.name)}</AvatarFallback>
                                </Avatar>
                                <div className={cn("absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-background", resident.status === 'Active' ? 'bg-emerald-500' : 'bg-amber-500')} />
                              </div>
                              <div className="space-y-0.5">
                                <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors line-clamp-1">{resident.name}</h3>
                                <div className="flex items-center gap-1.5">
                                  <Badge variant="outline" className="text-micro h-4.5 font-bold border-muted-foreground/20 bg-muted/30 text-muted-foreground px-1.5 rounded-md">{resident.room}</Badge>
                                  <span className="text-micro font-medium text-muted-foreground/50">
                                    E{Math.max(0, (parseInt(resident.floor, 10) || 1) - 1)}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-9 w-8 rounded-lg hover:bg-muted transition-all">
                                  <MoreHorizontal className="w-4 h-4 text-muted-foreground/40" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-44 rounded-xl p-1.5 border-border/40 shadow-xl bg-background/95 backdrop-blur-xl">
                                <DropdownMenuItem
                                  className="rounded-lg cursor-pointer text-xs font-medium py-2 px-3"
                                  onClick={() => openModal({
                                    id: `edit-${resident.id}`,
                                    title: isKh ? `កែប្រែព័ត៌មានអ្នកជួល: ${resident.name}` : `Edit Resident: ${resident.name}`,
                                    component: (
                                      <ResidentFormContent
                                        mode="edit"
                                        residentName={resident.name}
                                        resident={{
                                          id: resident.id,
                                          fullName: resident.rawName || resident.name,
                                          phone: resident.phone,
                                          telegram: resident.email,
                                          roomId: resident.roomId,
                                          nationalId: resident.nationalId,
                                          emergencyContact: resident.emergencyContact,
                                          nationality: resident.nationality,
                                          depositUsd: resident.depositUsd,
                                          leaseEnd: resident.leaseEndDate,
                                        }}
                                      />
                                    ),
                                    size: 'lg'
                                  })}
                                >
                                  {isKh ? 'កែប្រែព័ត៌មាន' : 'Edit Details'}
                                </DropdownMenuItem>
                                <DropdownMenuLabel className="border-t border-border/20 mt-1.5 pt-1.5" />
                                <DropdownMenuItem
                                  className="rounded-lg cursor-pointer text-xs font-medium py-2 px-3"
                                  onClick={() => openRenew(resident)}
                                >
                                  <RefreshCw className="size-3.5 mr-1.5" />
                                  {isKh ? 'បន្តកិច្ចសន្យា (Renew Lease)' : 'Renew Lease'}
                                </DropdownMenuItem>
                                <DropdownMenuItem 
                                  className="rounded-lg cursor-pointer text-xs font-medium py-2 px-3 text-rose-500"
                                  onClick={() => handleMoveOut(resident.id, resident.name)}
                                >
                                  បញ្ចប់កិច្ចសន្យា / រើចេញ (Move Out)
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>

                          <div className="space-y-3">
                            <div className="space-y-1">
                              <p className="text-micro font-bold text-muted-foreground/60 uppercase tracking-wider">
                                {isKh ? 'ទំនាក់ទំនងបន្ទាន់' : 'Emergency Contact'}
                              </p>
                              <p className="text-xs font-medium text-foreground line-clamp-1">{resident.emergencyContact || '—'}</p>
                              <p className="text-xs text-muted-foreground/80 line-clamp-1">{resident.nationality || 'Cambodian'}</p>
                            </div>

                            <div className="flex items-center gap-3 pt-1">
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div className="flex items-center gap-2 text-muted-foreground/60 hover:text-primary transition-colors cursor-help">
                                        <Send className="w-3.5 h-3.5" />
                                        <span className="text-xs font-medium truncate max-w-[80px]">{resident.email || '—'}</span>
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent className="text-xs">{resident.email || '—'}</TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                                <div className="flex items-center gap-2 text-muted-foreground/60">
                                  <Phone className="w-3.5 h-3.5" />
                                  <span className="text-xs font-medium">{resident.phone}</span>
                                </div>
                            </div>
                          </div>

                          <div className="pt-4 border-t border-border/5 flex items-center justify-between">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Badge className={cn("text-micro font-bold uppercase tracking-wider border-none px-2.5 py-0.5 rounded-full", getStatusColor(resident.status))}>{resident.status}</Badge>
                              {resident.leaseStatus === 'expiring_soon' && (
                                <Badge className="text-micro font-bold border-none px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600">
                                  {isKh ? `កិច្ចសន្យាជិតអស់ (${resident.leaseDaysToEnd ?? 0} ថ្ងៃ)` : `Lease ends in ${resident.leaseDaysToEnd ?? 0}d`}
                                </Badge>
                              )}
                              {resident.leaseStatus === 'expired' && (
                                <Badge className="text-micro font-bold border-none px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600">
                                  {isKh ? 'កិច្ចសន្យាផុតកំណត់' : 'Lease expired'}
                                </Badge>
                              )}
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-9 px-3 rounded-lg text-xs font-bold gap-1.5 hover:bg-primary/5 hover:text-primary transition-all cursor-pointer"
                              onClick={() => openModal({
                                id: `manage-${resident.id}`,
                                title: isKh ? `គ្រប់គ្រង ${resident.name}` : `Manage ${resident.name}`,
                                component: (
                                  <ResidentFormContent
                                    mode="edit"
                                    residentName={resident.name}
                                    resident={{
                                      id: resident.id,
                                      fullName: resident.rawName || resident.name,
                                      phone: resident.phone,
                                      telegram: resident.email,
                                      roomId: resident.roomId,
                                      nationalId: resident.nationalId,
                                      emergencyContact: resident.emergencyContact,
                                      nationality: resident.nationality,
                                      depositUsd: resident.depositUsd,
                                      leaseEnd: resident.leaseEndDate,
                                    }}
                                  />
                                ),
                                size: 'lg'
                              })}
                            >
                              {isKh ? 'គ្រប់គ្រង' : 'Manage'} <ChevronRight className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}

              {/* List View: Clean Data Table */}
              {viewMode === 'list' && (
                <Card className="border border-border bg-card rounded-xl overflow-hidden shadow-2xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="border-b border-border/60 bg-muted/30 text-micro uppercase tracking-wider text-muted-foreground">
                        <tr>
                          <th className="py-3 px-4 pl-5">{t.tenants_col_name}</th>
                          <th className="py-3 px-4">{t.tenants_col_room}</th>
                          <th className="py-3 px-4">{t.tenants_col_phone}</th>
                          <th className="py-3 px-4">{t.status}</th>
                          <th className="py-3 px-4">{language === 'kh' ? 'ការទូទាត់ខែនេះ' : 'Payment Status'}</th>
                          <th className="py-3 px-4 text-right pr-5">{t.actions}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {paginatedResidents.map((resident) => (
                          <tr key={resident.id} className="hover:bg-muted/30 transition-colors">
                            <td className="py-3 px-4 pl-5">
                              <div className="flex items-center gap-3">
                                <Avatar className="size-8.5 rounded-lg border border-border shadow-2xs shrink-0">
                                  <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                                    {getInitials(resident.name)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0">
                                  <p className="font-semibold text-foreground text-xs leading-tight">{resident.name}</p>
                                  <p className="text-xs text-muted-foreground mt-0.5">{resident.nationality || 'Cambodian'}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="space-y-0.5">
                                <span className="font-semibold text-foreground text-xs">
                                  {language === 'kh' ? `បន្ទប់ ${resident.room}` : `Room ${resident.room}`}
                                </span>
                                <p className="text-xs text-muted-foreground">
                                  E{Math.max(0, (parseInt(resident.floor, 10) || 1) - 1)}
                                </p>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="space-y-0.5">
                                <a
                                  href={`tel:${resident.phone}`}
                                  className="text-xs font-mono font-medium text-foreground hover:text-primary transition-colors block"
                                >
                                  {resident.phone}
                                </a>
                                {resident.emergencyContact && (
                                  <p className="text-xs text-muted-foreground">
                                    {language === 'kh' ? 'សង្គ្រោះបន្ទាន់:' : 'Emergency:'} {resident.emergencyContact}
                                  </p>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <Badge className={cn("text-xs font-semibold border px-2 py-0.5 rounded-md", getStatusColor(resident.status))}>
                                  {resident.status === 'Active' ? (language === 'kh' ? 'សកម្ម' : 'Active') : resident.status}
                                </Badge>
                                {resident.leaseStatus === 'expiring_soon' && (
                                  <Badge className="text-micro font-bold border-none px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600">
                                    {isKh ? `ជិតផុត (${resident.leaseDaysToEnd ?? 0}ថ្ងៃ)` : `${resident.leaseDaysToEnd ?? 0}d left`}
                                  </Badge>
                                )}
                                {resident.leaseStatus === 'expired' && (
                                  <Badge className="text-micro font-bold border-none px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-600">
                                    {isKh ? 'ផុតកំណត់' : 'Expired'}
                                  </Badge>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-1.5">
                                <span className={cn(
                                  "size-2 rounded-full shrink-0",
                                  resident.paymentStatus === 'Paid' ? "bg-emerald-500" : "bg-rose-500"
                                )} />
                                <span className={cn(
                                  "text-xs font-semibold",
                                  resident.paymentStatus === 'Paid' ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                                )}>
                                  {resident.paymentStatus === 'Paid' ? (language === 'kh' ? 'បានបង់រួច' : 'Paid') : (language === 'kh' ? 'មិនទាន់បង់' : 'Unpaid')}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right pr-5">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                                  onClick={() => openModal({
                                    id: `list-edit-${resident.id}`,
                                    title: language === 'kh' ? `កែប្រែព័ត៌មានអ្នកជួល: ${resident.name}` : `Edit Resident: ${resident.name}`,
                                    component: (
                                      <ResidentFormContent
                                        mode="edit"
                                        residentName={resident.name}
                                        resident={{
                                          id: resident.id,
                                          fullName: resident.rawName || resident.name,
                                          phone: resident.phone,
                                          telegram: resident.email,
                                          roomId: resident.roomId,
                                          nationalId: resident.nationalId,
                                          emergencyContact: resident.emergencyContact,
                                          nationality: resident.nationality,
                                          depositUsd: resident.depositUsd,
                                          leaseEnd: resident.leaseEndDate,
                                        }}
                                      />
                                    ),
                                    size: 'lg'
                                  })}
                                >
                                  <Edit2 className="size-3.5 mr-1" />
                                  {t.edit}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                                  onClick={() => openRenew(resident)}
                                >
                                  <RefreshCw className="size-3.5 mr-1" />
                                  {isKh ? 'បន្ត' : 'Renew'}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-9 px-2.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                                  onClick={() => handleMoveOut(resident.id, resident.name)}
                                >
                                  <LogOut className="size-3.5 mr-1" />
                                  {language === 'kh' ? 'រើចេញ' : 'Move Out'}
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Pagination: Compact & Clean */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between py-4">
          <p className="text-micro font-bold text-muted-foreground/60 uppercase tracking-wider">
            {isKh
              ? `បង្ហាញ ${(currentPage - 1) * ITEMS_PER_PAGE + 1}—${Math.min(currentPage * ITEMS_PER_PAGE, filteredResidents.length)} នៃ ${filteredResidents.length} នាក់`
              : `Showing ${(currentPage - 1) * ITEMS_PER_PAGE + 1}—${Math.min(currentPage * ITEMS_PER_PAGE, filteredResidents.length)} of ${filteredResidents.length} residents`}
          </p>
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9 rounded-lg border-border/40 bg-background shadow-sm hover:bg-muted transition-all"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <Button
                  key={page}
                  variant={page === currentPage ? 'secondary' : 'ghost'}
                  className={cn(
                    "h-9 w-9 rounded-lg text-xs font-bold transition-all",
                    page === currentPage
                      ? "bg-primary text-white shadow-md shadow-primary/10"
                      : "text-muted-foreground/60 hover:bg-muted"
                  )}
                  onClick={() => setCurrentPage(page)}
                >
                  {page}
                </Button>
              ))}
            </div>

            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9 rounded-lg border-border/40 bg-background shadow-sm hover:bg-muted transition-all"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Renew lease */}
      <Dialog
        open={!!renewTenant}
        onOpenChange={(open) => { if (!open) setRenewTenant(null); }}
      >
        <DialogContent className="max-w-md p-6 rounded-2xl bg-card border-border shadow-2xl">
          {renewTenant && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle className="text-base font-bold flex items-center gap-2">
                  <RefreshCw className="size-4 text-primary" />
                  {isKh ? 'បន្តកិច្ចសន្យាជួល' : 'Renew lease'}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  {renewTenant.name}
                  {renewTenant.leaseEndDate ? ` • ${isKh ? 'ផុតកំណត់បច្ចុប្បន្ន' : 'Current end'}: ${renewTenant.leaseEndDate}` : ''}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-foreground">{isKh ? 'កាលបរិច្ឆេទផុតកំណត់ថ្មី *' : 'New lease end date *'}</label>
                    <div className="flex items-center gap-1">
                      {[6, 12].map((months) => (
                        <button
                          key={months}
                          type="button"
                          onClick={() => {
                            const base = renewTenant.leaseEndDate ? new Date(renewTenant.leaseEndDate) : new Date();
                            if (Number.isNaN(base.getTime())) return;
                            base.setMonth(base.getMonth() + months);
                            setRenewLeaseEnd(base.toISOString().slice(0, 10));
                          }}
                          className="px-2 py-0.5 rounded bg-muted hover:bg-muted/80 text-[11px] font-medium cursor-pointer"
                        >
                          +{months}{isKh ? 'ខែ' : 'm'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Input type="date" value={renewLeaseEnd} onChange={(e) => setRenewLeaseEnd(e.target.value)} className="h-10 text-xs rounded-xl font-mono" />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-muted-foreground">{isKh ? 'ថ្លៃជួលថ្មី ($/ខែ, ទទេ=ដដែល)' : 'New rent ($/mo, blank = same)'}</label>
                    <Input type="number" min="0" step="0.01" placeholder="0.00" value={renewRent} onChange={(e) => setRenewRent(e.target.value)} className="h-9 text-xs rounded-xl font-mono" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-muted-foreground">{isKh ? 'ប្រាក់កក់គោលដៅ ($, ទទេ=ដដែល)' : 'Target deposit ($, blank = same)'}</label>
                    <Input type="number" min="0" step="0.01" placeholder="0.00" value={renewDeposit} onChange={(e) => setRenewDeposit(e.target.value)} className="h-9 text-xs rounded-xl font-mono" />
                  </div>
                </div>
                <p className="text-muted-foreground">
                  {isKh
                    ? 'ថ្លៃជួលថ្មីអនុវត្តចាប់ពីវិក្កយបត្របនಂತರ។ ការប្រែប្រួលប្រាក់កក់ត្រូវបានកត់ត្រាក្នុងបញ្ជីប្រាក់កក់។'
                    : 'A new rent applies from the next bill onward. Any deposit change is written into the deposit ledger.'}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
                <Button variant="outline" className="rounded-xl h-9 text-xs" onClick={() => setRenewTenant(null)}>
                  {isKh ? 'បោះបង់' : 'Cancel'}
                </Button>
                <Button className="rounded-xl h-9 text-xs font-semibold" disabled={renewSubmitting || !renewLeaseEnd} onClick={submitRenew}>
                  {renewSubmitting ? (isKh ? 'កំពុងបន្ត...' : 'Renewing…') : (isKh ? 'បញ្ជាក់ការបន្ត' : 'Confirm renewal')}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Move-out settlement */}
      <Dialog
        open={!!settlementTenant}
        onOpenChange={(open) => {
          if (!open) {
            setSettlementTenant(null);
            setStatement(null);
          }
        }}
      >
        <DialogContent className="max-w-lg p-6 rounded-2xl bg-card border-border shadow-2xl">
          {settlementTenant && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle className="text-base font-bold flex items-center gap-2">
                  <Wallet className="size-4 text-primary" />
                  {isKh ? 'បញ្ចប់កិច្ចសន្យា & ទូទាត់ប្រាក់កក់' : 'Move-out settlement'}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  {settlementTenant.name}
                  {settlement ? ` • ${isKh ? 'បន្ទប់' : 'Room'} ${settlement.roomNumber}` : ''}
                </DialogDescription>
              </DialogHeader>

              {settlementLoading && (
                <p className="text-xs text-muted-foreground py-6 text-center">
                  {isKh ? 'កំពុងគណនា...' : 'Calculating…'}
                </p>
              )}

              {!settlementLoading && settlement && !statement && (
                <>
                  <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{isKh ? 'ប្រាក់កក់កាន់កាប់' : 'Deposit held'}</span>
                      <span className="font-mono font-semibold text-foreground">${depositHeld.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{isKh ? 'ប្រាក់ជំពាក់មិនទាន់បង់' : 'Outstanding arrears'}</span>
                      <span className="font-mono text-rose-500">${outstanding.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{isKh ? 'កាត់សងប្រាក់ជំពាក់' : 'Applied to arrears'}</span>
                      <span className="font-mono">-${appliedToArrears.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{isKh ? 'កាត់តម្លៃខូចខាត' : 'Deductions'}</span>
                      <span className="font-mono">-${deductionsTotal.toFixed(2)}</span>
                    </div>
                    {rentCreditUsd > 0 && (
                      <div className="flex justify-between text-emerald-600">
                        <span>{isKh ? 'ឥណទានថ្លៃជួលមិនទាន់ប្រើ (ថ្ងៃមិននៅ)' : 'Unused-rent credit (days vacated)'}</span>
                        <span className="font-mono">+${rentCreditUsd.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="border-t border-border/50 pt-1.5 flex justify-between font-bold">
                      <span>{isKh ? 'ប្រាក់ត្រូវសងវិញ' : 'Refund to tenant'}</span>
                      <span className="font-mono text-emerald-600">${refundPreview.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      {isKh ? 'កាលបរិច្ឆេទរើចេញ' : 'Move-out date'}
                    </label>
                    <Input
                      type="date"
                      value={moveOutDate}
                      onChange={(e) => {
                        const next = e.target.value;
                        setMoveOutDate(next);
                        if (settlementTenant && next) void loadSettlement(settlementTenant.id, next);
                      }}
                      className="h-9 text-xs rounded-xl font-mono"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-foreground">
                        {isKh ? 'ការកាត់ប្រាក់ (ខូចខាត/ជំពាក់)' : 'Deductions (damage, unpaid extras)'}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 rounded-lg text-xs gap-1"
                        onClick={() => setDeductions((prev) => [...prev, { label: '', amountUsd: '' }])}
                      >
                        <Plus className="size-3" /> {isKh ? 'បន្ថែម' : 'Add'}
                      </Button>
                    </div>

                    {deductions.length === 0 && (
                      <p className="text-xs text-muted-foreground">
                        {isKh ? 'គ្មានការកាត់ប្រាក់ — ប្រាក់កក់ទាំងអស់ត្រូវសងវិញ។' : 'No deductions — the full deposit is refunded.'}
                      </p>
                    )}

                    {deductions.map((deduction, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <Input
                          value={deduction.label}
                          onChange={(e) =>
                            setDeductions((prev) =>
                              prev.map((d, i) => (i === index ? { ...d, label: e.target.value } : d))
                            )
                          }
                          placeholder={isKh ? 'មូលហេតុ (ទ្វារខូច...)' : 'Reason (broken door…)'}
                          className="h-9 text-xs rounded-xl flex-1"
                        />
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={deduction.amountUsd}
                          onChange={(e) =>
                            setDeductions((prev) =>
                              prev.map((d, i) => (i === index ? { ...d, amountUsd: e.target.value } : d))
                            )
                          }
                          placeholder="0.00"
                          className="h-9 w-24 text-xs rounded-xl font-mono"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-9 w-8 text-muted-foreground hover:text-rose-500"
                          onClick={() => setDeductions((prev) => prev.filter((_, i) => i !== index))}
                        >
                          <X className="size-3.5" />
                        </Button>
                      </div>
                    ))}

                    {deductionsTotal > availableAfterArrears && (
                      <p className="text-xs text-rose-500">
                        {isKh
                          ? `ការកាត់ប្រាក់លើសពីប្រាក់កក់ដែលនៅសល់ក្រោយកាត់សងជំពាក់ ($${availableAfterArrears.toFixed(2)})`
                          : `Deductions exceed the deposit left after arrears ($${availableAfterArrears.toFixed(2)} available)`}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
                    <Button variant="outline" className="rounded-xl h-9 text-xs" onClick={() => setSettlementTenant(null)}>
                      {isKh ? 'បោះបង់' : 'Cancel'}
                    </Button>
                    <Button
                      className="rounded-xl h-9 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white"
                      disabled={submittingSettlement || deductionsTotal > availableAfterArrears}
                      onClick={submitMoveOut}
                    >
                      {submittingSettlement
                        ? (isKh ? 'កំពុងរើចេញ...' : 'Checking out…')
                        : (isKh ? 'បញ្ជាក់ការរើចេញ' : 'Confirm checkout')}
                    </Button>
                  </div>
                </>
              )}

              {statement && (
                <>
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{isKh ? 'ប្រាក់កក់' : 'Deposit held'}</span>
                      <span className="font-mono">${Number(statement.depositHeldUsd).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{isKh ? 'កាត់សងប្រាក់ជំពាក់' : 'Applied to arrears'}</span>
                      <span className="font-mono">-${Number(statement.appliedToArrearsUsd).toFixed(2)}</span>
                    </div>
                    {statement.deductions.map((d, i) => (
                      <div key={i} className="flex justify-between">
                        <span className="text-muted-foreground">{d.label || (isKh ? 'ការកាត់ប្រាក់' : 'Deduction')}</span>
                        <span className="font-mono">-${Number(d.amountUsd).toFixed(2)}</span>
                      </div>
                    ))}
                    <div className="border-t border-emerald-500/20 pt-1.5 flex justify-between font-bold text-sm">
                      <span>{isKh ? 'ប្រាក់សងវិញ' : 'Refunded'}</span>
                      <span className="font-mono text-emerald-600">${Number(statement.refundUsd).toFixed(2)}</span>
                    </div>
                    {Number(statement.remainingArrearsUsd) > 0 && (
                      <p className="text-xs text-rose-500 pt-1">
                        {isKh ? 'នៅជំពាក់បន្ថែម' : 'Still owed after deposit'}: ${Number(statement.remainingArrearsUsd).toFixed(2)}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
                    <Button variant="outline" className="rounded-xl h-9 text-xs gap-1.5" onClick={printStatement}>
                      <Printer className="size-3.5" /> {isKh ? 'បោះពុម្ព' : 'Print statement'}
                    </Button>
                    <Button className="rounded-xl h-9 text-xs font-semibold" onClick={() => setSettlementTenant(null)}>
                      {isKh ? 'រួចរាល់' : 'Done'}
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

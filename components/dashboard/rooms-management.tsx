'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { currentBillingMonth } from '@/lib/billing';
import { loadPortalLinks, getPortalLink } from '@/lib/portal/links';
import Link from 'next/link';
import { toast } from 'sonner';
import { Search, Grid3x3, List, Plus, Building2, Users, CheckCircle2, Home, Zap, Edit2, Trash2, MoreHorizontal, DollarSign, Phone, Loader2, Droplets, Receipt, QrCode, Share2, Copy, Check, Clock, UserPlus, Send, LogOut, Eye, Printer, FileText, ExternalLink, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface InvoiceHistoryRow {
  id: string;
  invoice_number: string;
  month_year: string;
  effective_status?: string | null;
  total_usd: number | string | null;
  payment_method?: string | null;
}

/** Raw room row from `/api/rooms`; numeric columns are numeric strings. */
interface RoomApiRow {
  id: string;
  room_number: string;
  floor: number | string | null;
  price_usd: number | string | null;
  status: string | null;
  room_type: string | null;
  tenant_id: string | null;
  tenant_name: string | null;
  tenant_phone: string | null;
  tenant_telegram: string | null;
  tenant_start_date: string | null;
  tenant_lease_end: string | null;
  tenant_deposit_usd: number | string | null;
  invoice_id: string | null;
  invoice_number: string | null;
  invoice_status: string | null;
  invoice_total_usd: number | string | null;
  invoice_total_khr: number | string | null;
  electric_current: number | string | null;
  electric_used: number | string | null;
  water_current: number | string | null;
  water_used: number | string | null;
}

interface RoomRecord {
  id: string;
  roomNumber: string;
  floor: number;
  priceUsd: number;
  status: 'occupied' | 'vacant' | 'maintenance';
  roomType: string;
  tenantId?: string;
  tenantName?: string;
  tenantPhone?: string;
  tenantTelegram?: string;
  tenantStartDate?: string;
  tenantLeaseEnd?: string;
  tenantDepositUsd?: number;
  invoiceId?: string;
  invoiceNumber?: string;
  invoiceStatus?: 'paid' | 'unpaid';
  invoiceTotalUsd?: number;
  invoiceTotalKhr?: number;
  electricCurrent?: number;
  electricUsed?: number;
  waterCurrent?: number;
  waterUsed?: number;
}

export type Room = RoomRecord;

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

export function RoomsManagement({
  title: _title,
  description: _description,
  rooms: _initialRooms
}: {
  title?: string;
  description?: string;
  rooms?: RoomRecord[];
} = {}) {
  const { t, language } = useLanguage();
  const confirm = useConfirm();
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [exchangeRate, setExchangeRate] = useState(4100);
  const [electricRateKhr, setElectricRateKhr] = useState(1000);
  const [waterRateKhr, setWaterRateKhr] = useState(2000);
  const [garbageFeeKhr, setGarbageFeeKhr] = useState(0);
  const [abaAccountName, setAbaAccountName] = useState('');
  const [abaAccountNumber, setAbaAccountNumber] = useState('');
  const [propertyId, setPropertyId] = useState<string>('');
  const [propertyName, setPropertyName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [propertyDistrict, setPropertyDistrict] = useState('');
  const [billingMonth, setBillingMonth] = useState('');
  const [portalLinks, setPortalLinks] = useState<Record<string, string>>({});
  const billingMonthLabel = billingMonth ? billingMonth.split('-').reverse().join('/') : '';
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFloor, setSelectedFloor] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Modals state
  const [room360Modal, setRoom360Modal] = useState<RoomRecord | null>(null);
  const [room360Tab, setRoom360Tab] = useState<'resident' | 'utilities' | 'invoice' | 'history'>('resident');
  const [invoiceModalRoom, setInvoiceModalRoom] = useState<RoomRecord | null>(null);
  const [checkInModalRoom, setCheckInModalRoom] = useState<RoomRecord | null>(null);
  const [editRoomModal, setEditRoomModal] = useState<RoomRecord | null>(null);
  const [isAddRoomOpen, setIsAddRoomOpen] = useState(false);
  const [copiedInvoice, setCopiedInvoice] = useState(false);
  const [doorQrModalRoom, setDoorQrModalRoom] = useState<RoomRecord | null>(null);
  const [copiedPortalLink, setCopiedPortalLink] = useState(false);
  const [invoiceHistory, setInvoiceHistory] = useState<InvoiceHistoryRow[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Form states for Add/Edit Room
  const [formRoomNumber, setFormRoomNumber] = useState('');
  const [formFloor, setFormFloor] = useState('1');
  const [formPriceUsd, setFormPriceUsd] = useState('65');
  const [formRoomType, setFormRoomType] = useState('Fan');
  const [formStatus, setFormStatus] = useState<'occupied' | 'vacant'>('vacant');
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Form state for Check-in Tenant
  const [checkinName, setCheckinName] = useState('');
  const [checkinPhone, setCheckinPhone] = useState('');
  const [checkinTelegram, setCheckinTelegram] = useState('');
  const [checkinDeposit, setCheckinDeposit] = useState('65');
  const [checkinDate, setCheckinDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Quick Meter Entry Modal state
  const [quickMeterRoom, setQuickMeterRoom] = useState<RoomRecord | null>(null);
  const [quickElectricNew, setQuickElectricNew] = useState('');
  const [quickWaterNew, setQuickWaterNew] = useState('');
  const [quickMeterSubmitting, setQuickMeterSubmitting] = useState(false);

  // Move-out & Deposit Settlement Modal state
  const [moveOutModalRoom, setMoveOutModalRoom] = useState<RoomRecord | null>(null);
  const [moveOutElectricFinal, setMoveOutElectricFinal] = useState('');
  const [moveOutWaterFinal, setMoveOutWaterFinal] = useState('');
  const [moveOutDamagesUsd, setMoveOutDamagesUsd] = useState('0');
  const [moveOutReason, setMoveOutReason] = useState('');
  const [moveOutDate, setMoveOutDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [moveOutSubmitting, setMoveOutSubmitting] = useState(false);
  const [moveOutStatement, setMoveOutStatement] = useState<{
    depositHeldUsd: number;
    appliedToArrearsUsd: number;
    refundUsd: number;
    remainingArrearsUsd: number;
    deductions: { label: string; amountUsd: number }[];
    rentCredit?: { creditUsd: number; applies: boolean };
  } | null>(null);

  // Signed portal URLs are minted server-side; load them once the property is known.
  useEffect(() => {
    if (!propertyId) return;
    let cancelled = false;
    loadPortalLinks(propertyId).then((map) => {
      if (!cancelled) setPortalLinks(map);
    });
    return () => {
      cancelled = true;
    };
  }, [propertyId]);

  const fetchRooms = useCallback(() => {
    fetch('/api/rooms')
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.rooms)) {
          if (data.property) {
            setExchangeRate(data.property.exchangeRate || 4100);
            setElectricRateKhr(data.property.electricRateKhr || 1000);
            setWaterRateKhr(data.property.waterRateKhr || 2000);
            setGarbageFeeKhr(data.property.garbageFeeKhr ?? 0);
            setAbaAccountName(data.property.abaAccountName || '');
            setAbaAccountNumber(data.property.abaAccountNumber || '');
            setPropertyId(data.property.id || '');
            setPropertyName(data.property.name || '');
            setOwnerName(data.property.ownerName || '');
            setOwnerPhone(data.property.phone || '');
            setPropertyDistrict(data.property.district || '');
          }
          if (data.month) setBillingMonth(data.month);
          const mapped: RoomRecord[] = (data.rooms as RoomApiRow[]).map((r) => ({
            id: r.id,
            roomNumber: r.room_number.replace(/^Room\s*/i, '') || r.room_number,
            floor: Number(r.floor) || 1,
            priceUsd: Number(r.price_usd ?? 0),
            status: String(r.status || 'vacant').toLowerCase() as RoomRecord['status'],
            roomType: r.room_type || 'Fan',
            tenantId: r.tenant_id ?? undefined,
            tenantName: r.tenant_name ?? undefined,
            tenantPhone: r.tenant_phone ?? undefined,
            tenantTelegram: r.tenant_telegram ?? undefined,
            tenantStartDate: r.tenant_start_date ? new Date(r.tenant_start_date).toLocaleDateString('en-GB') : undefined,
            tenantLeaseEnd: r.tenant_lease_end ? new Date(r.tenant_lease_end).toLocaleDateString('en-GB') : undefined,
            tenantDepositUsd: Number(r.tenant_deposit_usd ?? 0),
            invoiceId: r.invoice_id ?? undefined,
            invoiceNumber: r.invoice_number || (r.room_number ? `INV-${(data.month || '').replace('-', '')}-${r.room_number.replace(/\D/g, '')}` : '—'),
            invoiceStatus: r.invoice_status === 'paid' ? 'paid' : 'unpaid',
            invoiceTotalUsd: Number(r.invoice_total_usd ?? r.price_usd ?? 0),
            invoiceTotalKhr: Math.round(Number(r.invoice_total_khr ?? Number(r.price_usd ?? 0) * exchangeRate)),
            electricCurrent: Number(r.electric_current ?? 0),
            electricUsed: Number(r.electric_used ?? 0),
            waterCurrent: Number(r.water_current ?? 0),
            waterUsed: Number(r.water_used ?? 0),
          }));
          setRooms(mapped);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [exchangeRate]);

  useEffect(() => {
    fetchRooms();
    const handleUpdate = () => {
      setLoading(true);
      fetchRooms();
    };
    window.addEventListener('room-updated', handleUpdate);
    return () => window.removeEventListener('room-updated', handleUpdate);
  }, [fetchRooms]);

  // Real invoice history for the open room's History tab.
  useEffect(() => {
    if (!room360Modal || room360Tab !== 'history') return;
    let cancelled = false;
    fetch(`/api/invoices?roomId=${encodeURIComponent(room360Modal.id)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data?.success) setInvoiceHistory(data.invoices || []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [room360Modal, room360Tab]);

  // Floor naming helper in Cambodian context
  const getFloorLabel = (floor: number) => {
    if (language === 'kh') {
      if (floor === 1) return 'ជាន់ផ្ទាល់ដី (E0)';
      return `ជាន់ទី ${floor - 1} (E${floor - 1})`;
    }
    if (floor === 1) return 'Ground Floor (E0)';
    return `Floor ${floor - 1} (E${floor - 1})`;
  };

  // Room type helper
  const getRoomTypeLabel = (type: string) => {
    switch (type.toLowerCase()) {
      case 'fan':
      case 'standard':
        return language === 'kh' ? 'បន្ទប់កង្ហារ' : 'Fan Room';
      case 'ac':
      case 'air-con':
        return language === 'kh' ? 'បន្ទប់ម៉ាស៊ីនត្រជាក់' : 'Air-Con Room';
      case 'mezzanine':
      case 'loft':
        return language === 'kh' ? 'បន្ទប់មានឡៅតឿ' : 'Mezzanine Room';
      case 'studio':
        return language === 'kh' ? 'បន្ទប់ស្ទូឌីយោ' : 'Studio';
      default:
        return type;
    }
  };

  // Unique floors
  const floors = useMemo(() => {
    const unique = [...new Set(rooms.map(r => r.floor))].sort((a, b) => a - b);
    return unique;
  }, [rooms]);

  // Filtered rooms
  const filteredRooms = useMemo(() => {
    return rooms.filter(room => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        room.roomNumber.toLowerCase().includes(q) ||
        (room.tenantName && room.tenantName.toLowerCase().includes(q)) ||
        (room.tenantPhone && room.tenantPhone.includes(q));
      const matchesFloor = selectedFloor === 'all' || room.floor === parseInt(selectedFloor, 10);
      const matchesStatus = selectedStatus === 'all' || room.status === selectedStatus;
      return matchesSearch && matchesFloor && matchesStatus;
    });
  }, [rooms, searchTerm, selectedFloor, selectedStatus]);

  // Operational metrics
  const stats = useMemo(() => {
    const total = rooms.length;
    const occupied = rooms.filter(r => r.status === 'occupied').length;
    const vacant = rooms.filter(r => r.status === 'vacant').length;
    const occupancyRate = total > 0 ? Math.round((occupied / total) * 100) : 0;

    // Monthly base rent from occupied rooms
    const totalBaseRentUsd = rooms
      .filter(r => r.status === 'occupied')
      .reduce((sum, r) => sum + r.priceUsd, 0);
    const totalBaseRentKhr = Math.round(totalBaseRentUsd * exchangeRate);

    // Paid vs Unpaid this month
    const paidRooms = rooms.filter(r => r.status === 'occupied' && r.invoiceStatus === 'paid');
    const paidCount = paidRooms.length;
    const paidAmountUsd = paidRooms.reduce((sum, r) => sum + (r.invoiceTotalUsd || r.priceUsd), 0);

    const unpaidRooms = rooms.filter(r => r.status === 'occupied' && r.invoiceStatus !== 'paid');
    const unpaidCount = unpaidRooms.length;
    const unpaidAmountUsd = unpaidRooms.reduce((sum, r) => sum + (r.invoiceTotalUsd || r.priceUsd), 0);

    // Meters recorded
    const metersRecordedCount = rooms.filter(r => r.status === 'occupied' && (r.electricUsed || 0) > 0).length;
    const totalKwh = rooms.reduce((sum, r) => sum + (r.electricUsed || 0), 0);
    const totalWater = rooms.reduce((sum, r) => sum + (r.waterUsed || 0), 0);

    return {
      total,
      occupied,
      vacant,
      occupancyRate,
      totalBaseRentUsd,
      totalBaseRentKhr,
      paidCount,
      paidAmountUsd,
      unpaidCount,
      unpaidAmountUsd,
      metersRecordedCount,
      totalKwh,
      totalWater
    };
  }, [rooms, exchangeRate]);

  // Handle Mark as Paid
  const handleTogglePaid = async (room: RoomRecord) => {
    if (!room.invoiceId) {
      toast.error(
        language === 'kh'
          ? 'មិនទាន់មានវិក្កយបត្រសម្រាប់បន្ទប់នេះទេ — សូមបញ្ចូលកុងទ័រ ឬបង្កើតវិក្កយបត្រជាមុន'
          : 'No invoice for this room yet — enter meter readings or generate invoices first',
        { description: room.roomNumber }
      );
      return;
    }

    const nextStatus = room.invoiceStatus === 'paid' ? 'unpaid' : 'paid';
    try {
      const res = await fetch(`/api/invoices/${room.invoiceId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        toast.error(data.error || (language === 'kh' ? 'មិនអាចធ្វើបច្ចុប្បន្នភាពការបង់ប្រាក់បានទេ' : 'Failed to update payment status'));
        return;
      }
      setRooms(prev =>
        prev.map(r => (r.id === room.id ? { ...r, invoiceStatus: nextStatus } : r))
      );
      if (invoiceModalRoom && invoiceModalRoom.id === room.id) {
        setInvoiceModalRoom({ ...invoiceModalRoom, invoiceStatus: nextStatus });
      }
      toast.success(
        language === 'kh'
          ? (nextStatus === 'paid' ? 'បានសម្គាល់ថាបានបង់ប្រាក់' : 'បានសម្គាល់ថាមិនទាន់បង់')
          : (nextStatus === 'paid' ? 'Marked as paid' : 'Marked as unpaid'),
        { description: room.roomNumber }
      );
    } catch (err) {
      console.error(err);
      toast.error(language === 'kh' ? 'មានបញ្ហាក្នុងការភ្ជាប់ម៉ាស៊ីនមេ' : 'Network error updating payment');
    }
  };

  // Handle Room Deletion
  const handleDeleteRoom = async (roomId: string, roomNumber: string) => {
    const confirmMsg =
      language === 'kh'
        ? `តើអ្នកពិតជាចង់លុបបន្ទប់ "${roomNumber}" មែនទេ? វិក្កយបត្រ និងទិន្នន័យចាស់ៗទាំងអស់នឹងត្រូវលុប។`
        : `Are you sure you want to delete Room "${roomNumber}"? All historical invoices will be removed.`;
    const ok = await confirm({
      title: language === 'kh' ? 'លុបបន្ទប់នេះ?' : 'Delete this room?',
      message: confirmMsg,
      confirmLabel: language === 'kh' ? 'លុប' : 'Delete',
      destructive: true,
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/rooms/${roomId}`, { method: 'DELETE' });
      if (res.ok) {
        setRooms(prev => prev.filter(r => r.id !== roomId));
        toast.success(
          language === 'kh' ? `បានលុបបន្ទប់ ${roomNumber}` : `Room ${roomNumber} deleted`
        );
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        toast.error(language === 'kh'
          ? 'បន្ទប់នេះនៅមានអ្នកជួលស្នាក់នៅ — សូមផ្លាស់អ្នកជួលចេញជាមុនសិន។'
          : (data.error || 'This room still has an active tenant. Move the tenant out first.'));
      } else {
        toast.error(data.error || (language === 'kh' ? 'មិនអាចលុបបន្ទប់បានទេ' : 'Could not delete the room'));
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Open Add Room Modal
  const handleOpenAddRoom = () => {
    setFormRoomNumber('');
    setFormFloor('1');
    setFormPriceUsd('65');
    setFormRoomType('Fan');
    setFormStatus('vacant');
    setEditRoomModal(null);
    setIsAddRoomOpen(true);
  };

  // Open Edit Room Modal
  const handleOpenEditRoom = (room: RoomRecord) => {
    setFormRoomNumber(room.roomNumber);
    setFormFloor(String(room.floor));
    setFormPriceUsd(String(room.priceUsd));
    setFormRoomType(room.roomType);
    setFormStatus(room.status === 'occupied' ? 'occupied' : 'vacant');
    setEditRoomModal(room);
    setIsAddRoomOpen(true);
  };

  // Submit Room Add/Edit
  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormSubmitting(true);
    try {
      const payload = {
        roomNumber: formRoomNumber.startsWith('Room') ? formRoomNumber : `Room ${formRoomNumber}`,
        floor: parseInt(formFloor, 10),
        priceUsd: parseFloat(formPriceUsd),
        roomType: formRoomType,
        status: formStatus,
      };

      const url = editRoomModal ? `/api/rooms/${editRoomModal.id}` : '/api/rooms';
      // The room route implements PUT for edits (not PATCH).
      const method = editRoomModal ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setIsAddRoomOpen(false);
        setLoading(true);
        fetchRooms();
        toast.success(editRoomModal
          ? (language === 'kh' ? 'បានធ្វើបច្ចុប្បន្នភាពបន្ទប់' : 'Room updated')
          : (language === 'kh' ? 'បានបន្ថែមបន្ទប់ថ្មី' : 'Room added'));
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || (language === 'kh'
          ? 'មិនអាចរក្សាទុកបន្ទប់បានទេ — សូមពិនិត្យព័ត៌មានម្តងទៀត'
          : 'Could not save the room — please check the details'));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setFormSubmitting(false);
    }
  };

  // Submit Check-in Tenant
  const handleCheckinTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInModalRoom) return;
    setFormSubmitting(true);
    try {
      const res = await fetch('/api/residents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: checkinName,
          phone: checkinPhone,
          telegram: checkinTelegram,
          roomId: checkInModalRoom.id,
          depositUsd: parseFloat(checkinDeposit || '0'),
          startDate: checkinDate,
        }),
      });

      if (res.ok) {
        setCheckInModalRoom(null);
        setCheckinName('');
        setCheckinPhone('');
        setCheckinTelegram('');
        setLoading(true);
        fetchRooms();
        toast.success(language === 'kh' ? 'បានចុះឈ្មោះអ្នកជួលថ្មី' : 'Tenant checked in');
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(
          errData.error ||
            (language === 'kh' ? 'មិនអាចចុះឈ្មោះអ្នកជួលបានទេ' : 'Failed to check in tenant')
        );
      }
    } catch (err) {
      console.error(err);
      toast.error(language === 'kh' ? 'មានបញ្ហាក្នុងការភ្ជាប់ម៉ាស៊ីនមេ' : 'Network error during check-in');
    } finally {
      setFormSubmitting(false);
    }
  };

  // Copy Telegram Invoice text
  const handleCopyInvoice = (room: RoomRecord) => {
    const elKwh = room.electricUsed ?? 0;
    const elCostKhr = elKwh * electricRateKhr;
    const wtM3 = room.waterUsed ?? 0;
    const wtCostKhr = wtM3 * waterRateKhr;
    const garbageKhr = garbageFeeKhr;
    const rentUsd = room.priceUsd;
    const rentKhr = rentUsd * exchangeRate;
    const totalKhr = rentKhr + elCostKhr + wtCostKhr + garbageKhr;
    const totalUsd = (totalKhr / exchangeRate).toFixed(2);

    const isKh = language === 'kh';
    const text = isKh ? `🧾 វិក្កយបត្របន្ទប់ជួល
━━━━━━━━━━━━━━━━━━━━
🏠 បន្ទប់លេខ៖ ${room.roomNumber}
👤 អ្នកជួល៖ ${formatLocalizedName(room.tenantName, true)}
📅 ប្រចាំខែ៖ ${billingMonthLabel}
━━━━━━━━━━━━━━━━━━━━
💵 ថ្លៃបន្ទប់៖ $${rentUsd.toFixed(2)} (${rentKhr.toLocaleString()} ៛)
⚡ ថ្លៃភ្លើង (${elKwh} kWh × ${electricRateKhr.toLocaleString()}៛)៖ ${elCostKhr.toLocaleString()} ៛
💧 ថ្លៃទឹក (${wtM3} m³ × ${waterRateKhr.toLocaleString()}៛)៖ ${wtCostKhr.toLocaleString()} ៛
🗑️ សេវាសំរាម៖ ${garbageKhr.toLocaleString()} ៛
━━━━━━━━━━━━━━━━━━━━
👉 សរុបត្រូវបង់៖
$${totalUsd} (ស្មើ ${totalKhr.toLocaleString()} ៛)

🏦 គណនី ABA KHQR ទទួលប្រាក់៖
• ឈ្មោះគណនី៖ ${abaAccountName}
• លេខគណនី៖ ${abaAccountNumber}
សូមអរគុណ!` : `🧾 Rental Invoice
━━━━━━━━━━━━━━━━━━━━
🏠 Room: ${room.roomNumber}
👤 Tenant: ${formatLocalizedName(room.tenantName, false)}
📅 Billing Month: ${billingMonthLabel}
━━━━━━━━━━━━━━━━━━━━
💵 Room Rent: $${rentUsd.toFixed(2)} (${rentKhr.toLocaleString()} KHR)
⚡ Electricity (${elKwh} kWh × ${electricRateKhr.toLocaleString()} KHR): ${elCostKhr.toLocaleString()} KHR
💧 Water (${wtM3} m³ × ${waterRateKhr.toLocaleString()} KHR): ${wtCostKhr.toLocaleString()} KHR
🗑️ Garbage Fee: ${garbageKhr.toLocaleString()} KHR
━━━━━━━━━━━━━━━━━━━━
👉 Total Due:
$${totalUsd} (approx. ${totalKhr.toLocaleString()} KHR)

🏦 ABA KHQR Account:
• Account Name: ${abaAccountName}
• Account No: ${abaAccountNumber}
Thank you!`;

    navigator.clipboard.writeText(text);
    setCopiedInvoice(true);
    setTimeout(() => setCopiedInvoice(false), 2000);
  };

  /** Signed portal URL for a room — the portal refuses bare /portal/<room> links. */
  const resolvePortalLink = async (room: RoomRecord): Promise<string | null> =>
    portalLinks[room.id] || (await getPortalLink(propertyId, room.id));

  // Copy Tenant Self-Service Portal link
  const handleCopyPortalLink = async (room: RoomRecord) => {
    const link = await resolvePortalLink(room);
    if (!link) {
      toast.error(language === 'kh'
        ? 'មិនអាចបង្កើតតំណផតថលសម្រាប់បន្ទប់នេះបានទេ — សូមព្យាយាមម្តងទៀត'
        : 'Could not create this room\u2019s portal link — please try again');
      return;
    }
    navigator.clipboard.writeText(link);
    setCopiedPortalLink(true);
    setTimeout(() => setCopiedPortalLink(false), 2000);
  };

  // Print 4x6" / A6 Room Door QR Card
  const handlePrintDoorCard = async (room: RoomRecord) => {
    const floorLabel = getFloorLabel(room.floor);
    const roomTypeLabel = getRoomTypeLabel(room.roomType);

    // Open the print window before awaiting the signed link so popup blockers stay quiet.
    const printWindow = window.open('', '_blank', 'width=650,height=850');
    if (!printWindow) {
      window.print();
      return;
    }

    const portalUrl = await resolvePortalLink(room);
    if (!portalUrl) {
      printWindow.close();
      toast.error(language === 'kh'
        ? 'មិនអាចបង្កើតតំណផតថលសម្រាប់បន្ទប់នេះបានទេ — សូមព្យាយាមម្តងទៀត'
        : 'Could not create this room\u2019s portal link — please try again');
      return;
    }
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(portalUrl)}`;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>BONTOB - Door QR Card - Room ${room.roomNumber}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@400;500;600;700;800&family=JetBrains+Mono:wght@600;700&display=swap');
            @page {
              size: 105mm 148mm;
              margin: 6mm;
            }
            * {
              box-sizing: border-box;
              margin: 0;
              padding: 0;
            }
            body {
              font-family: 'Kantumruy Pro', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
              background-color: #ffffff;
              color: #0f172a;
              display: flex;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              padding: 6px;
            }
            .card {
              width: 100%;
              max-width: 380px;
              border: 2.5px solid #0f172a;
              border-radius: 18px;
              padding: 20px 18px;
              text-align: center;
              background: #ffffff;
            }
            .brand-badge {
              display: inline-block;
              background: #0f172a;
              color: #ffffff;
              font-size: 10.5px;
              font-weight: 800;
              letter-spacing: 1.5px;
              text-transform: uppercase;
              padding: 4px 12px;
              border-radius: 20px;
              margin-bottom: 8px;
            }
            .property-name {
              font-size: 14px;
              font-weight: 700;
              color: #0f172a;
              line-height: 1.3;
            }
            .property-sub {
              font-size: 10.5px;
              color: #64748b;
              margin-top: 2px;
              margin-bottom: 12px;
            }
            .room-banner {
              background: #f8fafc;
              border: 1.5px solid #cbd5e1;
              border-radius: 12px;
              padding: 10px;
              margin-bottom: 14px;
            }
            .room-title {
              font-size: 10px;
              font-weight: 700;
              color: #64748b;
              text-transform: uppercase;
              letter-spacing: 1px;
            }
            .room-number {
              font-size: 36px;
              font-weight: 800;
              font-family: 'JetBrains Mono', monospace;
              color: #0284c7;
              line-height: 1.1;
              margin: 2px 0;
            }
            .room-details {
              font-size: 11px;
              font-weight: 600;
              color: #334155;
            }
            .qr-wrapper {
              display: inline-block;
              padding: 10px;
              background: #ffffff;
              border: 2px solid #0f172a;
              border-radius: 14px;
              box-shadow: 0 4px 10px rgba(0,0,0,0.05);
              margin-bottom: 12px;
            }
            .qr-img {
              width: 160px;
              height: 160px;
              display: block;
            }
            .scan-callout {
              font-size: 12.5px;
              font-weight: 700;
              color: #0f172a;
              margin-bottom: 3px;
            }
            .scan-sub {
              font-size: 10px;
              color: #64748b;
              margin-bottom: 12px;
            }
            .features-grid {
              text-align: left;
              background: #f8fafc;
              border: 1px solid #e2e8f0;
              border-radius: 10px;
              padding: 8px 12px;
              font-size: 10.5px;
              line-height: 1.5;
              color: #334155;
              margin-bottom: 12px;
            }
            .feature-row {
              margin: 3px 0;
            }
            .feature-row strong {
              color: #0f172a;
            }
            .footer-contact {
              border-top: 1px solid #e2e8f0;
              padding-top: 8px;
              font-size: 10px;
              color: #64748b;
              line-height: 1.4;
            }
            .footer-contact strong {
              color: #0f172a;
            }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="brand-badge">BONTOB SYSTEM</div>
            <div class="property-name">${propertyName || "BONTOB"}</div>
            <div class="property-sub">${propertyDistrict || ""}</div>

            <div class="room-banner">
              <div class="room-title">ស្លាកសម្គាល់បន្ទប់ / ROOM NUMBER</div>
              <div class="room-number">${room.roomNumber}</div>
              <div class="room-details">${floorLabel} • ${roomTypeLabel}</div>
            </div>

            <div class="qr-wrapper">
              <img src="${qrUrl}" alt="Room ${room.roomNumber} QR Code" class="qr-img" />
            </div>

            <div class="scan-callout">ស្កេនដើម្បីចូលផតថលបន្ទប់</div>
            <div class="scan-sub">Scan to Access Tenant Self-Service Portal</div>

            <div class="features-grid">
              <div class="feature-row">📄 <strong>វិក្កយបត្រ:</strong> ពិនិត្យថ្លៃបន្ទប់ ភ្លើង EDC និងទឹក PPWSA</div>
              <div class="feature-row">💳 <strong>ទូទាត់ប្រាក់:</strong> ស្កេន KHQR គ្រប់ធនាគារ (ABA, Bakong...)</div>
              <div class="feature-row">🔧 <strong>រាយការណ៍ជួសជុល:</strong> បញ្ជូនបញ្ហាដល់ម្ចាស់ផ្ទះ & ជាង</div>
            </div>

            <div class="footer-contact">
              ម្ចាស់ផ្ទះ (Landlord): <strong>${ownerName}${ownerPhone ? ` (${ownerPhone})` : ""}</strong><br />
              ជំនួយបន្ទាន់ (24/7): <strong>${ownerPhone || "—"}</strong>
            </div>
          </div>
          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
              }, 400);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Quick Meter Entry Handlers
  const handleOpenQuickMeter = (room: RoomRecord) => {
    setQuickMeterRoom(room);
    setQuickElectricNew(room.electricCurrent ? String(room.electricCurrent) : '');
    setQuickWaterNew(room.waterCurrent ? String(room.waterCurrent) : '');
  };

  const handleSaveQuickMeter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickMeterRoom) return;
    setQuickMeterSubmitting(true);
    try {
      const eOld = Math.max(0, (quickMeterRoom.electricCurrent || 0) - (quickMeterRoom.electricUsed || 0));
      const eNew = parseFloat(quickElectricNew) || eOld;
      const wOld = Math.max(0, (quickMeterRoom.waterCurrent || 0) - (quickMeterRoom.waterUsed || 0));
      const wNew = parseFloat(quickWaterNew) || wOld;

      const res = await fetch('/api/meters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          month: currentBillingMonth(),
          readings: [
            {
              roomId: quickMeterRoom.id,
              electricOld: eOld,
              electricNew: eNew,
              waterOld: wOld,
              waterNew: wNew,
            }
          ]
        })
      });

      if (res.ok) {
        setQuickMeterRoom(null);
        setLoading(true);
        fetchRooms();
        toast.success(language === 'kh' ? 'បានរក្សាទុកការអានម៉ែត្រ' : 'Meter reading saved');
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(
          errData.error ||
            (language === 'kh' ? 'មិនអាចរក្សាទុកការអានម៉ែត្របានទេ' : 'Failed to save meter reading')
        );
      }
    } catch (err) {
      console.error(err);
      toast.error(language === 'kh' ? 'មានបញ្ហាក្នុងការភ្ជាប់ម៉ាស៊ីនមេ' : 'Network error saving meter reading');
    } finally {
      setQuickMeterSubmitting(false);
    }
  };

  // Move-Out Settlement Handlers
  // Final readings are DIAL numbers (like quick meter entry), seeded from the
  // current dial — seeding usage instead corrupted the final bill.
  const handleOpenMoveOut = (room: RoomRecord) => {
    setMoveOutModalRoom(room);
    setMoveOutStatement(null);
    setMoveOutDate(new Date().toISOString().slice(0, 10));
    setMoveOutElectricFinal(String(room.electricCurrent ?? room.electricUsed ?? 0));
    setMoveOutWaterFinal(String(room.waterCurrent ?? room.waterUsed ?? 0));
    setMoveOutDamagesUsd('0');
    setMoveOutReason('');
  };

  const handleConfirmMoveOut = async () => {
    if (!moveOutModalRoom) return;
    if (!moveOutModalRoom.tenantId) {
      toast.warning(language === 'kh' ? 'បន្ទប់នេះមិនទាន់មានអ្នកជួលទេ' : 'No tenant assigned to this room.');
      return;
    }
    const confirmMsg = language === 'kh'
      ? `តើអ្នកពិតជាចង់បញ្ចប់កិច្ចសន្យា និងរើចេញសម្រាប់បន្ទប់ ${moveOutModalRoom.roomNumber} មែនទេ? បន្ទប់នឹងត្រូវដាក់ជាទំនេរភ្លាមៗ។`
      : `Are you sure you want to finalize checkout and vacate Room ${moveOutModalRoom.roomNumber}?`;
    const ok = await confirm({
      title: language === 'kh' ? 'បញ្ចប់កិច្ចសន្យា?' : 'Finalize checkout?',
      message: confirmMsg,
      confirmLabel: language === 'kh' ? 'រើចេញ' : 'Check out',
      destructive: true,
    });
    if (!ok) return;

    setMoveOutSubmitting(true);
    try {
      const room = moveOutModalRoom;
      const month = /^\d{4}-\d{2}-\d{2}$/.test(moveOutDate) ? moveOutDate.slice(0, 7) : currentBillingMonth();
      const eOld = Math.max(0, (room.electricCurrent || 0) - (room.electricUsed || 0));
      const wOld = Math.max(0, (room.waterCurrent || 0) - (room.waterUsed || 0));
      const eNew = parseFloat(moveOutElectricFinal);
      const wNew = parseFloat(moveOutWaterFinal);
      const damagesUsd = parseFloat(moveOutDamagesUsd) || 0;

      // Step 1: save the final meter readings for the move-out month.
      const meterRes = await fetch('/api/meters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          month,
          readings: [{
            roomId: room.id,
            electricOld: eOld,
            electricNew: Number.isFinite(eNew) ? eNew : eOld,
            waterOld: wOld,
            waterNew: Number.isFinite(wNew) ? wNew : wOld,
          }],
        }),
      });
      if (!meterRes.ok) {
        const data = await meterRes.json().catch(() => ({}));
        toast.error(data.error || (language === 'kh' ? 'មិនអាចរក្សាទុកលេខកុងទ័រចុងក្រោយបានទេ' : 'Could not save the final meter readings'));
        return;
      }

      // Step 2: (re)generate that month's invoice so final usage is billed.
      // Idempotent upsert — preserves payments and any late fee.
      const invRes = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month }),
      });
      if (!invRes.ok) {
        const data = await invRes.json().catch(() => ({}));
        toast.error(data.error || (language === 'kh' ? 'មិនអាចបង្កើតវិក្កយបត្រចុងក្រោយបានទេ' : 'Could not generate the final invoice'));
        return;
      }

      // Step 3: the ONE canonical settlement (same as the Residents page).
      const res = await fetch(`/api/residents/${room.tenantId}/move-out`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moveOutDate,
          deductions: damagesUsd > 0
            ? [{ label: moveOutReason.trim() || (language === 'kh' ? 'ថ្លៃខូចខាត/សម្អាត' : 'Damages / cleaning'), amountUsd: damagesUsd }]
            : [],
          reason: moveOutReason.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setMoveOutStatement(data.statement);
        setLoading(true);
        fetchRooms();
        window.dispatchEvent(new Event('resident-updated'));
        window.dispatchEvent(new Event('invoice-updated'));
        toast.success(data.message || (language === 'kh' ? 'បានបញ្ចប់កិច្ចសន្យា និងរើចេញរួចរាល់' : 'Checkout completed'));
      } else {
        toast.error(
          data.error || (language === 'kh'
            ? 'មិនអាចបញ្ចប់ការរើចេញបានទេ — លេខកុងទ័រ និងវិក្កយបត្រត្រូវបានរក្សាទុក សូមព្យាយាមម្តងទៀត'
            : 'Could not complete checkout — readings and invoice are saved, safe to retry'),
        );
      }
    } catch (err) {
      console.error(err);
    } finally {
      setMoveOutSubmitting(false);
    }
  };

  // 1-Click Telegram Reminder URL
  const getTelegramReminderUrl = (room: RoomRecord) => {
    const isKh = language === 'kh';
    const rentUsd = room.priceUsd;
    const rentKhr = Math.round(rentUsd * exchangeRate);
    const elKwh = room.electricUsed ?? 0;
    const elCostKhr = elKwh * electricRateKhr;
    const wtM3 = room.waterUsed ?? 0;
    const wtCostKhr = wtM3 * waterRateKhr;
    const garbageKhr = garbageFeeKhr;
    const totalKhr = rentKhr + elCostKhr + wtCostKhr + garbageKhr;
    const totalUsd = (totalKhr / exchangeRate).toFixed(2);
    const tenantName = formatLocalizedName(room.tenantName, isKh);

    const message = isKh
      ? `សួស្តីបង ${tenantName}!\n\nសូមជម្រាបជូនវិក្កយបត្របន្ទប់ជួល ${room.roomNumber} ប្រចាំខែ ${billingMonthLabel}៖\n• ថ្លៃបន្ទប់៖ $${rentUsd.toFixed(2)} (${rentKhr.toLocaleString()} ៛)\n• ថ្លៃភ្លើង (${elKwh} kWh × ${electricRateKhr.toLocaleString()}៛)៖ ${elCostKhr.toLocaleString()} ៛\n• ថ្លៃទឹក (${wtM3} m³ × ${waterRateKhr.toLocaleString()}៛)៖ ${wtCostKhr.toLocaleString()} ៛\n• សេវាសំរាម៖ ${garbageKhr.toLocaleString()} ៛\n━━━━━━━━━━━━━━━━━━━━\n👉 សរុបត្រូវទូទាត់៖ $${totalUsd} (ស្មើ ${totalKhr.toLocaleString()} ៛)\n\n🏦 គណនី ABA KHQR ទទួលប្រាក់៖\n• ឈ្មោះ៖ ${abaAccountName}\n• លេខគណនី៖ ${abaAccountNumber}\n\nសូមអរគុណបង!`
      : `Hello ${tenantName}!\n\nHere is your rental invoice for Room ${room.roomNumber} (${billingMonthLabel}):\n• Room Rent: $${rentUsd.toFixed(2)} (${rentKhr.toLocaleString()} KHR)\n• Electricity (${elKwh} kWh × ${electricRateKhr.toLocaleString()} KHR): ${elCostKhr.toLocaleString()} KHR\n• Water (${wtM3} m³ × ${waterRateKhr.toLocaleString()} KHR): ${wtCostKhr.toLocaleString()} KHR\n• Garbage Fee: ${garbageKhr.toLocaleString()} KHR\n━━━━━━━━━━━━━━━━━━━━\n👉 Total Due: $${totalUsd} (approx. ${totalKhr.toLocaleString()} KHR)\n\n🏦 ABA KHQR Account:\n• Account Name: ${abaAccountName}\n• Account No: ${abaAccountNumber}\n\nThank you!`;

    return `https://t.me/share/url?text=${encodeURIComponent(message)}`;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 w-full pb-16">
      <LoadingStatus active={loading} />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-border/40">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              {t.rooms_title}
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-muted text-muted-foreground border border-border">
              <Building2 className="size-3 text-primary" />
              {propertyName || t.dash_property_badge}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {t.rooms_subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={handleOpenAddRoom}
            className="rounded-lg h-9 px-3.5 font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-2xs text-xs gap-1.5 cursor-pointer"
          >
            <Plus className="size-3.5" /> {t.rooms_btn_add}
          </Button>
        </div>
      </div>

      {/* 4 Realistic Production Business Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Card 1: Total Units & Occupancy */}
        <Card className="p-4 rounded-xl border border-border/70 bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{t.rooms_kpi_total}</span>
            <Building2 className="size-3.5 text-muted-foreground" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground">
            {stats.total}{' '}
            <span className="text-xs font-normal text-muted-foreground">
              {language === 'kh' ? t.unit : stats.total === 1 ? 'Unit' : 'Units'}
            </span>
          </div>
          <div className="text-xs text-muted-foreground">
            {stats.occupied} {t.occupied} · {stats.vacant} {t.vacant} ({stats.occupancyRate}%)
          </div>
        </Card>

        {/* Card 2: Total Base Rent Projection */}
        <Card className="p-4 rounded-xl border border-border/70 bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{t.rooms_kpi_revenue}</span>
            <DollarSign className="size-3.5 text-emerald-600" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground font-mono">
            ${stats.totalBaseRentUsd.toFixed(2)}
          </div>
          <div className="text-xs font-mono text-muted-foreground">
            {stats.totalBaseRentKhr.toLocaleString()} ៛ ({language === 'kh' ? 'អត្រា' : 'rate'}{' '}
            {exchangeRate.toLocaleString('en-US')})
          </div>
        </Card>

        {/* Card 3: Collection Status (Paid vs Pending) */}
        <Card className="p-4 rounded-xl border border-border/70 bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{t.rooms_kpi_paid}</span>
            <CheckCircle2 className="size-3.5 text-blue-600" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground font-mono">
            {stats.paidCount}{' '}
            <span className="text-xs font-normal text-muted-foreground">
              / {stats.occupied} {language === 'kh' ? t.unit : stats.occupied === 1 ? 'Unit' : 'Units'}
            </span>
          </div>
          <div className="text-xs text-muted-foreground">
            {stats.unpaidCount > 0 ? (
              <span className="text-rose-600 dark:text-rose-400 font-medium">
                {language === 'kh'
                  ? `${stats.unpaidCount} បន្ទប់មិនទាន់បង់ ($${stats.unpaidAmountUsd.toFixed(2)})`
                  : `${stats.unpaidCount} unpaid ($${stats.unpaidAmountUsd.toFixed(2)})`}
              </span>
            ) : (
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                {language === 'kh' ? '✓ ប្រមូលបានគ្រប់បន្ទប់' : '✓ All rooms collected'}
              </span>
            )}
          </div>
        </Card>

        {/* Card 4: Utility Meters Recorded */}
        <Card className="p-4 rounded-xl border border-border/70 bg-card shadow-2xs space-y-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{t.rooms_kpi_meters}</span>
            <Zap className="size-3.5 text-muted-foreground" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground font-mono">
            {stats.metersRecordedCount}{' '}
            <span className="text-xs font-normal text-muted-foreground">
              / {stats.occupied} {language === 'kh' ? t.unit : stats.occupied === 1 ? 'Unit' : 'Units'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground font-mono">
            <span className="whitespace-nowrap">⚡ {stats.totalKwh} kWh</span>
            <span className="whitespace-nowrap">💧 {stats.totalWater} m³</span>
          </div>
        </Card>
      </div>

      {/* Control Bar: Floor Chips, Status Chips & Search */}
      <div className="space-y-3">
        {/* Floor Navigation Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
          <button
            onClick={() => setSelectedFloor('all')}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap border",
              selectedFloor === 'all'
                ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                : "bg-card text-muted-foreground border-border hover:bg-muted/70 hover:text-foreground"
            )}
          >
            {t.rooms_floor_all} ({rooms.length})
          </button>
          {floors.map(floorNum => {
            const count = rooms.filter(r => r.floor === floorNum).length;
            return (
              <button
                key={floorNum}
                onClick={() => setSelectedFloor(String(floorNum))}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap border",
                  selectedFloor === String(floorNum)
                    ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                    : "bg-card text-muted-foreground border-border hover:bg-muted/70 hover:text-foreground"
                )}
              >
                {getFloorLabel(floorNum)} ({count})
              </button>
            );
          })}
        </div>

        {/* Search, Status & View Toggle */}
        <div className="p-2 border border-border bg-card rounded-xl shadow-2xs flex flex-col md:flex-row gap-2.5 items-center justify-between">
          <div className="relative w-full md:w-80">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={t.search_placeholder}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-9 text-xs rounded-lg bg-background border-border"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-between md:justify-end">
            {/* Status Filter */}
            <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-lg">
              <button
                onClick={() => setSelectedStatus('all')}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer",
                  selectedStatus === 'all' ? "bg-card text-foreground shadow-2xs font-semibold" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t.rooms_filter_all}
              </button>
              <button
                onClick={() => setSelectedStatus('occupied')}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5",
                  selectedStatus === 'occupied' ? "bg-card text-foreground shadow-2xs font-semibold" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span className="size-1.5 rounded-full bg-primary" /> {t.occupied}
              </button>
              <button
                onClick={() => setSelectedStatus('vacant')}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5",
                  selectedStatus === 'vacant' ? "bg-card text-foreground shadow-2xs font-semibold" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span className="size-1.5 rounded-full bg-slate-400" /> {t.vacant}
              </button>
            </div>

            {/* View Toggle */}
            <div className="flex gap-1 bg-muted/60 p-1 rounded-lg">
              <Button
                size="sm"
                variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                className={cn("rounded-md px-2.5 h-7 text-xs font-medium cursor-pointer", viewMode === 'grid' && "bg-card shadow-2xs text-foreground")}
                onClick={() => setViewMode('grid')}
              >
                <Grid3x3 className="size-3.5 mr-1" /> {t.rooms_view_grid}
              </Button>
              <Button
                size="sm"
                variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                className={cn("rounded-md px-2.5 h-7 text-xs font-medium cursor-pointer", viewMode === 'list' && "bg-card shadow-2xs text-foreground")}
                onClick={() => setViewMode('list')}
              >
                <List className="size-3.5 mr-1" /> {t.rooms_view_list}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Rooms Content */}
      {filteredRooms.length === 0 ? (
        <Card className="p-12 border-border/80 bg-card rounded-xl flex flex-col items-center justify-center text-center space-y-2 shadow-xs">
          <Building2 className="size-8 text-muted-foreground" />
          <p className="text-sm font-semibold text-foreground">
            {language === 'kh' ? 'មិនមានបន្ទប់ត្រូវនឹងលក្ខខណ្ឌស្វែងរកទេ' : 'No rooms match your filter'}
          </p>
          <p className="text-xs text-muted-foreground">
            {language === 'kh' ? 'សូមជ្រើសរើសជាន់ ឬស្ថានភាពបន្ទប់ឡើងវិញ' : 'Try resetting your floor or search filters.'}
          </p>
        </Card>
      ) : (
        <>
          {/* GRID VIEW */}
          {viewMode === 'grid' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredRooms.map((room) => {
                const isOccupied = room.status === 'occupied';
                const isPaid = room.invoiceStatus === 'paid';

                return (
                  <Card
                    key={room.id}
                    className={cn(
                      "rounded-xl border bg-card shadow-2xs transition-all overflow-hidden flex flex-col",
                      isOccupied ? "border-border hover:border-primary/50" : "border-dashed border-border bg-muted/20"
                    )}
                  >
                    {/* Card Header: Room Number, Floor/Type & Status Badge */}
                    <div className="p-3.5 pb-3 flex items-start justify-between border-b border-border">
                      <div className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setRoom360Modal(room);
                            setRoom360Tab('resident');
                          }}
                          className="flex items-center gap-2 group/title cursor-pointer text-left"
                          title={language === 'kh' ? 'មើលព័ត៌មានបន្ទប់លម្អិត (Room 360°)' : 'View Complete Room Details (Room 360°)'}
                        >
                          <h3 className="font-bold text-base text-foreground tracking-tight group-hover/title:text-primary transition-colors flex items-center gap-1.5">
                            {language === 'kh' ? `បន្ទប់ ${room.roomNumber}` : `Room ${room.roomNumber}`}
                            <Eye className="size-3.5 text-primary opacity-0 group-hover/title:opacity-100 transition-opacity" />
                          </h3>
                        </button>
                        <p className="text-xs text-muted-foreground">
                          {getFloorLabel(room.floor)} · {getRoomTypeLabel(room.roomType)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className={cn(
                          "text-xs font-semibold px-2 py-0.5 rounded-md border",
                          isOccupied
                            ? "bg-primary/10 text-primary border-primary/20"
                            : "bg-muted text-muted-foreground border-border"
                        )}>
                          {isOccupied ? t.occupied : t.vacant}
                        </span>

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="size-7 rounded-lg text-muted-foreground hover:bg-muted cursor-pointer">
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52 rounded-xl text-xs">
                            <DropdownMenuItem
                              onClick={() => {
                                setRoom360Modal(room);
                                setRoom360Tab('resident');
                              }}
                              className="gap-2 cursor-pointer font-semibold text-primary"
                            >
                              <Eye className="size-3.5 text-primary" /> {language === 'kh' ? 'ព័ត៌មានលម្អិតបន្ទប់ (360°)' : 'Room 360° Overview'}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => setDoorQrModalRoom(room)}
                              className="gap-2 cursor-pointer font-medium text-foreground"
                            >
                              <QrCode className="size-3.5 text-primary" /> {language === 'kh' ? 'ស្លាក QR បិទមុខបន្ទប់' : 'Print Door QR Card'}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {isOccupied && (
                              <>
                                <DropdownMenuItem onClick={() => handleOpenQuickMeter(room)} className="gap-2 cursor-pointer text-amber-600 dark:text-amber-400 font-medium">
                                  <Zap className="size-3.5" /> {language === 'kh' ? 'កត់កុងទ័របន្ទប់នេះ' : 'Record Meter'}
                                </DropdownMenuItem>
                                {!isPaid && (
                                  <DropdownMenuItem asChild className="gap-2 cursor-pointer font-medium">
                                    <a href={getTelegramReminderUrl(room)} target="_blank" rel="noreferrer">
                                      <Send className="size-3.5 text-primary" /> {language === 'kh' ? 'ផ្ញើការរំលឹកតាម Telegram' : 'Send Telegram reminder'}
                                    </a>
                                  </DropdownMenuItem>
                                )}
                                {isPaid && (
                                  <DropdownMenuItem onClick={() => handleCopyInvoice(room)} className="gap-2 cursor-pointer font-medium">
                                    <Copy className="size-3.5 text-muted-foreground" /> {language === 'kh' ? 'ចម្លងសារវិក្កយបត្រ' : 'Copy invoice message'}
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem onClick={() => handleOpenMoveOut(room)} className="gap-2 cursor-pointer text-primary font-medium">
                                  <LogOut className="size-3.5" /> {language === 'kh' ? 'ទូទាត់ប្រាក់កក់ពេលចេញ' : 'Move-out Settlement'}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                              </>
                            )}
                            <DropdownMenuItem onClick={() => handleOpenEditRoom(room)} className="gap-2 cursor-pointer">
                              <Edit2 className="size-3.5" /> {t.rooms_btn_edit}
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild className="gap-2 cursor-pointer">
                              <Link href="/dashboard/meters">
                                <Zap className="size-3.5 text-muted-foreground" /> {t.rooms_btn_manage_meters}
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => handleDeleteRoom(room.id, room.roomNumber)}
                              className="gap-2 text-rose-600 dark:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="size-3.5" /> {t.delete}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="p-3.5 space-y-3 flex-1">
                      {isOccupied ? (
                        <>
                          {/* Tenant Info & Rent */}
                          <div className="flex items-center justify-between text-xs">
                            <div className="min-w-0 pr-2">
                              <div className="text-micro uppercase font-semibold text-muted-foreground">
                                {t.rooms_col_tenant}
                              </div>
                              <div className="font-semibold text-foreground truncate mt-0.5">
                                {formatLocalizedName(room.tenantName, language === 'kh')}
                              </div>
                              <a
                                href={`tel:${room.tenantPhone}`}
                                className="text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1 mt-0.5 font-mono"
                              >
                                <Phone className="size-3" /> {room.tenantPhone}
                              </a>
                            </div>

                            <div className="text-right shrink-0">
                              <div className="text-micro uppercase font-semibold text-muted-foreground">
                                {t.rooms_col_rent}
                              </div>
                              <div className="font-bold text-sm text-foreground font-mono mt-0.5">
                                ${room.priceUsd.toFixed(2)}
                              </div>
                              <div className="text-xs text-muted-foreground font-mono">
                                ≈ {(room.priceUsd * exchangeRate).toLocaleString()} ៛
                              </div>
                            </div>
                          </div>

                          {/* Billing & Meter Status Row */}
                          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60 text-xs">
                            {/* Monthly Bill */}
                            <div className="space-y-0.5">
                              <span className="text-xs text-muted-foreground block">{language === 'kh' ? 'វិក្កយបត្រខែនេះ' : 'Monthly Bill'}</span>
                              <div className="flex items-center gap-1.5">
                                <span className={cn(
                                  "size-2 rounded-full shrink-0",
                                  isPaid ? "bg-emerald-500" : "bg-rose-500"
                                )} />
                                <span className="font-bold font-mono text-foreground">
                                  ${room.invoiceTotalUsd?.toFixed(2)}
                                </span>
                              </div>
                              <div>
                                <span className={cn(
                                  "text-xs font-semibold",
                                  isPaid ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                                )}>
                                  {isPaid ? t.rooms_bill_paid : t.rooms_bill_unpaid}
                                </span>
                              </div>
                            </div>

                            {/* Meter Readings */}
                            <button
                              type="button"
                              onClick={() => handleOpenQuickMeter(room)}
                              className="text-left space-y-0.5 group cursor-pointer hover:opacity-80 transition-opacity"
                              title={language === 'kh' ? 'ចុចដើម្បីកត់កុងទ័របន្ទប់នេះ' : 'Click to enter meter reading'}
                            >
                              <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>{language === 'kh' ? 'កុងទ័រប្រើប្រាស់' : 'Meters'}</span>
                                <span className="text-amber-600 dark:text-amber-400 font-medium group-hover:underline flex items-center gap-0.5">
                                  <Zap className="size-2.5" />
                                  {language === 'kh' ? 'កត់លេខ' : 'Edit'}
                                </span>
                              </div>
                              <div className="font-medium text-foreground text-xs font-mono">
                                ⚡ +{room.electricUsed || 0} kWh
                              </div>
                              <div className="font-medium text-muted-foreground text-xs font-mono">
                                💧 +{room.waterUsed || 0} m³
                              </div>
                            </button>
                          </div>
                        </>
                      ) : (
                        /* Vacant Room Details & Check-in Callout */
                        <div className="space-y-3 py-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">{t.rooms_col_rent}:</span>
                            <span className="font-mono font-bold text-sm text-foreground">
                              ${room.priceUsd.toFixed(2)} / {t.month}
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-muted/50 border border-border text-xs text-muted-foreground font-medium">
                            ✓ {t.rooms_ready_to_rent}
                          </div>
                          <Button
                            size="sm"
                            onClick={() => {
                              setCheckInModalRoom(room);
                              setCheckinDeposit(String(room.priceUsd));
                            }}
                            className="w-full h-9 rounded-xl font-semibold text-xs shadow-2xs gap-1.5 cursor-pointer"
                          >
                            <UserPlus className="size-3.5" /> {t.rooms_btn_checkin}
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Card Actions Footer — quick actions stay visible, not in the overflow menu */}
                    {isOccupied && (
                      <div className="p-2.5 border-t border-border bg-muted/20 mt-auto">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {!isPaid ? (
                            <Button
                              size="sm"
                              onClick={() => handleTogglePaid(room)}
                              className="h-9 min-w-[96px] flex-1 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1 shadow-2xs cursor-pointer"
                            >
                              <CheckCircle2 className="size-3.5" />
                              {language === 'kh' ? 'ទទួលប្រាក់' : 'Collect'}
                            </Button>
                          ) : (
                            <span className="inline-flex h-9 min-w-[96px] flex-1 items-center justify-center gap-1 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="size-3.5" />
                              {language === 'kh' ? 'បានបង់' : 'Paid'}
                            </span>
                          )}

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenQuickMeter(room)}
                            className="h-9 min-w-[80px] flex-1 rounded-xl text-xs font-medium border-border hover:bg-muted/50 gap-1 cursor-pointer"
                          >
                            <Zap className="size-3.5 text-amber-600 dark:text-amber-400" />
                            {language === 'kh' ? 'កុងទ័រ' : 'Meter'}
                          </Button>

                          <Link href="/dashboard/maintenance" className="min-w-[80px] flex-1">
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full h-9 rounded-xl text-xs font-medium border-border hover:bg-muted/50 gap-1 cursor-pointer"
                            >
                              <Wrench className="size-3.5 text-muted-foreground" />
                              {language === 'kh' ? 'ជួសជុល' : 'Repair'}
                            </Button>
                          </Link>

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setInvoiceModalRoom(room)}
                            className="h-9 min-w-[84px] flex-1 rounded-xl text-xs font-medium border-border hover:bg-muted/50 gap-1 cursor-pointer"
                          >
                            <Receipt className="size-3.5 text-primary" />
                            {language === 'kh' ? 'វិក្កយបត្រ' : 'Invoice'}
                          </Button>
                        </div>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}

          {/* LIST / TABLE VIEW */}
          {viewMode === 'list' && (
            <Card className="border border-border/80 rounded-xl bg-card shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border/60 text-xs font-semibold text-muted-foreground">
                      <th className="py-3 px-4">{t.rooms_col_number}</th>
                      <th className="py-3 px-4">{t.rooms_col_floor}</th>
                      <th className="py-3 px-4">{t.rooms_col_type}</th>
                      <th className="py-3 px-4">{t.rooms_col_rent}</th>
                      <th className="py-3 px-4">{t.rooms_col_tenant}</th>
                      <th className="py-3 px-4">កុងទ័រភ្លើង-ទឹក</th>
                      <th className="py-3 px-4 text-center">វិក្កយបត្រខែនេះ</th>
                      <th className="py-3 px-4 text-right">{t.actions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {filteredRooms.map((room) => {
                      const isOccupied = room.status === 'occupied';
                      const isPaid = room.invoiceStatus === 'paid';

                      return (
                        <tr key={room.id} className="hover:bg-muted/20 transition-colors">
                          <td className="py-3 px-4 font-bold text-foreground">
                            <button
                              type="button"
                              onClick={() => {
                                setRoom360Modal(room);
                                setRoom360Tab('resident');
                              }}
                              className="flex items-center gap-2 group cursor-pointer text-left"
                            >
                              <span className="flex size-7 rounded-lg bg-primary/10 font-bold text-primary items-center justify-center text-xs group-hover:bg-primary group-hover:text-primary-foreground transition-colors font-mono">
                                {room.roomNumber}
                              </span>
                              <span className="group-hover:text-primary transition-colors">{language === 'kh' ? `បន្ទប់ ${room.roomNumber}` : `Room ${room.roomNumber}`}</span>
                              <Eye className="size-3.5 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                            </button>
                          </td>
                          <td className="py-3 px-4 text-muted-foreground text-xs">{getFloorLabel(room.floor)}</td>
                          <td className="py-3 px-4 text-muted-foreground text-xs">{getRoomTypeLabel(room.roomType)}</td>
                          <td className="py-3 px-4 font-mono font-bold text-foreground">
                            ${room.priceUsd.toFixed(2)}
                          </td>
                          <td className="py-3 px-4 text-xs font-medium text-foreground">
                            {isOccupied ? (
                              <div>
                                <div className="font-semibold">{formatLocalizedName(room.tenantName, language === 'kh')}</div>
                                <div className="text-muted-foreground text-xs">{room.tenantPhone}</div>
                              </div>
                            ) : (
                              <span className="text-emerald-600 font-normal">
                                ✓ {t.rooms_ready_to_rent}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {isOccupied ? (
                              <button
                                type="button"
                                onClick={() => handleOpenQuickMeter(room)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-muted/40 hover:bg-amber-500/10 text-foreground hover:text-amber-600 transition-colors cursor-pointer"
                                title={language === 'kh' ? 'កត់កុងទ័រ' : 'Record Meter'}
                              >
                                ⚡ +{room.electricUsed || 0} kWh · 💧 +{room.waterUsed || 0} m³
                              </button>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            {isOccupied ? (
                              <Badge
                                className={cn(
                                  "text-xs font-semibold border px-2 py-0.5 rounded-lg",
                                  isPaid
                                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                    : "bg-rose-500/10 text-rose-600 border-rose-500/20"
                                )}
                              >
                                {isPaid
                                  ? `${language === 'kh' ? 'បានបង់' : 'Paid'} $${room.invoiceTotalUsd?.toFixed(2)}`
                                  : `${language === 'kh' ? 'ជំពាក់' : 'Due'} $${room.invoiceTotalUsd?.toFixed(2)}`}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-xs text-muted-foreground">
                                {t.vacant}
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setRoom360Modal(room);
                                  setRoom360Tab('resident');
                                }}
                                className="h-7 px-2 text-xs text-primary gap-1 cursor-pointer border-border/80 hover:bg-muted"
                                title={language === 'kh' ? 'ព័ត៌មានលម្អិតបន្ទប់ 360°' : 'Room 360° Profile'}
                              >
                                <Eye className="size-3" /> {language === 'kh' ? 'ទិដ្ឋភាព 360°' : '360°'}
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setDoorQrModalRoom(room)}
                                className="h-7 px-2 text-xs text-foreground gap-1 cursor-pointer border-border/80 hover:bg-muted"
                                title={language === 'kh' ? 'ស្លាក QR បិទមុខបន្ទប់' : 'Door QR Card'}
                              >
                                <QrCode className="size-3 text-primary" /> {language === 'kh' ? 'ស្លាក QR' : 'QR Card'}
                              </Button>
                              {isOccupied ? (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setInvoiceModalRoom(room)}
                                    className="h-7 px-2 text-xs text-primary gap-1 cursor-pointer"
                                  >
                                    <Receipt className="size-3" /> {t.rooms_btn_invoice}
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleTogglePaid(room)}
                                    className={cn(
                                      "h-7 px-2 text-xs gap-1 cursor-pointer",
                                      isPaid ? "text-muted-foreground" : "text-emerald-600 font-semibold"
                                    )}
                                  >
                                    {isPaid
                                      ? (language === 'kh' ? 'កែជាមិនទាន់បង់' : 'Mark Unpaid')
                                      : (language === 'kh' ? 'កត់ថាបានបង់' : 'Mark Paid')}
                                  </Button>
                                </>
                              ) : (
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    setCheckInModalRoom(room);
                                    setCheckinDeposit(String(room.priceUsd));
                                  }}
                                  className="h-7 px-2 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1 cursor-pointer"
                                >
                                  <UserPlus className="size-3" /> {t.rooms_btn_checkin}
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                                onClick={() => handleOpenEditRoom(room)}
                              >
                                <Edit2 className="size-3" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      {/* =========================================================================
          SHOWCASE DEMO 1: ONE ROOM, COMPLETE INFORMATION (ROOM 360° OVERVIEW)
         ========================================================================= */}
      <Dialog open={!!room360Modal} onOpenChange={() => setRoom360Modal(null)}>
        <DialogContent className="max-w-2xl p-6 rounded-2xl bg-card border-border shadow-2xl">
          {room360Modal && (
            <div className="space-y-5">
              {/* Top Room Banner */}
              <div className="flex items-start justify-between border-b border-border/60 pb-4">
                <div className="flex items-center gap-3">
                  <div className="size-12 rounded-xl bg-primary/10 text-primary font-bold text-lg flex items-center justify-center font-mono shadow-2xs">
                    {room360Modal.roomNumber}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
                        {language === 'kh' ? `ព័ត៌មានលម្អិតបន្ទប់ ${room360Modal.roomNumber}` : `Room ${room360Modal.roomNumber} — Complete Overview`}
                      </DialogTitle>
                      <Badge className={cn(
                        "text-xs px-2.5 py-0.5 rounded-lg border",
                        room360Modal.status === 'occupied'
                          ? "bg-primary/10 text-primary border-primary/20"
                          : "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                      )}>
                        {room360Modal.status === 'occupied' ? t.occupied : t.vacant}
                      </Badge>
                    </div>
                    <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                      {getFloorLabel(room360Modal.floor)} • {getRoomTypeLabel(room360Modal.roomType)} • ${room360Modal.priceUsd.toFixed(2)}/mo (≈ {(room360Modal.priceUsd * exchangeRate).toLocaleString()} ៛)
                    </DialogDescription>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-micro uppercase font-semibold text-muted-foreground">{language === 'kh' ? 'ថ្លៃបន្ទប់គោល' : 'Base Rent'}</div>
                  <div className="text-xl font-bold font-mono text-foreground">${room360Modal.priceUsd.toFixed(2)}</div>
                  <div className="text-xs text-muted-foreground font-mono">≈ {(room360Modal.priceUsd * exchangeRate).toLocaleString()} ៛</div>
                </div>
              </div>

              {/* Segmented Tab Controls */}
              <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-xl">
                {[
                  { id: 'resident', label: language === 'kh' ? 'អ្នកជួល & កិច្ចសន្យា' : 'Resident & Lease', icon: Users },
                  { id: 'utilities', label: language === 'kh' ? 'កុងទ័រភ្លើង-ទឹក' : 'Utilities', icon: Zap },
                  { id: 'invoice', label: language === 'kh' ? 'វិក្កយបត្រ & KHQR' : 'Invoices & KHQR', icon: Receipt },
                  { id: 'history', label: language === 'kh' ? 'ប្រវត្តិបន្ទប់' : 'Room History', icon: Clock },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => {
                      const nextTab = tab.id as 'resident' | 'utilities' | 'invoice' | 'history';
                      setRoom360Tab(nextTab);
                      if (nextTab === 'history') setHistoryLoading(true);
                    }}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                      room360Tab === tab.id
                        ? "bg-background text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <tab.icon className="size-3.5" />
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>

              {/* TAB 1: Resident & Lease Information */}
              {room360Tab === 'resident' && (
                <div className="space-y-4 animate-in fade-in duration-200">
                  {room360Modal.status === 'occupied' ? (
                    <div className="space-y-3.5">
                      <div className="p-4 rounded-xl border border-border/80 bg-muted/20 space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="text-xs text-muted-foreground block">{language === 'kh' ? 'ឈ្មោះអ្នកជួលបច្ចុប្បន្ន' : 'Current Resident'}</span>
                            <h4 className="text-sm font-bold text-foreground">
                              {formatLocalizedName(room360Modal.tenantName, language === 'kh')}
                            </h4>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <a
                              href={`tel:${room360Modal.tenantPhone}`}
                              className="px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-medium hover:bg-muted transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <Phone className="size-3.5 text-primary" />
                              <span>{room360Modal.tenantPhone}</span>
                            </a>
                            <a
                              href={getTelegramReminderUrl(room360Modal)}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400 text-xs font-medium hover:bg-sky-500/20 transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <Send className="size-3.5" />
                              <span>Telegram</span>
                            </a>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setDoorQrModalRoom(room360Modal)}
                              className="px-2.5 py-1.5 rounded-lg border border-border bg-card text-xs font-medium hover:bg-muted transition-colors flex items-center gap-1.5 cursor-pointer"
                              title={language === 'kh' ? 'ស្លាក QR បិទមុខបន្ទប់' : 'Door QR Card'}
                            >
                              <QrCode className="size-3.5 text-primary" />
                              <span>{language === 'kh' ? 'ស្លាក QR' : 'Door QR'}</span>
                            </Button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-border/40">
                          <div>
                            <span className="text-xs text-muted-foreground block">{language === 'kh' ? 'ថ្ងៃចូលស្នាក់នៅ' : 'Move-in Date'}</span>
                            <span className="font-semibold text-foreground">{room360Modal.tenantStartDate || '—'}</span>
                          </div>
                          <div>
                            <span className="text-xs text-muted-foreground block">{language === 'kh' ? 'កាលបរិច្ឆេទផុតកំណត់' : 'Lease Expiry'}</span>
                            <span className="font-semibold text-foreground">{room360Modal.tenantLeaseEnd || '—'}</span>
                          </div>
                          <div>
                            <span className="text-xs text-muted-foreground block">{language === 'kh' ? 'ប្រាក់កក់ធានា (Deposit)' : 'Security Deposit'}</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                              ${(room360Modal.tenantDepositUsd || room360Modal.priceUsd).toFixed(2)} (≈ {((room360Modal.tenantDepositUsd || room360Modal.priceUsd) * exchangeRate).toLocaleString()} ៛)
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Quick Operations Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-border bg-card">
                        <div className="flex items-center gap-2">
                          <a
                            href="/dashboard/residents"
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20 transition-all cursor-pointer"
                          >
                            <ExternalLink className="size-3.5" />
                            {language === 'kh' ? 'មើលកំណត់ត្រាអ្នកជួល' : 'View tenant record'}
                          </a>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const r = room360Modal;
                            setRoom360Modal(null);
                            handleOpenMoveOut(r);
                          }}
                          className="h-9 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 border-rose-500/30 cursor-pointer"
                        >
                          <LogOut className="size-3.5 mr-1" />
                          {language === 'kh' ? 'ទូទាត់ប្រាក់កក់ពេលចេញ' : 'Move-Out Settlement'}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-8 text-center space-y-3 border border-dashed border-emerald-500/40 rounded-xl bg-emerald-500/5">
                      <Home className="size-10 text-emerald-600 mx-auto" />
                      <h4 className="font-bold text-sm text-foreground">
                        {language === 'kh' ? 'បន្ទប់ទំនេរ អាចជួលបានភ្លាមៗ' : 'Room is Vacant & Ready for Lease'}
                      </h4>
                      <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                        {language === 'kh' ? 'ចុះឈ្មោះអ្នកជួលថ្មីដើម្បីបង្កើតកិច្ចសន្យា កត់ត្រាប្រាក់កក់ និងចាប់ផ្តើមគណនាវិក្កយបត្រ។' : 'Register a new tenant to create their lease, record security deposit, and start monthly billing.'}
                      </p>
                      <Button
                        size="sm"
                        onClick={() => {
                          const r = room360Modal;
                          setRoom360Modal(null);
                          setCheckInModalRoom(r);
                        }}
                        className="rounded-xl h-9 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                      >
                        <UserPlus className="size-3.5 mr-1.5" />
                        {language === 'kh' ? 'ចុះឈ្មោះអ្នកជួលថ្មី' : 'Check-in Tenant'}
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: Utilities (Electricity & Water) */}
              {room360Tab === 'utilities' && (
                <div className="space-y-4 animate-in fade-in duration-200">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    {/* Electricity card */}
                    <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-2">
                      <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 font-bold">
                        <span className="flex items-center gap-1.5">
                          <Zap className="size-4" />
                          {language === 'kh' ? 'កុងទ័រភ្លើង (EDC)' : 'Electricity'}
                        </span>
                        <span className="text-xs font-mono">{electricRateKhr.toLocaleString()} ៛/kWh</span>
                      </div>
                      <div className="space-y-1 pt-1">
                        <div className="flex justify-between text-muted-foreground">
                          <span>{language === 'kh' ? 'លេខចាស់' : 'Previous'}:</span>
                          <span className="font-mono">{Math.max(0, ((room360Modal.electricCurrent ?? 0)) - ((room360Modal.electricUsed ?? 0)))}</span>
                        </div>
                        <div className="flex justify-between text-foreground font-semibold">
                          <span>{language === 'kh' ? 'លេខថ្មី' : 'Current'}:</span>
                          <span className="font-mono">{(room360Modal.electricCurrent ?? 0)}</span>
                        </div>
                        <div className="border-t border-amber-500/20 pt-1.5 flex justify-between font-bold">
                          <span>{language === 'kh' ? 'ប្រើប្រាស់' : 'Usage'}:</span>
                          <span className="font-mono text-amber-600 dark:text-amber-400">+{(room360Modal.electricUsed ?? 0)} kWh</span>
                        </div>
                        <div className="flex justify-between font-mono text-xs text-muted-foreground">
                          <span>{language === 'kh' ? 'ទឹកប្រាក់' : 'Cost'}:</span>
                          <span>{(((room360Modal.electricUsed ?? 0)) * electricRateKhr).toLocaleString()} ៛ (${((((room360Modal.electricUsed ?? 0)) * electricRateKhr) / exchangeRate).toFixed(2)})</span>
                        </div>
                      </div>
                    </div>

                    {/* Water card */}
                    <div className="p-4 rounded-xl border border-sky-500/30 bg-sky-500/5 space-y-2">
                      <div className="flex items-center justify-between text-sky-600 dark:text-sky-400 font-bold">
                        <span className="flex items-center gap-1.5">
                          <Droplets className="size-4" />
                          {language === 'kh' ? 'កុងទ័រទឹក (PPWSA)' : 'Water'}
                        </span>
                        <span className="text-xs font-mono">{waterRateKhr.toLocaleString()} ៛/m³</span>
                      </div>
                      <div className="space-y-1 pt-1">
                        <div className="flex justify-between text-muted-foreground">
                          <span>{language === 'kh' ? 'លេខចាស់' : 'Previous'}:</span>
                          <span className="font-mono">{Math.max(0, ((room360Modal.waterCurrent ?? 0)) - ((room360Modal.waterUsed ?? 0)))}</span>
                        </div>
                        <div className="flex justify-between text-foreground font-semibold">
                          <span>{language === 'kh' ? 'លេខថ្មី' : 'Current'}:</span>
                          <span className="font-mono">{(room360Modal.waterCurrent ?? 0)}</span>
                        </div>
                        <div className="border-t border-sky-500/20 pt-1.5 flex justify-between font-bold">
                          <span>{language === 'kh' ? 'ប្រើប្រាស់' : 'Usage'}:</span>
                          <span className="font-mono text-sky-600 dark:text-sky-400">+{(room360Modal.waterUsed ?? 0)} m³</span>
                        </div>
                        <div className="flex justify-between font-mono text-xs text-muted-foreground">
                          <span>{language === 'kh' ? 'ទឹកប្រាក់' : 'Cost'}:</span>
                          <span>{(((room360Modal.waterUsed ?? 0)) * waterRateKhr).toLocaleString()} ៛ (${((((room360Modal.waterUsed ?? 0)) * waterRateKhr) / exchangeRate).toFixed(2)})</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-card">
                    <span className="text-xs text-muted-foreground">
                      {language === 'kh' ? 'ត្រូវការកត់ត្រាលេខកុងទ័រថ្មី?' : 'Need to update meter readings?'}
                    </span>
                    <Button
                      size="sm"
                      onClick={() => {
                        const r = room360Modal;
                        setRoom360Modal(null);
                        handleOpenQuickMeter(r);
                      }}
                      className="rounded-lg h-9 text-xs font-semibold gap-1.5 cursor-pointer"
                    >
                      <Zap className="size-3.5" />
                      {language === 'kh' ? 'កត់លេខកុងទ័រភ្លាមៗ' : 'Quick Meter Entry'}
                    </Button>
                  </div>
                </div>
              )}

              {/* TAB 3: Invoice & Payment (KHQR, Telegram, Receipt) */}
              {room360Tab === 'invoice' && (
                <div className="space-y-4 animate-in fade-in duration-200">
                  <div className="p-4 rounded-xl border border-border/80 bg-muted/20 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between pb-2 border-b border-border/40">
                      <span className="font-semibold text-foreground">{language === 'kh' ? `ស្ថានភាពវិក្កយបត្រ (ខែ ${billingMonthLabel})` : `Invoice Status (${billingMonthLabel})`}</span>
                      <Badge className={cn(
                        "text-xs px-2.5 py-0.5 rounded-lg border",
                        room360Modal.invoiceStatus === 'paid'
                          ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                          : "bg-rose-500/10 text-rose-600 border-rose-500/20"
                      )}>
                        {room360Modal.invoiceStatus === 'paid'
                          ? (language === 'kh' ? '✓ បានបង់រួច' : '✓ Paid')
                          : (language === 'kh' ? '⚠️ មិនទាន់បង់' : 'Unpaid')}
                      </Badge>
                    </div>

                    <div className="flex justify-between text-muted-foreground">
                      <span>{language === 'kh' ? 'ថ្លៃបន្ទប់' : 'Room Rent'}:</span>
                      <span className="font-mono">${room360Modal.priceUsd.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>{language === 'kh' ? 'ថ្លៃភ្លើង' : 'Electricity'} ({(room360Modal.electricUsed ?? 0)} kWh):</span>
                      <span className="font-mono">{((room360Modal.electricUsed ?? 0) * electricRateKhr).toLocaleString()} ៛</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>{language === 'kh' ? 'ថ្លៃទឹក' : 'Water'} ({(room360Modal.waterUsed ?? 0)} m³):</span>
                      <span className="font-mono">{((room360Modal.waterUsed ?? 0) * waterRateKhr).toLocaleString()} ៛</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>{language === 'kh' ? 'សេវាសំរាម' : 'Garbage'}:</span>
                      <span className="font-mono">{garbageFeeKhr.toLocaleString()} ៛</span>
                    </div>

                    <div className="pt-2 border-t border-border/40 flex items-center justify-between font-bold text-sm">
                      <span className="text-foreground">{language === 'kh' ? 'សរុបត្រូវបង់' : 'Total Due'}:</span>
                      <div className="text-right">
                        <span className="text-primary font-mono">${room360Modal.invoiceTotalUsd?.toFixed(2)}</span>
                        <div className="text-xs font-mono text-muted-foreground font-normal">
                          ≈ {room360Modal.invoiceTotalKhr?.toLocaleString()} ៛
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 1-Click Operations */}
                  <div className="grid grid-cols-3 gap-2">
                    <Button
                      onClick={() => handleTogglePaid(room360Modal)}
                      className={cn(
                        "rounded-xl h-9 text-xs font-semibold cursor-pointer",
                        room360Modal.invoiceStatus === 'paid'
                          ? "bg-muted text-muted-foreground hover:bg-muted/80"
                          : "bg-emerald-600 hover:bg-emerald-700 text-white"
                      )}
                    >
                      <CheckCircle2 className="size-3.5 mr-1" />
                      {room360Modal.invoiceStatus === 'paid' ? (language === 'kh' ? 'កែជាមិនទាន់បង់' : 'Mark Unpaid') : (language === 'kh' ? 'កត់ត្រាបង់' : 'Record Pay')}
                    </Button>

                    <Button
                      variant="outline"
                      onClick={() => {
                        const r = room360Modal;
                        setRoom360Modal(null);
                        setInvoiceModalRoom(r);
                      }}
                      className="rounded-xl h-9 text-xs font-semibold border-border gap-1 cursor-pointer"
                    >
                      <QrCode className="size-3.5 text-primary" />
                      {language === 'kh' ? 'ABA KHQR' : 'ABA KHQR'}
                    </Button>

                    <a
                      href={getTelegramReminderUrl(room360Modal)}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full"
                    >
                      <Button
                        variant="outline"
                        className="w-full rounded-xl h-9 text-xs font-semibold border-sky-500/30 text-sky-600 hover:bg-sky-50 gap-1 cursor-pointer"
                      >
                        <Send className="size-3.5" />
                        Telegram
                      </Button>
                    </a>
                  </div>

                  <Button
                    variant="outline"
                    onClick={() => setDoorQrModalRoom(room360Modal)}
                    className="w-full rounded-xl h-9 text-xs font-semibold border-border hover:bg-muted text-foreground gap-1.5 cursor-pointer mt-2"
                  >
                    <QrCode className="size-3.5 text-primary" />
                    <span>{language === 'kh' ? 'បោះពុម្ពស្លាក QR Code បិទមុខបន្ទប់ (Door QR Card)' : 'Print Room Door QR Card'}</span>
                  </Button>
                </div>
              )}

              {/* TAB 4: History & Timeline */}
              {room360Tab === 'history' && (
                <div className="space-y-3 text-xs animate-in fade-in duration-200">
                  {historyLoading && invoiceHistory.length === 0 ? (
                    <div className="flex items-center gap-2 justify-center py-8 text-muted-foreground">
                      <Loader2 className="size-4 animate-spin" />
                      <span>{language === 'kh' ? 'កំពុងទាញយកវិក្កយបត្រ...' : 'Loading invoices...'}</span>
                    </div>
                  ) : invoiceHistory.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground border border-dashed border-border rounded-xl">
                      {language === 'kh' ? 'មិនមានវិក្កយបត្រសម្រាប់បន្ទប់នេះទេ' : 'No invoices for this room yet'}
                    </div>
                  ) : (
                    <div className="divide-y divide-border/60 border border-border/80 rounded-xl overflow-hidden bg-card">
                      {invoiceHistory.map((inv) => {
                        const paid = inv.effective_status === 'paid';
                        const overdue = inv.effective_status === 'overdue';
                        return (
                          <div key={inv.id} className="p-3 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                              <div className={`size-7 rounded-lg flex items-center justify-center font-bold text-xs ${paid ? 'bg-emerald-500/10 text-emerald-600' : overdue ? 'bg-rose-500/10 text-rose-600' : 'bg-primary/10 text-primary'}`}>
                                {String(inv.month_year).slice(5, 7)}
                              </div>
                              <div>
                                <div className="font-semibold text-foreground">
                                  {(language === 'kh' ? 'វិក្កយបត្រខែ ' : 'Invoice ') + String(inv.month_year).split('-').reverse().join('/')}
                                </div>
                                <div className="text-xs text-muted-foreground font-mono">{inv.invoice_number}</div>
                              </div>
                            </div>
                            <div className="text-right font-mono">
                              <div className="font-bold text-foreground">${Number(inv.total_usd ?? 0).toFixed(2)}</div>
                              <Badge
                                variant="outline"
                                className={cn(
                                  'text-micro',
                                  paid
                                    ? 'text-emerald-600 border-emerald-500/20 bg-emerald-500/5'
                                    : overdue
                                    ? 'text-rose-600 border-rose-500/20 bg-rose-500/5'
                                    : 'text-amber-600 border-amber-500/20 bg-amber-500/5'
                                )}
                              >
                                {paid ? `PAID (${inv.payment_method || 'Cash'})` : overdue ? 'OVERDUE' : 'PENDING'}
                              </Badge>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Bottom Quick Bar for Tenant Portal & Door QR */}
              <div className="pt-3 border-t border-border/60 flex items-center justify-between text-xs">
                <Link
                  href={portalLinks[room360Modal.id] || `#`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 text-primary hover:underline font-semibold"
                >
                  <ExternalLink className="size-3.5" />
                  <span>{language === 'kh' ? `បើកមើលផតថលអ្នកជួលបន្ទប់ ${room360Modal.roomNumber}` : `Open Tenant Portal (Room ${room360Modal.roomNumber})`}</span>
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDoorQrModalRoom(room360Modal)}
                  className="h-9 rounded-lg text-xs font-semibold border-border hover:bg-muted gap-1.5 cursor-pointer"
                >
                  <Printer className="size-3.5 text-primary" />
                  <span>{language === 'kh' ? 'ស្លាក QR មុខបន្ទប់' : 'Door QR Card'}</span>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL 1: Realistic Cambodian Room Invoice & ABA KHQR */}
      <Dialog open={!!invoiceModalRoom} onOpenChange={() => setInvoiceModalRoom(null)}>
        <DialogContent className="max-w-md p-5 rounded-2xl bg-card border border-border shadow-xl">
          {invoiceModalRoom && (
            <div className="space-y-5">
              <DialogHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex size-9 rounded-xl bg-primary/10 text-primary font-bold items-center justify-center text-sm">
                      {invoiceModalRoom.roomNumber}
                    </span>
                    <div>
                      <DialogTitle className="text-base font-bold">
                        {language === 'kh' ? `វិក្កយបត្របន្ទប់ ${invoiceModalRoom.roomNumber}` : `Invoice for Room ${invoiceModalRoom.roomNumber}`}
                      </DialogTitle>
                      <DialogDescription className="text-xs text-muted-foreground">
                        {invoiceModalRoom.invoiceNumber} · {billingMonthLabel}
                      </DialogDescription>
                    </div>
                  </div>

                  <Badge className={cn(
                    "text-xs px-2.5 py-0.5 rounded-lg border",
                    invoiceModalRoom.invoiceStatus === 'paid'
                      ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                      : "bg-rose-500/10 text-rose-600 border-rose-500/20"
                  )}>
                    {invoiceModalRoom.invoiceStatus === 'paid' ? '✓ បានបង់រួច' : '⚠️ មិនទាន់បង់'}
                  </Badge>
                </div>
              </DialogHeader>

              {/* Bill Details */}
              <div className="p-4 rounded-2xl bg-muted/30 border border-border/40 space-y-2.5 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-border/40 font-semibold text-foreground">
                  <span>{language === 'kh' ? 'អ្នកជួល' : 'Tenant'}</span>
                  <span>{formatLocalizedName(invoiceModalRoom.tenantName, language === 'kh')} ({invoiceModalRoom.tenantPhone})</span>
                </div>

                <div className="flex items-center justify-between text-muted-foreground">
                  <span>{language === 'kh' ? 'ថ្លៃបន្ទប់' : 'Room Rent'}</span>
                  <span className="font-mono font-medium text-foreground">${invoiceModalRoom.priceUsd.toFixed(2)}</span>
                </div>

                <div className="flex items-center justify-between text-muted-foreground">
                  <span>{language === 'kh' ? 'ថ្លៃភ្លើង' : 'Electricity'}: {(invoiceModalRoom.electricUsed ?? 0)} kWh × {electricRateKhr.toLocaleString()} ៛</span>
                  <span className="font-mono font-medium text-foreground">{((invoiceModalRoom.electricUsed ?? 0) * electricRateKhr).toLocaleString()} ៛</span>
                </div>

                <div className="flex items-center justify-between text-muted-foreground">
                  <span>{language === 'kh' ? 'ថ្លៃទឹក' : 'Water'}: {(invoiceModalRoom.waterUsed ?? 0)} m³ × {waterRateKhr.toLocaleString()} ៛</span>
                  <span className="font-mono font-medium text-foreground">{((invoiceModalRoom.waterUsed ?? 0) * waterRateKhr).toLocaleString()} ៛</span>
                </div>

                <div className="flex items-center justify-between text-muted-foreground">
                  <span>{language === 'kh' ? 'សេវាសំរាម' : 'Garbage Fee'}</span>
                  <span className="font-mono font-medium text-foreground">{garbageFeeKhr.toLocaleString()} ៛</span>
                </div>

                <div className="pt-2 border-t border-border/40 flex items-center justify-between font-bold text-sm text-foreground">
                  <span>{language === 'kh' ? 'សរុបត្រូវបង់' : 'Total Due'}</span>
                  <div className="text-right">
                    <span className="text-primary font-mono">${invoiceModalRoom.invoiceTotalUsd?.toFixed(2)}</span>
                    <div className="text-xs font-mono font-normal text-muted-foreground">
                      ≈ {invoiceModalRoom.invoiceTotalKhr?.toLocaleString()} ៛
                    </div>
                  </div>
                </div>
              </div>

              {/* ABA KHQR Code Preview */}
              <div className="p-4 rounded-2xl border border-rose-500/20 bg-rose-500/5 text-center space-y-2">
                <div className="text-xs font-bold text-rose-600 flex items-center justify-center gap-1.5">
                  <QrCode className="size-4" /> ABA KHQR Payment
                </div>
                <div className="flex justify-center py-1">
                  <div className="size-36 bg-white p-2 rounded-xl shadow-xs border border-border/80 flex items-center justify-center">
                    {abaAccountNumber ? (
                      // eslint-disable-next-line @next/next/no-img-element -- QR codes must be pixel-exact; the image optimizer can resize them out of scannability.
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=https://checkout.payway.com.kh/khqr?acc=${encodeURIComponent(abaAccountNumber.replace(/\s/g, ''))}&amt=${invoiceModalRoom.invoiceTotalUsd}&cur=USD`}
                        alt="ABA KHQR"
                        className="size-32 object-contain"
                      />
                    ) : (
                      <span className="text-xs text-muted-foreground text-center px-2">
                        {language === 'kh' ? 'សូមកំណត់គណនី ABA ក្នុងការកំណត់' : 'Add your ABA account in Settings'}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-xs text-muted-foreground">
                  {abaAccountNumber ? `${abaAccountName || 'ABA'} · ${abaAccountNumber} (ABA Bank)` : '—'}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-1">
                <Button
                  onClick={() => handleTogglePaid(invoiceModalRoom)}
                  className={cn(
                    "flex-1 h-10 rounded-xl font-semibold text-xs cursor-pointer shadow-xs",
                    invoiceModalRoom.invoiceStatus === 'paid'
                      ? "bg-muted text-muted-foreground hover:bg-muted/80"
                      : "bg-emerald-600 hover:bg-emerald-700 text-white"
                  )}
                >
                  <CheckCircle2 className="size-4 mr-1.5" />
                  {invoiceModalRoom.invoiceStatus === 'paid'
                    ? (language === 'kh' ? 'កែថា "មិនទាន់បង់"' : 'Mark as Unpaid')
                    : (language === 'kh' ? '💵 កត់ត្រាថា "បានបង់រួច"' : 'Mark as Paid')}
                </Button>

                <Button
                  variant="outline"
                  onClick={() => handleCopyInvoice(invoiceModalRoom)}
                  className="h-10 px-3 rounded-xl border-border/80 text-xs gap-1.5 cursor-pointer"
                >
                  {copiedInvoice ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
                  {copiedInvoice ? 'បានចម្លង' : 'ចម្លង'}
                </Button>

                <a
                  href={`https://t.me/share/url?text=${encodeURIComponent(`វិក្កយបត្របន្ទប់ ${invoiceModalRoom.roomNumber} - សរុប $${invoiceModalRoom.invoiceTotalUsd?.toFixed(2)}`)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button
                    variant="outline"
                    className="h-10 px-3 rounded-xl border-border/80 text-xs text-sky-600 hover:bg-sky-50 gap-1.5 cursor-pointer"
                  >
                    <Share2 className="size-4" /> Telegram
                  </Button>
                </a>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL 2: Check-in Tenant for Vacant Room */}
      <Dialog open={!!checkInModalRoom} onOpenChange={() => setCheckInModalRoom(null)}>
        <DialogContent className="max-w-md p-5 rounded-2xl bg-card border border-border shadow-xl">
          {checkInModalRoom && (
            <form onSubmit={handleCheckinTenant} className="space-y-4">
              <DialogHeader>
                <DialogTitle className="text-base font-bold flex items-center gap-2">
                  <UserPlus className="size-4 text-primary" />
                  {language === 'kh' ? `ចុះឈ្មោះអ្នកជួលចូលបន្ទប់ ${checkInModalRoom.roomNumber}` : `Check-in Tenant for Room ${checkInModalRoom.roomNumber}`}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  {getFloorLabel(checkInModalRoom.floor)} · ថ្លៃជួល: ${checkInModalRoom.priceUsd.toFixed(2)}/ខែ
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <label className="font-medium text-foreground">{language === 'kh' ? 'ឈ្មោះអ្នកជួល *' : 'Tenant Name *'}</label>
                  <Input
                    required
                    placeholder={language === 'kh' ? 'ឧ. សុក ចាន់' : 'e.g. Sok Chan'}
                    value={checkinName}
                    onChange={e => setCheckinName(e.target.value)}
                    className="h-9 text-xs rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="font-medium text-foreground">{language === 'kh' ? 'លេខទូរស័ព្ទ *' : 'Phone Number *'}</label>
                    <Input
                      required
                      placeholder="012 345 678"
                      value={checkinPhone}
                      onChange={e => setCheckinPhone(e.target.value)}
                      className="h-9 text-xs rounded-xl"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-foreground">{language === 'kh' ? 'គណនីតេឡេក្រាម' : 'Telegram'}</label>
                    <Input
                      placeholder="@username"
                      value={checkinTelegram}
                      onChange={e => setCheckinTelegram(e.target.value)}
                      className="h-9 text-xs rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="font-medium text-foreground">{language === 'kh' ? 'ប្រាក់កក់ ($ USD) *' : 'Deposit ($ USD) *'}</label>
                    <Input
                      required
                      type="number"
                      step="0.5"
                      value={checkinDeposit}
                      onChange={e => setCheckinDeposit(e.target.value)}
                      className="h-9 text-xs rounded-xl font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-foreground">{language === 'kh' ? 'ថ្ងៃចូលនៅ *' : 'Move-in Date *'}</label>
                    <Input
                      required
                      type="date"
                      value={checkinDate}
                      onChange={e => setCheckinDate(e.target.value)}
                      className="h-9 text-xs rounded-xl"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCheckInModalRoom(null)}
                  className="flex-1 h-10 rounded-xl text-xs cursor-pointer"
                >
                  {t.cancel}
                </Button>
                <Button
                  type="submit"
                  disabled={formSubmitting}
                  className="flex-1 h-10 rounded-xl bg-primary text-primary-foreground font-semibold text-xs cursor-pointer shadow-xs"
                >
                  {formSubmitting ? t.saving : (language === 'kh' ? 'បញ្ជាក់ការចូលនៅ' : 'Confirm Check-in')}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL 3: Add / Edit Room */}
      <Dialog open={isAddRoomOpen} onOpenChange={setIsAddRoomOpen}>
        <DialogContent className="max-w-md p-5 rounded-2xl bg-card border border-border shadow-xl">
          <form onSubmit={handleSaveRoom} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Building2 className="size-4 text-primary" />
                {editRoomModal
                  ? (language === 'kh' ? `កែប្រែបន្ទប់ ${editRoomModal.roomNumber}` : `Edit Room ${editRoomModal.roomNumber}`)
                  : (language === 'kh' ? 'បន្ថែមបន្ទប់ជួលថ្មី' : 'Add New Rental Room')}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {language === 'kh' ? 'កំណត់លេខបន្ទប់ ជាន់ ប្រភេទបន្ទប់ និងតម្លៃជួលប្រចាំខែ' : 'Configure room number, floor, room type, and monthly rent'}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-medium text-foreground">{t.rooms_col_number} *</label>
                  <Input
                    required
                    placeholder="106, 202"
                    value={formRoomNumber}
                    onChange={e => setFormRoomNumber(e.target.value)}
                    className="h-9 text-xs rounded-xl"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-foreground">{t.rooms_col_floor} *</label>
                  <select
                    value={formFloor}
                    onChange={e => setFormFloor(e.target.value)}
                    className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                  >
                    <option value="1">{language === 'kh' ? 'ជាន់ផ្ទាល់ដី (E0)' : 'Ground Floor (E0)'}</option>
                    <option value="2">{language === 'kh' ? 'ជាន់ទី ១ (E1)' : '1st Floor (E1)'}</option>
                    <option value="3">{language === 'kh' ? 'ជាន់ទី ២ (E2)' : '2nd Floor (E2)'}</option>
                    <option value="4">{language === 'kh' ? 'ជាន់ទី ៣ (E3)' : '3rd Floor (E3)'}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-medium text-foreground">{t.rooms_col_type} *</label>
                  <select
                    value={formRoomType}
                    onChange={e => setFormRoomType(e.target.value)}
                    className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                  >
                    <option value="Fan">{t.rooms_type_fan}</option>
                    <option value="Air-Con">{t.rooms_type_ac}</option>
                    <option value="Mezzanine">{t.rooms_type_mezzanine}</option>
                    <option value="Studio">{t.rooms_type_studio}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-foreground">{t.rooms_col_rent} ($/mo) *</label>
                  <Input
                    required
                    type="number"
                    step="0.5"
                    placeholder="65"
                    value={formPriceUsd}
                    onChange={e => setFormPriceUsd(e.target.value)}
                    className="h-9 text-xs rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-medium text-foreground">{t.rooms_col_status}</label>
                <select
                  value={formStatus}
                  onChange={e => setFormStatus(e.target.value as 'occupied' | 'vacant')}
                  className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                >
                  <option value="vacant">{t.rooms_filter_vacant}</option>
                  <option value="occupied">{t.rooms_filter_occupied}</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddRoomOpen(false)}
                className="flex-1 h-10 rounded-xl text-xs cursor-pointer"
              >
                បោះបង់
              </Button>
              <Button
                type="submit"
                disabled={formSubmitting}
                className="flex-1 h-10 rounded-xl bg-primary text-primary-foreground font-semibold text-xs cursor-pointer shadow-xs"
              >
                {formSubmitting ? 'កំពុងរក្សាទុក...' : 'រក្សាទុក'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 4: Quick Meter Reading Entry for a Single Room */}
      <Dialog open={!!quickMeterRoom} onOpenChange={() => setQuickMeterRoom(null)}>
        <DialogContent className="max-w-md p-5 rounded-2xl bg-card border border-border shadow-xl">
          {quickMeterRoom && (() => {
            const eOld = Math.max(0, (quickMeterRoom.electricCurrent || 0) - (quickMeterRoom.electricUsed || 0));
            const eNew = parseFloat(quickElectricNew) || eOld;
            const eDiff = Math.max(0, eNew - eOld);
            const eCostKhr = eDiff * electricRateKhr;

            const wOld = Math.max(0, (quickMeterRoom.waterCurrent || 0) - (quickMeterRoom.waterUsed || 0));
            const wNew = parseFloat(quickWaterNew) || wOld;
            const wDiff = Math.max(0, wNew - wOld);
            const wCostKhr = wDiff * waterRateKhr;

            const totalKhr = eCostKhr + wCostKhr;
            const totalUsd = (totalKhr / exchangeRate).toFixed(2);

            return (
              <form onSubmit={handleSaveQuickMeter} className="space-y-4">
                <DialogHeader>
                  <div className="flex items-center gap-2">
                    <span className="flex size-9 rounded-xl bg-amber-500/10 text-amber-600 font-bold items-center justify-center text-sm">
                      <Zap className="size-5" />
                    </span>
                    <div>
                      <DialogTitle className="text-base font-bold">
                        {language === 'kh' ? `កត់កុងទ័រ បន្ទប់ ${quickMeterRoom.roomNumber}` : `Record Meters - Room ${quickMeterRoom.roomNumber}`}
                      </DialogTitle>
                      <DialogDescription className="text-xs text-muted-foreground">
                        {formatLocalizedName(quickMeterRoom.tenantName, language === 'kh')} · {language === 'kh' ? `ខែ ${billingMonthLabel}` : `Month ${billingMonthLabel}`}
                      </DialogDescription>
                    </div>
                  </div>
                </DialogHeader>

                <div className="space-y-3.5 text-xs">
                  {/* Electricity EDC Block */}
                  <div className="p-3.5 rounded-2xl border border-amber-500/20 bg-amber-500/5 space-y-2">
                    <div className="flex items-center justify-between font-semibold text-foreground">
                      <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                        <Zap className="size-3.5" />
                        {language === 'kh' ? 'កុងទ័រភ្លើង EDC (kWh)' : 'Electricity EDC (kWh)'}
                      </span>
                      <span className="text-xs font-mono text-muted-foreground">{electricRateKhr.toLocaleString()} ៛ / kWh</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-xs text-muted-foreground">{language === 'kh' ? 'លេខចាស់' : 'Previous'}</label>
                        <div className="h-9 px-3 rounded-xl border border-border/60 bg-muted/30 font-mono text-xs flex items-center text-muted-foreground">
                          {eOld} kWh
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-medium text-foreground">{language === 'kh' ? 'លេខថ្មី *' : 'Current Reading *'}</label>
                        <Input
                          required
                          type="number"
                          step="1"
                          placeholder={String(quickMeterRoom.electricCurrent || eOld)}
                          value={quickElectricNew}
                          onChange={e => setQuickElectricNew(e.target.value)}
                          className="h-9 rounded-xl font-mono text-xs bg-background"
                          autoFocus
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1 text-amber-800 dark:text-amber-300 font-medium">
                      <span>{language === 'kh' ? 'ប្រើប្រាស់' : 'Usage'}: +{eDiff} kWh</span>
                      <span>{eCostKhr.toLocaleString()} ៛ (≈ ${(eCostKhr / exchangeRate).toFixed(2)})</span>
                    </div>
                  </div>

                  {/* Water PPWSA Block */}
                  <div className="p-3.5 rounded-2xl border border-sky-500/20 bg-sky-500/5 space-y-2">
                    <div className="flex items-center justify-between font-semibold text-foreground">
                      <span className="flex items-center gap-1.5 text-sky-700 dark:text-sky-400">
                        <Droplets className="size-3.5" />
                        {language === 'kh' ? 'កុងទ័រទឹក PPWSA (m³)' : 'Water PPWSA (m³)'}
                      </span>
                      <span className="text-xs font-mono text-muted-foreground">{waterRateKhr.toLocaleString()} ៛ / m³</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-xs text-muted-foreground">{language === 'kh' ? 'លេខចាស់' : 'Previous'}</label>
                        <div className="h-9 px-3 rounded-xl border border-border/60 bg-muted/30 font-mono text-xs flex items-center text-muted-foreground">
                          {wOld} m³
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-medium text-foreground">{language === 'kh' ? 'លេខថ្មី *' : 'Current Reading *'}</label>
                        <Input
                          required
                          type="number"
                          step="1"
                          placeholder={String(quickMeterRoom.waterCurrent || wOld)}
                          value={quickWaterNew}
                          onChange={e => setQuickWaterNew(e.target.value)}
                          className="h-9 rounded-xl font-mono text-xs bg-background"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1 text-sky-800 dark:text-sky-300 font-medium">
                      <span>{language === 'kh' ? 'ប្រើប្រាស់' : 'Usage'}: +{wDiff} m³</span>
                      <span>{wCostKhr.toLocaleString()} ៛ (≈ ${(wCostKhr / exchangeRate).toFixed(2)})</span>
                    </div>
                  </div>

                  {/* Summary Bar */}
                  <div className="p-3 rounded-xl bg-muted/40 border border-border/60 flex items-center justify-between text-xs font-semibold">
                    <span>{language === 'kh' ? 'សរុបថ្លៃភ្លើង-ទឹកថ្មី' : 'Total Utility Cost'}</span>
                    <span className="font-mono text-primary">
                      {totalKhr.toLocaleString()} ៛ (${totalUsd})
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setQuickMeterRoom(null)}
                    className="flex-1 h-10 rounded-xl text-xs cursor-pointer"
                  >
                    {language === 'kh' ? 'បោះបង់' : 'Cancel'}
                  </Button>
                  <Button
                    type="submit"
                    disabled={quickMeterSubmitting}
                    className="flex-1 h-10 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs cursor-pointer shadow-xs gap-1.5"
                  >
                    <Check className="size-4" />
                    {quickMeterSubmitting ? (language === 'kh' ? 'កំពុងរក្សាទុក...' : 'Saving...') : (language === 'kh' ? 'រក្សាទុកកុងទ័រ' : 'Save Readings')}
                  </Button>
                </div>
              </form>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* MODAL 5: Move-out & Security Deposit Settlement Calculator */}
      <Dialog open={!!moveOutModalRoom} onOpenChange={(open) => { if (!open) { setMoveOutModalRoom(null); setMoveOutStatement(null); } }}>
        <DialogContent className="max-w-md p-5 rounded-2xl bg-card border border-border shadow-xl">
          {moveOutModalRoom && moveOutStatement && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle className="text-base font-bold flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-600" />
                  {language === 'kh' ? 'បញ្ចប់ការរើចេញរួចរាល់' : 'Checkout complete'}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  {language === 'kh' ? `បន្ទប់ ${moveOutModalRoom.roomNumber}` : `Room ${moveOutModalRoom.roomNumber}`} · {formatLocalizedName(moveOutModalRoom.tenantName, language === 'kh')}
                </DialogDescription>
              </DialogHeader>
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between"><span className="text-muted-foreground">{language === 'kh' ? 'ប្រាក់កក់' : 'Deposit held'}</span><span className="font-mono">${Number(moveOutStatement.depositHeldUsd).toFixed(2)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">{language === 'kh' ? 'កាត់សងប្រាក់ជំពាក់/វិក្កយបត្រចុងក្រោយ' : 'Applied to arrears / final invoice'}</span><span className="font-mono">-${Number(moveOutStatement.appliedToArrearsUsd).toFixed(2)}</span></div>
                {moveOutStatement.deductions.map((d, i) => (
                  <div key={i} className="flex justify-between"><span className="text-muted-foreground">{d.label || (language === 'kh' ? 'ការកាត់ប្រាក់' : 'Deduction')}</span><span className="font-mono">-${Number(d.amountUsd).toFixed(2)}</span></div>
                ))}
                {moveOutStatement.rentCredit?.applies && Number(moveOutStatement.rentCredit.creditUsd) > 0 && (
                  <div className="flex justify-between text-emerald-600"><span>{language === 'kh' ? 'ឥណទានថ្លៃជួលមិនទាន់ប្រើ' : 'Unused-rent credit'}</span><span className="font-mono">+${Number(moveOutStatement.rentCredit.creditUsd).toFixed(2)}</span></div>
                )}
                <div className="border-t border-emerald-500/20 pt-1.5 flex justify-between font-bold text-sm">
                  <span>{language === 'kh' ? 'ប្រាក់សងវិញ' : 'Refunded to tenant'}</span>
                  <span className="font-mono text-emerald-600">${Number(moveOutStatement.refundUsd).toFixed(2)}</span>
                </div>
                {Number(moveOutStatement.remainingArrearsUsd) > 0 && (
                  <p className="text-rose-500">{language === 'kh' ? 'នៅជំពាក់បន្ថែម' : 'Still owed after deposit'}: ${Number(moveOutStatement.remainingArrearsUsd).toFixed(2)}</p>
                )}
              </div>
              <Button className="w-full h-10 rounded-xl text-xs font-semibold" onClick={() => { setMoveOutModalRoom(null); setMoveOutStatement(null); }}>
                {language === 'kh' ? 'រួចរាល់' : 'Done'}
              </Button>
            </div>
          )}
          {moveOutModalRoom && !moveOutStatement && (() => {
            const depositUsd = Number(moveOutModalRoom.tenantDepositUsd || 0);
            const depositKhr = Math.round(depositUsd * exchangeRate);

            // Final readings are dial numbers; previous dial = current - used.
            const eOld = Math.max(0, (moveOutModalRoom.electricCurrent || 0) - (moveOutModalRoom.electricUsed || 0));
            const wOld = Math.max(0, (moveOutModalRoom.waterCurrent || 0) - (moveOutModalRoom.waterUsed || 0));
            const elUse = Math.max(0, (parseFloat(moveOutElectricFinal) || eOld) - eOld);
            const wtUse = Math.max(0, (parseFloat(moveOutWaterFinal) || wOld) - wOld);

            const damagesUsd = parseFloat(moveOutDamagesUsd) || 0;
            const damagesKhr = Math.round(damagesUsd * exchangeRate);

            // Utilities are NOT deductions here: they land on the final
            // invoice, and the settlement applies the deposit to it as arrears.
            const refundUsd = depositUsd - damagesUsd;
            const refundKhr = Math.round(refundUsd * exchangeRate);

            return (
              <div className="space-y-4">
                <DialogHeader>
                  <div className="flex items-center gap-2">
                    <span className="flex size-9 rounded-xl bg-blue-500/10 text-blue-600 font-bold items-center justify-center text-sm">
                      <LogOut className="size-5" />
                    </span>
                    <div>
                      <DialogTitle className="text-base font-bold">
                        {language === 'kh' ? `ទូទាត់ប្រាក់កក់ពេលរើចេញ` : `Move-out Deposit Settlement`}
                      </DialogTitle>
                      <DialogDescription className="text-xs text-muted-foreground">
                        {language === 'kh' ? `បន្ទប់ ${moveOutModalRoom.roomNumber}` : `Room ${moveOutModalRoom.roomNumber}`} · {formatLocalizedName(moveOutModalRoom.tenantName, language === 'kh')}
                      </DialogDescription>
                    </div>
                  </div>
                </DialogHeader>

                {/* Tenant & Deposit Baseline */}
                <div className="p-3.5 rounded-2xl bg-muted/40 border border-border/60 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-foreground">
                      {formatLocalizedName(moveOutModalRoom.tenantName, language === 'kh')}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {language === 'kh' ? 'ចូលស្នាក់នៅ' : 'Check-in'}: {moveOutModalRoom.tenantStartDate || '—'}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-micro text-muted-foreground uppercase font-medium">
                      {language === 'kh' ? 'ប្រាក់កក់ដើម' : 'Deposit Held'}
                    </div>
                    <div className="font-bold text-sm font-mono text-foreground">
                      ${depositUsd.toFixed(2)}
                    </div>
                    <div className="text-xs font-mono text-muted-foreground">
                      {depositKhr.toLocaleString()} ៛
                    </div>
                  </div>
                </div>

                {/* Deductions Inputs */}
                <div className="space-y-3 text-xs">
                  <div className="space-y-1">
                    <label className="font-medium text-foreground">{language === 'kh' ? 'កាលបរិច្ឆេទរើចេញ' : 'Move-out date'}</label>
                    <Input
                      type="date"
                      value={moveOutDate}
                      onChange={e => setMoveOutDate(e.target.value)}
                      className="h-9 rounded-xl font-mono text-xs bg-background"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="font-medium text-foreground flex items-center justify-between">
                        <span>{language === 'kh' ? 'លេខកុងទ័រភ្លើងចុងក្រោយ (kWh)' : 'Final electric reading (kWh)'}</span>
                        <span className="text-xs font-mono text-muted-foreground">{electricRateKhr.toLocaleString()}៛</span>
                      </label>
                      <Input
                        type="number"
                        step="1"
                        value={moveOutElectricFinal}
                        onChange={e => setMoveOutElectricFinal(e.target.value)}
                        className="h-9 rounded-xl font-mono text-xs bg-background"
                      />
                      <div className="text-xs text-muted-foreground font-mono text-right">
                        {language === 'kh' ? 'លេខចាស់' : 'Previous'} {eOld} · +{elUse} kWh
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="font-medium text-foreground flex items-center justify-between">
                        <span>{language === 'kh' ? 'លេខកុងទ័រទឹកចុងក្រោយ (m³)' : 'Final water reading (m³)'}</span>
                        <span className="text-xs font-mono text-muted-foreground">{waterRateKhr.toLocaleString()}៛</span>
                      </label>
                      <Input
                        type="number"
                        step="1"
                        value={moveOutWaterFinal}
                        onChange={e => setMoveOutWaterFinal(e.target.value)}
                        className="h-9 rounded-xl font-mono text-xs bg-background"
                      />
                      <div className="text-xs text-muted-foreground font-mono text-right">
                        {language === 'kh' ? 'លេខចាស់' : 'Previous'} {wOld} · +{wtUse} m³
                      </div>
                    </div>
                  </div>
                  <p className="text-muted-foreground">
                    {language === 'kh'
                      ? 'ទឹកប្រាក់ភ្លើង-ទឹកចុងក្រោយនឹងដាក់ក្នុងវិក្កយបត្រខែរើចេញ រួចប្រាក់កក់កាត់សងជំពាក់មុនគេ។'
                      : 'Final electric/water charges go onto the move-out month invoice; the deposit then settles arrears first.'}
                  </p>

                  {/* Damages / Cleaning Deduction */}
                  <div className="space-y-1">
                    <label className="font-medium text-foreground flex items-center justify-between">
                      <span>{language === 'kh' ? 'កាត់ថ្លៃខូចខាត / សម្អាត ($ USD)' : 'Damages / Cleaning Fee ($ USD)'}</span>
                      <span className="text-xs font-mono text-muted-foreground font-normal">{damagesKhr.toLocaleString()} ៛</span>
                    </label>
                    <Input
                      type="number"
                      step="0.5"
                      placeholder="0.00"
                      value={moveOutDamagesUsd}
                      onChange={e => setMoveOutDamagesUsd(e.target.value)}
                      className="h-9 rounded-xl font-mono text-xs bg-background"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">{language === 'kh' ? 'សម្គាល់មូលហេតុ (Note)' : 'Deduction Reason'}</label>
                    <Input
                      placeholder={language === 'kh' ? 'ឧ. កាត់ថ្លៃលាបថ្នាំជញ្ជាំងឡើងវិញ ឬបាត់កូនសោរ' : 'e.g. Lost key or wall paint repair'}
                      value={moveOutReason}
                      onChange={e => setMoveOutReason(e.target.value)}
                      className="h-9 rounded-xl text-xs bg-background"
                    />
                  </div>
                </div>

                {/* Final Settlement Result Box */}
                <div className={cn(
                  "p-4 rounded-2xl border text-xs space-y-2",
                  refundUsd >= 0
                    ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-950 dark:text-emerald-100"
                    : "border-rose-500/30 bg-rose-500/5 text-rose-950 dark:text-rose-100"
                )}>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>{language === 'kh' ? 'ប្រាក់កក់ដើម' : 'Deposit Held'}</span>
                    <span className="font-mono">${depositUsd.toFixed(2)}</span>
                  </div>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>{language === 'kh' ? 'ការកាត់ខូចខាត/សម្អាត' : 'Damages / cleaning deduction'}</span>
                    <span className="font-mono text-rose-600 dark:text-rose-400">-${damagesUsd.toFixed(2)}</span>
                  </div>
                  <p className="text-muted-foreground">
                    {language === 'kh'
                      ? 'មុនកាត់ជំពាក់ និងវិក្កយបត្រចុងក្រោយ។ ចំនួនចុងក្រោយបង្ហាញក្នុងលទ្ធផលទូទាត់។'
                      : 'Before arrears and the final invoice. The exact refund is shown in the settlement result.'}
                  </p>

                  <div className="pt-2 border-t border-border/40 flex items-center justify-between font-bold text-sm">
                    <span>
                      {refundUsd >= 0
                        ? (language === 'kh' ? '👉 ទឹកប្រាក់សល់ប្រគល់ជូនអ្នកជួលវិញ' : '👉 Net Refund to Tenant')
                        : (language === 'kh' ? '⚠️ អ្នកជួលត្រូវបង់បង្គ្រប់បន្ថែម' : '⚠️ Additional Due from Tenant')}
                    </span>
                    <div className="text-right">
                      <span className={cn("font-mono font-bold text-base", refundUsd >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
                        ${Math.abs(refundUsd).toFixed(2)}
                      </span>
                      <div className="text-xs font-mono font-normal opacity-80">
                        ≈ {Math.abs(refundKhr).toLocaleString()} ៛
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setMoveOutModalRoom(null)}
                    className="flex-1 h-10 rounded-xl text-xs cursor-pointer"
                  >
                    {language === 'kh' ? 'បោះបង់' : 'Cancel'}
                  </Button>
                  <Button
                    type="button"
                    disabled={moveOutSubmitting}
                    onClick={handleConfirmMoveOut}
                    className="flex-1 h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs cursor-pointer shadow-xs gap-1.5"
                  >
                    <CheckCircle2 className="size-4" />
                    {moveOutSubmitting
                      ? (language === 'kh' ? 'កំពុងដំណើរការ...' : 'Processing...')
                      : (language === 'kh' ? 'បញ្ចប់កិច្ចសន្យា & ដាក់បន្ទប់ទំនេរ' : 'Vacate & Finalize')}
                  </Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* =========================================================================
          MODAL 6: PRINTABLE ROOM DOOR QR CODE CARD (ស្លាក QR Code បិទមុខបន្ទប់)
         ========================================================================= */}
      <Dialog open={!!doorQrModalRoom} onOpenChange={() => setDoorQrModalRoom(null)}>
        <DialogContent className="max-w-md p-6 rounded-2xl bg-card border-border shadow-2xl">
          {doorQrModalRoom && (() => {
            const portalUrl = portalLinks[doorQrModalRoom.id] || '';
            if (!portalUrl && propertyId) {
              void resolvePortalLink(doorQrModalRoom);
            }
            const qrUrl = portalUrl
              ? `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(portalUrl)}`
              : '';
            const floorLabel = getFloorLabel(doorQrModalRoom.floor);
            const roomTypeLabel = getRoomTypeLabel(doorQrModalRoom.roomType);

            return (
              <div className="space-y-4">
                <DialogHeader className="space-y-1">
                  <div className="flex items-center justify-between">
                    <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
                      <QrCode className="size-4.5 text-primary" />
                      {language === 'kh' ? `ស្លាក QR Code បិទមុខបន្ទប់ ${doorQrModalRoom.roomNumber}` : `Door QR Card — Room ${doorQrModalRoom.roomNumber}`}
                    </DialogTitle>
                    <Badge variant="outline" className="text-xs font-semibold text-primary border-primary/20 bg-primary/5 font-mono">
                      A6 / 4x6&quot;
                    </Badge>
                  </div>
                  <DialogDescription className="text-xs text-muted-foreground">
                    {language === 'kh'
                      ? 'បោះពុម្ពបិទនៅមាត់ទ្វារបន្ទប់ ដើម្បីឱ្យអ្នកជួលអាចស្កេនពិនិត្យវិក្កយបត្រ បង់ប្រាក់ KHQR និងរាយការណ៍ជួសជុលបានភ្លាមៗ'
                      : 'Print and attach to the room door so tenants can scan to view invoices, pay via ABA KHQR, and submit maintenance tickets.'}
                  </DialogDescription>
                </DialogHeader>

                {/* Printable Card Preview (Physical Card Simulation) */}
                <div className="p-4 sm:p-5 rounded-2xl border-2 border-foreground/80 bg-background shadow-lg space-y-3.5 text-center relative overflow-hidden">
                  <div className="flex items-center justify-between border-b border-border/80 pb-2.5">
                    <div className="text-left">
                      <div className="text-micro font-bold uppercase tracking-widest text-primary">BONTOB</div>
                      <div className="text-xs font-bold text-foreground">{propertyName || '—'}</div>
                      <div className="text-xs text-muted-foreground">{propertyDistrict || '—'}</div>
                    </div>
                    <Badge className="bg-foreground text-background text-xs font-mono px-2 py-0.5 rounded-md">
                      ROOM CARD
                    </Badge>
                  </div>

                  {/* Room Number Hero */}
                  <div className="py-2.5 px-3 rounded-xl bg-muted/40 border border-border/60">
                    <span className="text-micro uppercase font-semibold text-muted-foreground block tracking-wider">
                      {language === 'kh' ? 'លេខបន្ទប់' : 'ROOM NUMBER'}
                    </span>
                    <div className="text-3xl font-extrabold font-mono text-primary tracking-tight">
                      {doorQrModalRoom.roomNumber}
                    </div>
                    <div className="text-xs font-medium text-foreground">
                      {floorLabel} • {roomTypeLabel}
                    </div>
                  </div>

                  {/* QR Code Container */}
                  <div className="flex flex-col items-center justify-center py-1">
                    <div className="p-3 bg-white rounded-xl border-2 border-foreground/90 shadow-xs inline-block">
                      {qrUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element -- QR codes must be pixel-exact; the image optimizer can resize them out of scannability. */
                        <img
                          src={qrUrl}
                          alt={`Room ${doorQrModalRoom.roomNumber} QR Code`}
                          className="size-36 object-contain"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="size-36 flex items-center justify-center text-xs text-muted-foreground">
                          {language === 'kh' ? 'កំពុងបង្កើត QR...' : 'Generating QR...'}
                        </div>
                      )}
                    </div>
                    <div className="mt-2 text-xs font-bold text-foreground flex items-center gap-1.5">
                      <span>{language === 'kh' ? 'ស្កេនដើម្បីចូលផតថលបន្ទប់' : 'Scan for Tenant Portal'}</span>
                    </div>
                    <div className="text-xs text-muted-foreground font-mono truncate max-w-[260px]">
                      {portalUrl || (language === 'kh' ? 'កំពុងបង្កើតតំណភ្ជាប់សុវត្ថិភាព...' : 'Signing secure portal link...')}
                    </div>
                  </div>

                  {/* Bullet features */}
                  <div className="text-left text-xs bg-muted/20 p-2.5 rounded-xl border border-border/60 space-y-1 text-muted-foreground">
                    <div className="flex items-center gap-1.5 text-foreground font-medium">
                      <FileText className="size-3 text-primary shrink-0" />
                      <span>{language === 'kh' ? 'មើលវិក្កយបត្រប្រចាំខែ & កុងទ័រភ្លើង-ទឹក' : 'Monthly bill & meter breakdown'}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-foreground font-medium">
                      <QrCode className="size-3 text-emerald-600 shrink-0" />
                      <span>{language === 'kh' ? 'បង់ប្រាក់រហ័សតាម ABA KHQR (គ្រប់ធនាគារ)' : 'Fast payment via KHQR (All banks)'}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-foreground font-medium">
                      <Zap className="size-3 text-amber-500 shrink-0" />
                      <span>{language === 'kh' ? 'រាយការណ៍ជួសជុល (Maintenance Request)' : 'Instant maintenance dispatch'}</span>
                    </div>
                  </div>

                  {/* Landlord Contact */}
                  <div className="pt-2 border-t border-border/80 flex items-center justify-between text-xs text-muted-foreground">
                    <div className="text-left">
                      <span className="block font-semibold text-foreground">{ownerName || propertyName}{ownerPhone ? ` • ${ownerPhone}` : ''}</span>
                      <span>{propertyDistrict || '—'}</span>
                    </div>
                    <div className="text-right">
                      <span className="block font-semibold text-emerald-600">សង្គ្រោះបន្ទាន់ 24/7</span>
                      <span>{ownerPhone || '—'}</span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2 pt-1">
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      onClick={() => handlePrintDoorCard(doorQrModalRoom)}
                      className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Printer className="size-4" />
                      {language === 'kh' ? 'បោះពុម្ពស្លាក QR (Print)' : 'Print Door Card'}
                    </Button>

                    <Button
                      variant="outline"
                      onClick={() => handleCopyPortalLink(doorQrModalRoom)}
                      className="h-10 rounded-xl border-border hover:bg-muted text-foreground font-medium text-xs gap-1.5 cursor-pointer"
                    >
                      {copiedPortalLink ? (
                        <>
                          <Check className="size-4 text-emerald-600" />
                          <span className="text-emerald-600 font-semibold">{language === 'kh' ? 'បានចម្លង!' : 'Copied!'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-4" />
                          <span>{language === 'kh' ? 'ចម្លងតំណភ្ជាប់' : 'Copy Link'}</span>
                        </>
                      )}
                    </Button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <Link
                      href={portalLinks[doorQrModalRoom.id] || `#`}
                      target="_blank"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 rounded-xl border border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/20 text-sky-600 dark:text-sky-400 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <ExternalLink className="size-3.5" />
                      <span>{language === 'kh' ? 'បើកសាកល្បងផតថល' : 'Open Portal Preview'}</span>
                    </Link>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDoorQrModalRoom(null)}
                      className="h-9 px-3 rounded-xl text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      {language === 'kh' ? 'បិទ' : 'Close'}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}

'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Wrench, Plus, AlertTriangle, Clock, CheckCircle2, Trash2, Search, DollarSign, Phone, User, Zap, Droplets, Key, Flame, Grid3x3, List, MoreHorizontal, Send, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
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
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface MaintenanceTicket {
  id: string;
  property_id: string;
  room_id: string;
  room_number: string;
  tenant_id: string | null;
  tenant_name: string | null;
  tenant_phone: string | null;
  issue_category: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  estimated_cost: string;
  actual_cost: string;
  technician_name?: string | null;
  technician_phone?: string | null;
  scheduled_time?: string | null;
  reported_at: string;
  completed_at: string | null;
}

interface MaintenanceSummary {
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
  totalCostUsd: number;
  totalCostKhr: number;
}

export interface Handyman {
  id: string;
  name: string;
  phone: string;
  telegram?: string;
  skill: string;
  category: 'plumbing' | 'electrical' | 'ac' | 'lock_key' | 'general';
  experienceYears?: number;
  standardRateUsd?: number;
  notes?: string;
}

export function MaintenanceManagement() {
  const { t, language } = useLanguage();
  const confirm = useConfirm();
  const isKh = language === 'kh';

  // Navigation: Tickets vs Handymen Directory
  const [mainTab, setMainTab] = useState<'tickets' | 'technicians'>('tickets');

  const [tickets, setTickets] = useState<MaintenanceTicket[]>([]);
  const [summary, setSummary] = useState<MaintenanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [exchangeRate, setExchangeRate] = useState(4100);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Handyman Team State — loaded from /api/technicians, never seeded locally.
  const [technicians, setTechnicians] = useState<Handyman[]>([]);
  const [techniciansLoading, setTechniciansLoading] = useState(true);
  const [techSaving, setTechSaving] = useState(false);

  // Handyman filters & search
  const [techCategoryFilter, setTechCategoryFilter] = useState('all');
  const [techSearchQuery, setTechSearchQuery] = useState('');

  // Add Handyman Modal
  const [isAddTechOpen, setIsAddTechOpen] = useState(false);
  const [newTechName, setNewTechName] = useState('');
  const [newTechPhone, setNewTechPhone] = useState('');
  const [newTechTelegram, setNewTechTelegram] = useState('');
  const [newTechCategory, setNewTechCategory] = useState<'plumbing' | 'electrical' | 'ac' | 'lock_key' | 'general'>('plumbing');
  const [newTechRate, setNewTechRate] = useState('15');
  const [newTechExperience, setNewTechExperience] = useState('5');
  const [newTechNotes, setNewTechNotes] = useState('');

  // Add Request Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formRoomId, setFormRoomId] = useState('');
  const [formCategory, setFormCategory] = useState('plumbing');
  const [formPriority, setFormPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [formDescription, setFormDescription] = useState('');
  const [formEstimatedCost, setFormEstimatedCost] = useState('10');
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Complete Ticket Modal
  const [completeModalTicket, setCompleteModalTicket] = useState<MaintenanceTicket | null>(null);
  const [completeActualCost, setCompleteActualCost] = useState('');
  const [completeLogExpense, setCompleteLogExpense] = useState(true);
  const [completeSubmitting, setCompleteSubmitting] = useState(false);

  // Assign Technician Modal
  const [assignModalTicket, setAssignModalTicket] = useState<MaintenanceTicket | null>(null);
  const [selectedTechId, setSelectedTechId] = useState('');
  const [assignTechName, setAssignTechName] = useState('');
  const [assignTechPhone, setAssignTechPhone] = useState('');
  const [assignScheduledTime, setAssignScheduledTime] = useState('ថ្ងៃនេះ ម៉ោង ២:០០ រសៀល');
  const [assignEstimatedCost, setAssignEstimatedCost] = useState('15');
  const [copiedTelegramMsg, setCopiedTelegramMsg] = useState(false);
  const [assignSubmitting, setAssignSubmitting] = useState(false);

  const handleOpenAssignModal = (ticket: MaintenanceTicket) => {
    setAssignModalTicket(ticket);
    const cat = ticket.issue_category;
    let defaultTech = technicians[0];
    if (cat === 'electrical' || cat === 'ac') {
      defaultTech = technicians.find(t => t.category === 'electrical' || t.category === 'ac') || technicians[1] || technicians[0];
    } else if (cat === 'lock_key') {
      defaultTech = technicians.find(t => t.category === 'lock_key') || technicians[2] || technicians[0];
    } else if (cat === 'general') {
      defaultTech = technicians.find(t => t.category === 'general') || technicians[3] || technicians[0];
    } else {
      defaultTech = technicians.find(t => t.category === 'plumbing') || technicians[0];
    }

    if (defaultTech) {
      setSelectedTechId(defaultTech.id);
      setAssignTechName(defaultTech.name);
      setAssignTechPhone(defaultTech.phone);
    } else {
      setSelectedTechId('');
      setAssignTechName('');
      setAssignTechPhone('');
    }
    setAssignEstimatedCost(ticket.estimated_cost ? String(ticket.estimated_cost) : (defaultTech?.standardRateUsd ? String(defaultTech.standardRateUsd) : '15'));
    setAssignScheduledTime(isKh ? 'ថ្ងៃនេះ ម៉ោង ២:០០ រសៀល' : 'Today at 2:00 PM');
    setCopiedTelegramMsg(false);
  };

  const handleSelectTechPreset = (techId: string) => {
    setSelectedTechId(techId);
    const found = technicians.find(t => t.id === techId);
    if (found) {
      setAssignTechName(found.name);
      setAssignTechPhone(found.phone);
      if (found.standardRateUsd) {
        setAssignEstimatedCost(String(found.standardRateUsd));
      }
    }
  };

  const handleAssignTechFromDirectory = (tech: Handyman) => {
    const pendingTicket = tickets.find(t => t.status === 'pending') || tickets.find(t => t.status === 'in_progress') || tickets[0];
    if (pendingTicket) {
      setAssignModalTicket(pendingTicket);
      setSelectedTechId(tech.id);
      setAssignTechName(tech.name);
      setAssignTechPhone(tech.phone);
      setAssignEstimatedCost(pendingTicket.estimated_cost ? String(pendingTicket.estimated_cost) : (tech.standardRateUsd ? String(tech.standardRateUsd) : '15'));
      setAssignScheduledTime(isKh ? 'ថ្ងៃនេះ ម៉ោង ២:០០ រសៀល' : 'Today at 2:00 PM');
      setCopiedTelegramMsg(false);
    } else {
      setMainTab('tickets');
      if (rooms.length > 0 && !formRoomId) setFormRoomId(rooms[0].id);
      setIsAddOpen(true);
    }
  };

  const handleAddTechnician = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTechName.trim() || !newTechPhone.trim() || techSaving) return;

    setTechSaving(true);
    try {
      const res = await fetch('/api/technicians', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newTechName.trim(),
          phone: newTechPhone.trim(),
          telegram: newTechTelegram.trim(),
          category: newTechCategory,
          experienceYears: newTechExperience,
          standardRateUsd: newTechRate,
          notes: newTechNotes.trim(),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || (isKh ? 'មិនអាចរក្សាទុកជាងបានទេ' : 'Could not save the handyman'));
        return;
      }
      setIsAddTechOpen(false);
      setNewTechName('');
      setNewTechPhone('');
      setNewTechTelegram('');
      setNewTechNotes('');
      fetchTechnicians();
      toast.success(isKh ? 'បានបន្ថែមជាងថ្មី' : 'Handyman added');
    } catch (err) {
      console.error(err);
    } finally {
      setTechSaving(false);
    }
  };

  const handleDeleteTechnician = async (tech: Handyman) => {
    const confirmMsg = isKh
      ? `តើអ្នកពិតជាចង់លុបជាង "${tech.name}" ចេញពីបញ្ជីមែនទេ?`
      : `Remove "${tech.name}" from the handyman directory?`;
    const ok = await confirm({
      title: isKh ? 'លុបជាងនេះ?' : 'Remove this handyman?',
      message: confirmMsg,
      confirmLabel: isKh ? 'លុប' : 'Remove',
      destructive: true,
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/technicians/${tech.id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchTechnicians();
        toast.success(isKh ? `បានលុប ${tech.name} ចេញពីបញ្ជី` : `${tech.name} removed`);
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || (isKh ? 'មិនអាចលុបជាងបានទេ' : 'Could not remove the handyman'));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCopyTelegramDispatch = () => {
    if (!assignModalTicket) return;
    const cleanRoom = (assignModalTicket.room_number || '').replace(/^(room|បន្ទប់)\s*/i, '').trim();
    const tenantLine = assignModalTicket.tenant_name
      ? `\nអ្នកជួល៖ ${assignModalTicket.tenant_name}${assignModalTicket.tenant_phone ? ` (ទូរស័ព្ទ៖ ${assignModalTicket.tenant_phone})` : ''}`
      : '';
    const text = `🔧 ការងារជួសជុលបន្ទប់ជួល
បន្ទប់៖ ${cleanRoom}${tenantLine}
ប្រភេទបញ្ហា៖ ${assignModalTicket.issue_category}
បរិយាយបញ្ហា៖ ${assignModalTicket.description}
កម្រិតអាទិភាព៖ ${assignModalTicket.priority.toUpperCase()}
ពេលណាត់ជួប៖ ${assignScheduledTime}
ជាងទទួលបន្ទុក៖ ${assignTechName} (${assignTechPhone})
តម្លៃប៉ាន់ស្មាន៖ $${assignEstimatedCost}`;

    navigator.clipboard?.writeText(text);
    setCopiedTelegramMsg(true);
    setTimeout(() => setCopiedTelegramMsg(false), 2500);
  };

  const handleConfirmAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModalTicket) return;
    setAssignSubmitting(true);
    try {
      const res = await fetch(`/api/maintenance/${assignModalTicket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'in_progress',
          technicianName: assignTechName,
          technicianPhone: assignTechPhone,
          scheduledTime: assignScheduledTime,
          estimatedCost: parseFloat(assignEstimatedCost || '0'),
        }),
      });
      if (res.ok) {
        setAssignModalTicket(null);
        fetchTickets();
        toast.success(isKh ? 'បានកំណត់ជាង និងចាប់ផ្តើមការងារ' : 'Handyman assigned');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setAssignSubmitting(false);
    }
  };

  // Available Rooms
  const [rooms, setRooms] = useState<{ id: string; room_number: string; tenant_name?: string }[]>([]);

  const fetchTechnicians = () => {
    setTechniciansLoading(true);
    fetch('/api/technicians')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setTechnicians((data.technicians || []).map((t: {
            id: string;
            name: string;
            phone: string;
            telegram?: string | null;
            category: Handyman['category'];
            experience_years?: number | string | null;
            standard_rate_usd?: number | string | null;
            notes?: string | null;
          }) => ({
            id: t.id,
            name: t.name,
            phone: t.phone,
            telegram: t.telegram || undefined,
            skill: t.notes || t.category,
            category: t.category,
            experienceYears: t.experience_years != null ? Number(t.experience_years) : undefined,
            standardRateUsd: t.standard_rate_usd != null ? Number(t.standard_rate_usd) : undefined,
            notes: t.notes || undefined,
          })));
        }
      })
      .catch(console.error)
      .finally(() => setTechniciansLoading(false));
  };

  const fetchTickets = () => {
    setLoading(true);
    fetch('/api/maintenance')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setTickets(data.requests || []);
          setSummary(data.summary || null);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchTickets();
    fetchTechnicians();
    fetch('/api/rooms')
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.rooms)) {
          if (data.property?.exchangeRate) {
            setExchangeRate(data.property.exchangeRate);
          }
          setRooms(data.rooms.map((r: { id: string; room_number: string; tenant_name: string | null }) => ({
            id: r.id,
            room_number: r.room_number,
            tenant_name: r.tenant_name
          })));
        }
      })
      .catch(console.error);
  }, []);

  const handleOpenCompleteModal = (ticket: MaintenanceTicket) => {
    setCompleteModalTicket(ticket);
    setCompleteActualCost(ticket.estimated_cost ? String(ticket.estimated_cost) : '15');
    setCompleteLogExpense(true);
  };

  const handleConfirmComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeModalTicket) return;
    setCompleteSubmitting(true);
    try {
      const res = await fetch(`/api/maintenance/${completeModalTicket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'completed',
          actualCost: parseFloat(completeActualCost || '0'),
          logAsExpense: completeLogExpense,
        }),
      });
      if (res.ok) {
        setCompleteModalTicket(null);
        fetchTickets();
        toast.success(isKh ? 'បានបញ្ចប់ការងារជួសជុល' : 'Ticket completed');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setCompleteSubmitting(false);
    }
  };

  const handleDeleteTicket = async (id: string, desc: string) => {
    const confirmMsg = isKh
      ? `តើអ្នកពិតជាចង់លុបសំណើជួសជុល "${desc}" មែនទេ?`
      : `Are you sure you want to delete maintenance ticket "${desc}"?`;
    const ok = await confirm({
      title: isKh ? 'លុបសំណើជួសជុល?' : 'Delete this ticket?',
      message: confirmMsg,
      confirmLabel: isKh ? 'លុប' : 'Delete',
      destructive: true,
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/maintenance/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchTickets();
        toast.success(isKh ? 'បានលុបសំណើជួសជុល' : 'Ticket deleted');
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || (isKh ? 'មិនអាចលុបសំណើបានទេ' : 'Could not delete the ticket'));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formRoomId) {
      toast.warning(isKh ? 'សូមជ្រើសរើសបន្ទប់' : 'Please select a room');
      return;
    }
    setFormSubmitting(true);
    try {
      const res = await fetch('/api/maintenance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: formRoomId,
          issueCategory: formCategory,
          priority: formPriority,
          description: formDescription,
          estimatedCost: parseFloat(formEstimatedCost || '0'),
        }),
      });
      if (res.ok) {
        setIsAddOpen(false);
        setFormDescription('');
        setFormEstimatedCost('10');
        fetchTickets();
        toast.success(isKh ? 'បានបង្កើតសំណើជួសជុល' : 'Maintenance request created');
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || (isKh ? 'មិនអាចបង្កើតសំណើបានទេ' : 'Could not create the request'));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setFormSubmitting(false);
    }
  };

  const getCategoryMeta = (cat: string) => {
    switch (cat) {
      case 'plumbing':
        return { label: isKh ? 'ប្រព័ន្ធទឹក / បន្ទប់ទឹក' : 'Plumbing', icon: Droplets, color: 'text-sky-600 bg-sky-500/10 border-sky-500/20' };
      case 'electrical':
        return { label: isKh ? 'ប្រព័ន្ធភ្លើង / អំពូល' : 'Electrical', icon: Zap, color: 'text-amber-600 bg-amber-500/10 border-amber-500/20' };
      case 'ac':
        return { label: isKh ? 'ម៉ាស៊ីនត្រជាក់' : 'Air Conditioning', icon: Flame, color: 'text-teal-600 bg-teal-500/10 border-teal-500/20' };
      case 'lock_key':
      case 'door_lock': // legacy portal value
        return { label: isKh ? 'សោរទ្វារ / បង្អួច' : 'Lock & Key', icon: Key, color: 'text-purple-600 bg-purple-500/10 border-purple-500/20' };
      default:
        return { label: isKh ? 'ជួសជុលទូទៅ' : 'General Maintenance', icon: Wrench, color: 'text-muted-foreground bg-muted border-border/40' };
    }
  };

  const getPriorityMeta = (prio: string) => {
    switch (prio) {
      case 'urgent':
        return { label: isKh ? 'បន្ទាន់បំផុត' : 'Urgent', badge: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30' };
      case 'high':
        return { label: isKh ? 'អាទិភាពខ្ពស់' : 'High', badge: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30' };
      case 'medium':
        return { label: isKh ? 'មធ្យម' : 'Medium', badge: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30' };
      default:
        return { label: isKh ? 'ទាប' : 'Low', badge: 'bg-muted text-muted-foreground border-border/40' };
    }
  };

  const filteredTickets = useMemo(() => {
    return tickets.filter(t => {
      const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        t.description.toLowerCase().includes(q) ||
        (t.room_number && t.room_number.toLowerCase().includes(q)) ||
        (t.tenant_name && t.tenant_name.toLowerCase().includes(q));
      return matchesStatus && matchesSearch;
    });
  }, [tickets, statusFilter, searchQuery]);

  const filteredTechnicians = useMemo(() => {
    return technicians.filter(tech => {
      const matchesCat =
        techCategoryFilter === 'all' ||
        tech.category === techCategoryFilter ||
        (techCategoryFilter === 'electrical' && tech.category === 'ac');
      const q = techSearchQuery.toLowerCase();
      const matchesSearch =
        tech.name.toLowerCase().includes(q) ||
        tech.phone.includes(q) ||
        tech.skill.toLowerCase().includes(q) ||
        (tech.notes && tech.notes.toLowerCase().includes(q));
      return matchesCat && matchesSearch;
    });
  }, [technicians, techCategoryFilter, techSearchQuery]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300 w-full pb-16">
      <LoadingStatus active={loading} />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-border/40">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              {t.maintenance_title}
            </h1>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
              <Wrench className="size-3.5" />
              {t.dash_property_badge}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            {t.maintenance_subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Control: Tickets vs Handymen Directory */}
          <div className="flex items-center p-1 bg-muted/60 rounded-xl border border-border/60">
            <button
              type="button"
              onClick={() => setMainTab('tickets')}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                mainTab === 'tickets'
                  ? "bg-background text-foreground shadow-xs border border-border/50"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Wrench className="size-3.5" />
              <span>{isKh ? 'សំណើជួសជុល' : 'Maintenance Tickets'}</span>
              <span className="text-xs font-mono px-1.5 py-0.5 rounded-full bg-muted text-foreground">
                {tickets.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMainTab('technicians')}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                mainTab === 'technicians'
                  ? "bg-background text-foreground shadow-xs border border-border/50"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Users className="size-3.5" />
              <span>{isKh ? 'បញ្ជីក្រុមជាង' : 'Handymen Team'}</span>
              <span className="text-xs font-mono px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-bold">
                {technicians.length}
              </span>
            </button>
          </div>

          {mainTab === 'tickets' ? (
            <Button
              onClick={() => {
                if (rooms.length > 0 && !formRoomId) setFormRoomId(rooms[0].id);
                setIsAddOpen(true);
              }}
              className="rounded-xl h-9 px-4 font-semibold bg-primary text-primary-foreground shadow-2xs text-xs transition-all hover:bg-primary/95 gap-1.5 cursor-pointer"
            >
              <Plus className="size-3.5" /> {t.maintenance_btn_add}
            </Button>
          ) : (
            <Button
              onClick={() => setIsAddTechOpen(true)}
              className="rounded-xl h-9 px-4 font-semibold bg-primary text-primary-foreground shadow-2xs text-xs transition-all hover:bg-primary/95 gap-1.5 cursor-pointer"
            >
              <Plus className="size-3.5" /> {isKh ? 'បន្ថែមជាងថ្មី' : 'Add Handyman'}
            </Button>
          )}
        </div>
      </div>

      {mainTab === 'tickets' ? (
        <>
          {/* 4 Operations KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs h-full min-h-[110px] flex flex-col justify-between">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{isKh ? 'រង់ចាំជួសជុល' : 'Pending Requests'}</span>
            <AlertTriangle className="size-3.5 text-amber-500" />
          </div>
          <div className="text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400">
            {summary?.pending || 0} <span className="text-xs font-normal text-muted-foreground">{isKh ? 'សំណើ' : 'tickets'}</span>
          </div>
          <div className="text-xs text-muted-foreground">
            {isKh ? 'ត្រូវការចាត់ចែងជួសជុល' : 'Awaiting assignment'}
          </div>
        </Card>

        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs h-full min-h-[110px] flex flex-col justify-between">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{isKh ? 'កំពុងជួសជុល' : 'In Progress'}</span>
            <Clock className="size-3.5 text-blue-500" />
          </div>
          <div className="text-2xl font-bold tracking-tight text-blue-600 dark:text-blue-400">
            {summary?.inProgress || 0} <span className="text-xs font-normal text-muted-foreground">{isKh ? 'សំណើ' : 'tickets'}</span>
          </div>
          <div className="text-xs text-muted-foreground">
            {isKh ? 'ជាងកំពុងធ្វើការ' : 'Repairs underway'}
          </div>
        </Card>

        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs h-full min-h-[110px] flex flex-col justify-between">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{isKh ? 'បានរួចរាល់' : 'Completed'}</span>
            <CheckCircle2 className="size-3.5 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
            {summary?.completed || 0} <span className="text-xs font-normal text-muted-foreground">/ {summary?.total || 0}</span>
          </div>
          <div className="text-xs text-muted-foreground">
            {isKh ? 'ជួសជុល និងទូទាត់រួច' : 'Successfully resolved'}
          </div>
        </Card>

        <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs h-full min-h-[110px] flex flex-col justify-between">
          <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
            <span>{isKh ? 'ចំណាយជួសជុលជាក់ស្ដែង' : 'Actual Repair Cost'}</span>
            <DollarSign className="size-3.5 text-foreground" />
          </div>
          <div className="text-xl font-semibold tracking-tight text-foreground font-mono">
            ${summary?.totalCostUsd.toFixed(2) || '0.00'}
          </div>
          <div className="text-xs font-mono text-muted-foreground">
            ≈ {summary?.totalCostKhr.toLocaleString() || 0} ៛ (អត្រា {exchangeRate.toLocaleString('en-US')})
          </div>
        </Card>
      </div>

      {/* Control Bar: Status Tabs, Search Bar & View Mode Toggle */}
      <div className="p-2 border border-border bg-card rounded-xl shadow-2xs flex flex-col md:flex-row gap-2.5 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={isKh ? 'ស្វែងរកសំណើ, បន្ទប់, អ្នកជួល...' : 'Search tickets, rooms, tenants...'}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-xs rounded-lg bg-background border-border"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-between md:justify-end">
          {/* Status Tabs */}
          <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-lg overflow-x-auto">
            {[
              { id: 'all', label: isKh ? 'ទាំងអស់' : 'All' },
              { id: 'pending', label: isKh ? 'រង់ចាំជួសជុល' : 'Pending' },
              { id: 'in_progress', label: isKh ? 'កំពុងជួសជុល' : 'In Progress' },
              { id: 'completed', label: isKh ? 'រួចរាល់' : 'Completed' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={cn(
                  "px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap",
                  statusFilter === tab.id
                    ? "bg-background text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* View Mode Toggle */}
          <div className="inline-flex rounded-lg border border-border p-0.5 bg-muted/40">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer",
                viewMode === 'grid'
                  ? "bg-background text-foreground shadow-2xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Grid3x3 className="size-3.5" />
              <span>{isKh ? 'ក្រឡា' : 'Grid'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer",
                viewMode === 'table'
                  ? "bg-background text-foreground shadow-2xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <List className="size-3.5" />
              <span>{isKh ? 'តារាង' : 'Table'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Maintenance Tickets Content: Grid or Table View */}
      {filteredTickets.length === 0 ? (
        <Card className="p-12 border-border bg-card rounded-xl flex flex-col items-center justify-center text-center space-y-2 shadow-2xs">
          <Wrench className="size-8 text-muted-foreground/30" />
          <p className="text-sm font-semibold text-foreground">
            {isKh ? 'មិនមានសំណើជួសជុលត្រូវនឹងតម្រងទេ' : 'No maintenance tickets match your filter'}
          </p>
          <p className="text-xs text-muted-foreground">
            {isKh ? 'គ្រប់បន្ទប់ស្ថិតក្នុងស្ថានភាពល្អប្រសើរ' : 'All rooms are operating in good condition'}
          </p>
        </Card>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredTickets.map(ticket => {
            const catMeta = getCategoryMeta(ticket.issue_category);
            const prioMeta = getPriorityMeta(ticket.priority);
            const CatIcon = catMeta.icon;
            const isCompleted = ticket.status === 'completed';
            const isInProgress = ticket.status === 'in_progress';
            const isPending = ticket.status === 'pending';
            const cleanRoomNum = (ticket.room_number || '—').replace(/^(room|បន្ទប់)\s*/i, '').trim();

            return (
              <Card
                key={ticket.id}
                className={cn(
                  "rounded-xl border bg-card shadow-2xs transition-all overflow-hidden flex flex-col h-full",
                  isCompleted ? "border-border/60 opacity-90" : "border-border hover:border-primary/40"
                )}
              >
                {/* Header: Room Number, Priority, Status, Dropdown */}
                <div className="p-3.5 border-b border-border/40 flex items-center justify-between bg-muted/10 gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex size-7 shrink-0 rounded-lg bg-primary/10 font-bold text-primary items-center justify-center text-xs">
                      {cleanRoomNum.replace(/\D/g, '') || cleanRoomNum}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold text-foreground truncate">
                        {isKh ? `បន្ទប់ ${cleanRoomNum}` : `Room ${cleanRoomNum}`}
                      </h3>
                      {ticket.tenant_name && (
                        <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                          <User className="size-3 shrink-0 text-primary" />
                          {/* The ellipsis must live on the text itself: a flex
                              container clips the text node without showing one. */}
                          <span className="truncate">{ticket.tenant_name}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Badge className={cn("text-micro font-bold uppercase border px-2 py-0.5 rounded-md", prioMeta.badge)}>
                      {prioMeta.label}
                    </Badge>
                    <Badge
                      className={cn(
                        "text-xs font-semibold border px-2 py-0.5 rounded-md",
                        isCompleted
                          ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                          : isInProgress
                          ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
                          : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                      )}
                    >
                      {isCompleted ? (isKh ? '✓ រួចរាល់' : 'Completed') : isInProgress ? (isKh ? 'កំពុងជួសជុល' : 'In Progress') : (isKh ? 'រង់ចាំ' : 'Pending')}
                    </Badge>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-7 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer">
                          <MoreHorizontal className="size-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-36 rounded-xl">
                        <DropdownMenuItem
                          onClick={() => handleDeleteTicket(ticket.id, ticket.description)}
                          className="text-xs text-rose-600 focus:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="size-3.5 mr-2" />
                          {isKh ? 'លុបសំណើនេះ' : 'Delete ticket'}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                {/* Body: Issue Category & Description */}
                <div className="p-3.5 space-y-3 flex-1 flex flex-col justify-between text-xs">
                  <div>
                    <div className="flex items-center gap-1.5 mb-2">
                      <Badge className={cn("text-xs font-medium border px-2 py-0.5 rounded-md gap-1", catMeta.color)}>
                        <CatIcon className="size-3" />
                        {catMeta.label}
                      </Badge>
                    </div>

                    <p className="text-foreground text-xs leading-relaxed font-normal bg-muted/20 p-2.5 rounded-xl border border-border/40 h-14 line-clamp-2 flex items-center">
                      {ticket.description}
                    </p>
                  </div>

                  {/* Cost breakdown */}
                  <div className="grid grid-cols-2 gap-2 px-3 py-2 rounded-xl bg-muted/30 border border-border/40 text-xs h-9 items-center">
                    <div>
                      <span className="text-muted-foreground">{isKh ? 'ប៉ាន់ស្មាន:' : 'Est:'}</span>{' '}
                      <span className="font-mono font-medium">${parseFloat(String(ticket.estimated_cost || 0)).toFixed(2)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-muted-foreground">{isKh ? 'ជាក់ស្ដែង:' : 'Actual:'}</span>{' '}
                      <span className="font-mono font-bold text-foreground">
                        ${parseFloat(String(ticket.actual_cost || 0)).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="p-3 border-t border-border/40 bg-muted/10 flex items-center gap-2 mt-auto">
                  {isPending && (
                    <Button
                      size="sm"
                      onClick={() => handleOpenAssignModal(ticket)}
                      className="h-9 px-3 rounded-xl text-xs font-semibold bg-primary hover:bg-primary/95 text-primary-foreground gap-1.5 w-full shadow-2xs cursor-pointer"
                    >
                      <Wrench className="size-3.5" />
                      {isKh ? '🔧 ចាត់ចែងជាង (Assign Handyman)' : 'Assign Handyman'}
                    </Button>
                  )}

                  {isInProgress && (
                    <div className="flex flex-col gap-1.5 w-full">
                      <div className="flex items-center justify-between text-xs px-2.5 py-1 bg-blue-500/10 rounded-lg text-blue-700 dark:text-blue-300 font-medium">
                        <span className="flex items-center gap-1">
                          <Wrench className="size-3" />
                          <span>{ticket.technician_name || '—'}</span>
                        </span>
                        <span className="font-mono text-xs">{ticket.technician_phone || '—'}</span>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleOpenCompleteModal(ticket)}
                        className="h-9 px-3 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 w-full shadow-2xs cursor-pointer"
                      >
                        <CheckCircle2 className="size-3.5" />
                        {isKh ? '✓ បញ្ចប់ជួសជុល & កត់ចំណាយ' : 'Mark Resolved & Log Cost'}
                      </Button>
                    </div>
                  )}

                  {isCompleted && (
                    <div className="flex flex-col gap-1 w-full">
                      <div className="h-9 px-3 rounded-xl text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 flex items-center justify-center gap-1.5 w-full">
                        <CheckCircle2 className="size-3.5" />
                        <span>{isKh ? 'បានជួសជុល និងកត់ចំណាយរួច' : 'Resolved & Logged'}</span>
                      </div>
                      {ticket.technician_name && (
                        <div className="text-xs text-center text-muted-foreground">
                          {isKh ? 'ជាង៖' : 'By:'} {ticket.technician_name}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <Card className="border border-border rounded-xl bg-card shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground">
                  <th className="py-3 px-4">{isKh ? 'បន្ទប់ & អ្នកជួល' : 'Unit & Tenant'}</th>
                  <th className="py-3 px-4">{isKh ? 'ប្រភេទបញ្ហា' : 'Category'}</th>
                  <th className="py-3 px-4">{isKh ? 'បរិយាយបញ្ហា' : 'Description'}</th>
                  <th className="py-3 px-4">{isKh ? 'អាទិភាព' : 'Priority'}</th>
                  <th className="py-3 px-4">{isKh ? 'ស្ថានភាព' : 'Status'}</th>
                  <th className="py-3 px-4 text-right">{isKh ? 'ចំណាយជាក់ស្ដែង' : 'Actual Cost'}</th>
                  <th className="py-3 px-4 text-right">{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 text-xs">
                {filteredTickets.map(ticket => {
                  const catMeta = getCategoryMeta(ticket.issue_category);
                  const prioMeta = getPriorityMeta(ticket.priority);
                  const CatIcon = catMeta.icon;
                  const isCompleted = ticket.status === 'completed';
                  const isInProgress = ticket.status === 'in_progress';
                  const isPending = ticket.status === 'pending';
                  const cleanRoomNum = (ticket.room_number || '—').replace(/^(room|បន្ទប់)\s*/i, '').trim();

                  return (
                    <tr key={ticket.id} className="hover:bg-muted/20 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-7 shrink-0 rounded-lg bg-primary/10 font-bold text-primary items-center justify-center text-xs">
                            {cleanRoomNum.replace(/\D/g, '') || cleanRoomNum}
                          </span>
                          <div>
                            <p className="font-bold text-foreground">
                              {isKh ? `បន្ទប់ ${cleanRoomNum}` : `Room ${cleanRoomNum}`}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {ticket.tenant_name || (isKh ? 'គ្មានអ្នកជួល' : 'Vacant')}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Badge className={cn("text-xs font-medium border px-2 py-0.5 rounded-md gap-1", catMeta.color)}>
                          <CatIcon className="size-3" />
                          {catMeta.label}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="text-xs text-foreground truncate" title={ticket.description}>
                          {ticket.description}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Badge className={cn("text-micro font-bold uppercase border px-2 py-0.5 rounded-md", prioMeta.badge)}>
                          {prioMeta.label}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Badge
                          className={cn(
                            "text-xs font-semibold border px-2 py-0.5 rounded-md",
                            isCompleted
                              ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                              : isInProgress
                              ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
                              : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                          )}
                        >
                          {isCompleted ? (isKh ? '✓ រួចរាល់' : 'Completed') : isInProgress ? (isKh ? 'កំពុងជួសជុល' : 'In Progress') : (isKh ? 'រង់ចាំ' : 'Pending')}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono">
                        <div>
                          <span className="font-bold text-foreground">
                            ${parseFloat(String(ticket.actual_cost || 0)).toFixed(2)}
                          </span>
                          <span className="text-xs text-muted-foreground ml-1.5">
                            (Est: ${parseFloat(String(ticket.estimated_cost || 0)).toFixed(2)})
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {isPending && (
                            <Button
                              size="sm"
                              onClick={() => handleOpenAssignModal(ticket)}
                              className="h-9 px-2.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary/95 text-primary-foreground gap-1 cursor-pointer"
                            >
                              <Wrench className="size-3" />
                              {isKh ? 'ចាត់ចែងជាង' : 'Assign'}
                            </Button>
                          )}

                          {isInProgress && (
                            <Button
                              size="sm"
                              onClick={() => handleOpenCompleteModal(ticket)}
                              className="h-9 px-2.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="size-3" />
                              {isKh ? 'បញ្ចប់' : 'Resolve'}
                            </Button>
                          )}

                          {isCompleted && (
                            <span className="text-xs text-emerald-600 font-medium px-2 py-1">
                              ✓ {isKh ? 'រួចរាល់' : 'Done'}
                            </span>
                          )}

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="size-9 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer">
                                <MoreHorizontal className="size-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-36 rounded-xl">
                              <DropdownMenuItem
                                onClick={() => handleDeleteTicket(ticket.id, ticket.description)}
                                className="text-xs text-rose-600 focus:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="size-3.5 mr-2" />
                                {isKh ? 'លុបសំណើនេះ' : 'Delete ticket'}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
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
      ) : (
        /* ================= HANDYMEN DIRECTORY VIEW ================= */
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* 3 Operations KPI Cards for Handymen Team */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs flex flex-col justify-between">
              <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
                <span>{isKh ? 'ជាងប្រចាំការក្នុងបញ្ជី' : 'Verified Technicians'}</span>
                <Users className="size-3.5 text-primary" />
              </div>
              <div className="text-xl font-semibold tracking-tight text-foreground font-mono mt-1">
                {technicians.length} <span className="text-xs font-normal text-muted-foreground">{isKh ? 'នាក់' : 'handymen'}</span>
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {isKh ? 'ជាងទឹក ជាងភ្លើង ជាងម៉ាស៊ីនត្រជាក់ និងជាងសោរ' : 'Plumbing, AC, electrical & locksmiths'}
              </div>
            </Card>

            <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs flex flex-col justify-between">
              <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
                <span>{isKh ? 'ការងារកំពុងចាត់ចែង' : 'Active Assigned Repairs'}</span>
                <Clock className="size-3.5 text-blue-500" />
              </div>
              <div className="text-2xl font-bold tracking-tight text-blue-600 dark:text-blue-400 font-mono mt-1">
                {tickets.filter(t => t.status === 'in_progress').length} <span className="text-xs font-normal text-muted-foreground">{isKh ? 'បន្ទប់' : 'active jobs'}</span>
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {isKh ? 'ជាងកំពុងចុះជួសជុលជាក់ស្តែង' : 'Technicians currently on site'}
              </div>
            </Card>

            <Card className="p-4 rounded-xl border border-border bg-card shadow-2xs flex flex-col justify-between">
              <div className="text-xs font-medium text-muted-foreground flex items-center justify-between">
                <span>{isKh ? 'ការងារបានបញ្ចប់' : 'Repairs Completed'}</span>
                <CheckCircle2 className="size-3.5 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 font-mono mt-1">
                {tickets.filter(t => t.status === 'completed').length}{' '}
                <span className="text-xs font-normal text-muted-foreground">{isKh ? 'ការងារ' : 'jobs'}</span>
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {summary
                  ? (isKh ? `ចំណាយសរុប $${summary.totalCostUsd.toFixed(2)}` : `$${summary.totalCostUsd.toFixed(2)} spent on repairs`)
                  : (isKh ? 'ទាក់ទងតាមទូរស័ព្ទ ឬ Telegram ផ្ទាល់' : 'Direct contact via Call or Telegram')}
              </div>
            </Card>
          </div>

          {/* Search & Category Filter Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder={isKh ? 'ស្វែងរកឈ្មោះជាង លេខទូរស័ព្ទ ឬជំនាញ...' : 'Search technician by name, phone or skill...'}
                value={techSearchQuery}
                onChange={e => setTechSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs rounded-xl bg-card border-border/80"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 text-xs">
              {[
                { id: 'all', label: isKh ? 'ទាំងអស់' : 'All' },
                { id: 'plumbing', label: isKh ? 'ជាងទឹក' : 'Plumbing' },
                { id: 'electrical', label: isKh ? 'ជាងភ្លើង & AC' : 'Electric & AC' },
                { id: 'lock_key', label: isKh ? 'ជាងសោរ' : 'Locks' },
                { id: 'general', label: isKh ? 'សំណង់ & ទូទៅ' : 'General' },
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTechCategoryFilter(tab.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg font-medium text-xs whitespace-nowrap transition-colors cursor-pointer",
                    techCategoryFilter === tab.id
                      ? "bg-foreground text-background font-semibold"
                      : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Handymen Grid Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {filteredTechnicians.map(tech => {
              const activeJob = tickets.find(
                t => t.status === 'in_progress' && (t.technician_name === tech.name || t.technician_phone === tech.phone)
              );

              return (
                <Card
                  key={tech.id}
                  className="p-4 rounded-xl border border-border bg-card shadow-2xs hover:border-border/90 transition-all flex flex-col justify-between"
                >
                  <div>
                    {/* Top Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="size-10 rounded-full bg-muted border border-border flex items-center justify-center font-bold text-xs text-foreground">
                          {tech.name.slice(0, 4)}
                        </div>
                        <div>
                          <h3 className="font-bold text-sm text-foreground">{tech.name}</h3>
                          <div className="text-xs text-muted-foreground">
                            {tech.experienceYears != null
                              ? (isKh ? `បទពិសោធន៍ ${tech.experienceYears} ឆ្នាំ` : `${tech.experienceYears} yrs experience`)
                              : (isKh ? 'មិនបានកំណត់បទពិសោធន៍' : 'Experience not set')}
                          </div>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-xs px-2 py-0.5 rounded-full border-border/80 bg-muted/40 font-medium">
                        {tech.category === 'plumbing' ? (isKh ? 'ជាងទឹក' : 'Plumbing') :
                         tech.category === 'electrical' ? (isKh ? 'ជាងភ្លើង & AC' : 'Electric & AC') :
                         tech.category === 'lock_key' ? (isKh ? 'ជាងសោរ' : 'Locks') : (isKh ? 'ទូទៅ' : 'General')}
                      </Badge>
                    </div>

                    {/* Specialty & Notes */}
                    <div className="mt-3 text-xs text-muted-foreground leading-relaxed line-clamp-2 min-h-[36px]">
                      {tech.notes || tech.skill}
                    </div>

                    {/* Standard Rate & Status */}
                    <div className="mt-3 pt-3 border-t border-border/60 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">{isKh ? 'តម្លៃស្តង់ដារ៖' : 'Standard Rate:'}</span>
                        <span className="font-semibold text-foreground font-mono">
                          {tech.standardRateUsd != null ? (
                            <>
                              ${tech.standardRateUsd} / ដង
                              <span className="text-xs text-muted-foreground font-normal ml-1">
                                (≈ {(tech.standardRateUsd * exchangeRate).toLocaleString()} ៛)
                              </span>
                            </>
                          ) : '—'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">{isKh ? 'ស្ថានភាព៖' : 'Status:'}</span>
                        {activeJob ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                            <Clock className="size-3" />
                            {isKh ? `ជួសជុលបន្ទប់ ${activeJob.room_number}` : `Room ${activeJob.room_number}`}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                            <CheckCircle2 className="size-3" />
                            {isKh ? 'ទំនេរ (អាចទាក់ទងបាន)' : 'Available'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Bottom Action Buttons */}
                  <div className="mt-4 pt-3 border-t border-border/60 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={`tel:${tech.phone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center justify-center gap-1.5 h-9 px-2 rounded-lg border border-border bg-background hover:bg-muted text-xs font-semibold text-foreground transition-colors cursor-pointer"
                      >
                        <Phone className="size-3.5 text-emerald-600" />
                        <span className="font-mono text-xs">{tech.phone}</span>
                      </a>
                      <a
                        href={`https://t.me/${tech.telegram ? tech.telegram.replace(/^@/, '') : `+${tech.phone.replace(/\s+/g, '').replace(/^0/, '855')}`}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 h-9 px-2 rounded-lg border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Send className="size-3.5" />
                        <span>Telegram</span>
                      </a>
                    </div>

                    <Button
                      type="button"
                      onClick={() => handleAssignTechFromDirectory(tech)}
                      variant="outline"
                      className="w-full h-9 text-xs font-semibold rounded-lg border-primary/30 text-primary hover:bg-primary hover:text-primary-foreground transition-all cursor-pointer gap-1.5"
                    >
                      <Wrench className="size-3.5" />
                      {isKh ? 'ចាត់ចែងការងារ (Assign Job)' : 'Assign to Ticket'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTechnician(tech)}
                      className="w-full inline-flex items-center justify-center gap-1.5 h-7 rounded-lg text-xs font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="size-3" />
                      {isKh ? 'លុបចេញពីបញ្ជី' : 'Remove'}
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>

          {filteredTechnicians.length === 0 && (
            <div className="p-8 text-center rounded-2xl border border-dashed border-border bg-muted/20">
              <Users className="size-8 mx-auto text-muted-foreground/60 mb-2" />
              <p className="text-xs text-muted-foreground">
                {techniciansLoading
                  ? (isKh ? 'កំពុងផ្ទុកបញ្ជីជាង...' : 'Loading handymen...')
                  : technicians.length === 0
                    ? (isKh ? 'មិនទាន់មានជាងក្នុងបញ្ជីទេ — ចុច "បន្ថែមជាងថ្មី" ដើម្បីចាប់ផ្តើម' : 'No handymen yet — use "Add Handyman" to build your directory')
                    : (isKh ? 'មិនមានជាងដែលត្រូវគ្នានឹងការស្វែងរកនេះទេ' : 'No technicians match this search filter')}
              </p>
            </div>
          )}
        </div>
      )}

      {/* MODAL: Add New Maintenance Request */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-card border border-border/80 shadow-2xl">
          <form onSubmit={handleCreateRequest} className="space-y-4">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <span className="flex size-9 rounded-xl bg-primary/10 text-primary font-bold items-center justify-center text-sm">
                  <Wrench className="size-5" />
                </span>
                <div>
                  <DialogTitle className="text-base font-bold">
                    {t.maintenance_btn_add}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground">
                    {isKh ? 'កត់ត្រាសំណើជួសជុលបន្ទប់ដើម្បីចាត់ចែងជាង' : 'Log repair request to assign technicians and track expenses'}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'បន្ទប់ជួសជុល *' : 'Unit *'}</label>
                  <select
                    value={formRoomId}
                    onChange={e => setFormRoomId(e.target.value)}
                    className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                    required
                  >
                    <option value="">{isKh ? '-- ជ្រើសរើសបន្ទប់ --' : '-- Select Room --'}</option>
                    {rooms.map(r => (
                      <option key={r.id} value={r.id}>
                        {isKh ? `បន្ទប់ ${r.room_number}` : `Room ${r.room_number}`} {r.tenant_name ? `(${r.tenant_name})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'កម្រិតអាទិភាព *' : 'Priority *'}</label>
                  <select
                    value={formPriority}
                    onChange={e => setFormPriority(e.target.value as 'low' | 'medium' | 'high' | 'urgent')}
                    className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                  >
                    <option value="urgent">{isKh ? 'បន្ទាន់បំផុត (Urgent)' : 'Urgent'}</option>
                    <option value="high">{isKh ? 'អាទិភាពខ្ពស់ (High)' : 'High'}</option>
                    <option value="medium">{isKh ? 'មធ្យម (Medium)' : 'Medium'}</option>
                    <option value="low">{isKh ? 'ទាប (Low)' : 'Low'}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-medium text-foreground">{isKh ? 'ប្រភេទបញ្ហា *' : 'Category *'}</label>
                <select
                  value={formCategory}
                  onChange={e => setFormCategory(e.target.value)}
                  className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                >
                  <option value="plumbing">{isKh ? 'ប្រព័ន្ធទឹក / បន្ទប់ទឹក (Plumbing)' : 'Plumbing'}</option>
                  <option value="electrical">{isKh ? 'ប្រព័ន្ធភ្លើង / អំពូល / ឌុយ (Electrical)' : 'Electrical'}</option>
                  <option value="ac">{isKh ? 'ម៉ាស៊ីនត្រជាក់ & កង្ហារ' : 'Air Conditioning & Fan'}</option>
                  <option value="lock_key">{isKh ? 'សោរទ្វារ / បង្អួច / កូនសោរ (Locks)' : 'Locks & Keys'}</option>
                  <option value="general">{isKh ? 'ជួសជុលទូទៅ / ឥដ្ឋ / ជញ្ជាំង' : 'General Maintenance'}</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-medium text-foreground">{isKh ? 'បរិយាយបញ្ហាជាក់ស្ដែង *' : 'Issue Description *'}</label>
                <textarea
                  required
                  rows={3}
                  placeholder={isKh ? 'ឧ. ទុយោទឹកក្រោមឡាបូធ្លាយ ឬអំពូលភ្លើងបន្ទប់ទឹកដាច់' : 'e.g. Bathroom sink pipe leaking or water heater not heating'}
                  value={formDescription}
                  onChange={e => setFormDescription(e.target.value)}
                  className="w-full rounded-xl border border-input bg-background p-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                />
              </div>

              <div className="space-y-1">
                <label className="font-medium text-foreground">{isKh ? 'តម្លៃប៉ាន់ស្មាន ($)' : 'Estimated Cost ($ USD)'}</label>
                <Input
                  type="number"
                  step="0.5"
                  placeholder="15.00"
                  value={formEstimatedCost}
                  onChange={e => setFormEstimatedCost(e.target.value)}
                  className="h-9 text-xs rounded-xl font-mono"
                />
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

      {/* MODAL: Assign Handyman & Telegram Dispatch */}
      <Dialog open={!!assignModalTicket} onOpenChange={() => setAssignModalTicket(null)}>
        <DialogContent className="max-w-lg p-6 rounded-3xl bg-card border border-border/80 shadow-2xl">
          {assignModalTicket && (
            <form onSubmit={handleConfirmAssign} className="space-y-4">
              <DialogHeader>
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 rounded-xl bg-primary/10 text-primary font-bold items-center justify-center text-sm font-mono">
                    {(assignModalTicket.room_number || '—').replace(/\D/g, '') || assignModalTicket.room_number}
                  </span>
                  <div>
                    <DialogTitle className="text-base font-bold text-foreground">
                      {isKh ? 'ចាត់ចែងជាងជួសជុល & ផ្ញើ Telegram' : 'Assign Handyman & Dispatch'}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground">
                      {isKh ? `បន្ទប់ ${assignModalTicket.room_number} • ${assignModalTicket.tenant_name || 'អ្នកជួល'}` : `Room ${assignModalTicket.room_number} • ${assignModalTicket.tenant_name || 'Tenant'}`}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              {/* Issue Description Summary */}
              <div className="p-3 rounded-xl bg-muted/30 border border-border/60 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">{isKh ? 'បញ្ហាខូចខាត:' : 'Reported Issue:'}</span>
                  <Badge variant="outline" className="text-micro font-mono uppercase">
                    {assignModalTicket.priority}
                  </Badge>
                </div>
                <p className="font-semibold text-foreground text-xs leading-relaxed">
                  {assignModalTicket.description}
                </p>
              </div>

              {/* Select Preset Technician */}
              <div className="space-y-1.5 text-xs">
                <label className="font-semibold text-foreground block">
                  {isKh ? 'ជ្រើសរើសជាងទទួលបន្ទុក (Handyman Presets)' : 'Select Handyman'}
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {technicians.map(tech => (
                    <div
                      key={tech.id}
                      onClick={() => handleSelectTechPreset(tech.id)}
                      className={cn(
                        "p-2.5 rounded-xl border flex items-center justify-between transition-all cursor-pointer",
                        selectedTechId === tech.id
                          ? "border-primary bg-primary/5 text-foreground shadow-2xs"
                          : "border-border/60 hover:bg-muted/40 text-muted-foreground"
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className={cn(
                          "size-7 rounded-lg flex items-center justify-center font-bold text-xs",
                          selectedTechId === tech.id ? "bg-primary text-primary-foreground" : "bg-muted"
                        )}>
                          <Wrench className="size-3.5" />
                        </span>
                        <div>
                          <div className="font-bold text-xs text-foreground">{tech.name}</div>
                          <div className="text-xs text-muted-foreground">{tech.skill}</div>
                        </div>
                      </div>
                      <div className="font-mono text-xs font-semibold text-primary">{tech.phone}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Handyman Details (Editable) */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'ឈ្មោះជាង' : 'Handyman Name'}</label>
                  <Input
                    required
                    value={assignTechName}
                    onChange={e => setAssignTechName(e.target.value)}
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'លេខទូរស័ព្ទជាង' : 'Phone'}</label>
                  <Input
                    required
                    value={assignTechPhone}
                    onChange={e => setAssignTechPhone(e.target.value)}
                    className="h-9 text-xs rounded-xl font-mono"
                  />
                </div>
              </div>

              {/* Schedule time & estimated cost */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'ពេលវេលាណាត់ជួប' : 'Scheduled Visit'}</label>
                  <Input
                    value={assignScheduledTime}
                    onChange={e => setAssignScheduledTime(e.target.value)}
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'តម្លៃប៉ាន់ស្មាន ($)' : 'Est. Cost ($)'}</label>
                  <Input
                    type="number"
                    step="0.5"
                    value={assignEstimatedCost}
                    onChange={e => setAssignEstimatedCost(e.target.value)}
                    className="h-9 text-xs rounded-xl font-mono"
                  />
                </div>
              </div>

              {/* Telegram Dispatch Button */}
              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-sky-700 dark:text-sky-300">
                    {isKh ? 'ផ្ញើព័ត៌មានការងារទៅជាងតាម Telegram' : 'Forward Details to Handyman'}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {isKh ? 'ចម្លងសារដែលបានរៀបចំស្វ័យប្រវត្តិដើម្បីផ្ញើទៅជាង' : 'Formatted task message with Room & Tenant details'}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopyTelegramDispatch}
                  className="rounded-xl h-9 px-3 text-xs font-semibold border-sky-500/30 text-sky-600 hover:bg-sky-50 cursor-pointer gap-1.5 shrink-0"
                >
                  <Send className="size-3" />
                  {copiedTelegramMsg ? (isKh ? 'បានចម្លង!' : 'Copied!') : (isKh ? 'ចម្លងផ្ញើ Telegram' : 'Copy Message')}
                </Button>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-2 border-t border-border/40">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAssignModalTicket(null)}
                  className="flex-1 h-10 rounded-xl text-xs cursor-pointer"
                >
                  {t.cancel}
                </Button>
                <Button
                  type="submit"
                  disabled={assignSubmitting}
                  className="flex-1 h-10 rounded-xl bg-primary text-primary-foreground font-semibold text-xs cursor-pointer shadow-xs gap-1.5"
                >
                  <Wrench className="size-4" />
                  {assignSubmitting ? (isKh ? 'កំពុងចាត់ចែង...' : 'Assigning...') : (isKh ? 'បញ្ជាក់ការចាត់ចែង' : 'Confirm Assignment')}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL: Complete Maintenance Ticket & Log Actual Expense */}
      <Dialog open={!!completeModalTicket} onOpenChange={() => setCompleteModalTicket(null)}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-card border border-border/80 shadow-2xl">
          {completeModalTicket && (
            <form onSubmit={handleConfirmComplete} className="space-y-4">
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <span className="flex size-9 rounded-xl bg-emerald-500/10 text-emerald-600 font-bold items-center justify-center text-sm">
                    <CheckCircle2 className="size-5" />
                  </span>
                  <div>
                    <DialogTitle className="text-base font-bold">
                      {isKh ? 'បញ្ចប់ការជួសជុល & កត់ត្រាចំណាយ' : 'Resolve Repair & Log Expense'}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground">
                      {isKh ? `បន្ទប់ ${completeModalTicket.room_number}` : `Room ${completeModalTicket.room_number}`} · {completeModalTicket.description.slice(0, 40)}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'ចំណាយជាក់ស្ដែងលើការជួសជុល ($) *' : 'Actual Repair Cost ($ USD) *'}</label>
                  <Input
                    required
                    type="number"
                    step="0.5"
                    placeholder="15.00"
                    value={completeActualCost}
                    onChange={e => setCompleteActualCost(e.target.value)}
                    className="h-9 text-xs rounded-xl font-mono"
                    autoFocus
                  />
                  {completeActualCost && (
                    <div className="text-xs text-muted-foreground font-mono">
                      ≈ {(parseFloat(completeActualCost || '0') * exchangeRate).toLocaleString()} ៛ (អត្រា {exchangeRate.toLocaleString('en-US')})
                    </div>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-muted/40 border border-border/60 flex items-center justify-between">
                  <label className="text-xs font-medium text-foreground cursor-pointer" htmlFor="logExpenseCheck">
                    {isKh ? 'កត់ត្រាចូលតារាងការចំណាយអគារស្វ័យប្រវត្តិ' : 'Automatically log to property expenses'}
                  </label>
                  <input
                    id="logExpenseCheck"
                    type="checkbox"
                    checked={completeLogExpense}
                    onChange={e => setCompleteLogExpense(e.target.checked)}
                    className="size-4 rounded accent-primary cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCompleteModalTicket(null)}
                  className="flex-1 h-10 rounded-xl text-xs cursor-pointer"
                >
                  {t.cancel}
                </Button>
                <Button
                  type="submit"
                  disabled={completeSubmitting}
                  className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs cursor-pointer shadow-xs gap-1.5"
                >
                  <CheckCircle2 className="size-4" />
                  {completeSubmitting ? (isKh ? 'កំពុងដំណើរការ...' : 'Saving...') : (isKh ? 'បញ្ចប់ & រក្សាទុក' : 'Confirm Resolve')}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL: Add New Handyman */}
      <Dialog open={isAddTechOpen} onOpenChange={setIsAddTechOpen}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-card border border-border/80 shadow-2xl">
          <form onSubmit={handleAddTechnician} className="space-y-4">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <span className="flex size-9 rounded-xl bg-primary/10 text-primary font-bold items-center justify-center text-sm">
                  <Users className="size-5" />
                </span>
                <div>
                  <DialogTitle className="text-base font-bold">
                    {isKh ? 'បន្ថែមជាងជួសជុលថ្មី' : 'Add New Handyman'}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground">
                    {isKh ? 'កត់ត្រាព័ត៌មានជាង និងតេឡេក្រាមសម្រាប់ទាក់ទងបន្ទាន់' : 'Add local repair specialist for direct calls and Telegram dispatch'}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'ឈ្មោះជាង *' : 'Name *'}</label>
                  <Input
                    required
                    placeholder={isKh ? 'ឧ. ជាង ដារ៉ា' : 'e.g. Technician Dara'}
                    value={newTechName}
                    onChange={e => setNewTechName(e.target.value)}
                    className="h-9 text-xs rounded-xl"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'លេខទូរស័ព្ទ *' : 'Phone *'}</label>
                  <Input
                    required
                    placeholder="012 345 678"
                    value={newTechPhone}
                    onChange={e => setNewTechPhone(e.target.value)}
                    className="h-9 text-xs rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'Telegram Username' : 'Telegram Handle'}</label>
                  <Input
                    placeholder="dara_repair"
                    value={newTechTelegram}
                    onChange={e => setNewTechTelegram(e.target.value)}
                    className="h-9 text-xs rounded-xl font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'ជំនាញឯកទេស *' : 'Specialty *'}</label>
                  <select
                    value={newTechCategory}
                    onChange={e => setNewTechCategory(e.target.value as 'plumbing' | 'electrical' | 'ac' | 'lock_key' | 'general')}
                    className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                  >
                    <option value="plumbing">{isKh ? 'ជាងទឹក / បន្ទប់ទឹក' : 'Plumbing'}</option>
                    <option value="electrical">{isKh ? 'ជាងភ្លើង & AC' : 'Electrical & AC'}</option>
                    <option value="lock_key">{isKh ? 'ជាងសោរ & បង្អួច' : 'Locksmith'}</option>
                    <option value="general">{isKh ? 'សំណង់ & ជួសជុលទូទៅ' : 'General & Masonry'}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'តម្លៃស្តង់ដារ ($ USD)' : 'Standard Rate ($)'}</label>
                  <Input
                    type="number"
                    step="1"
                    placeholder="15"
                    value={newTechRate}
                    onChange={e => setNewTechRate(e.target.value)}
                    className="h-9 text-xs rounded-xl font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-foreground">{isKh ? 'បទពិសោធន៍ (ឆ្នាំ)' : 'Experience (Years)'}</label>
                  <Input
                    type="number"
                    placeholder="5"
                    value={newTechExperience}
                    onChange={e => setNewTechExperience(e.target.value)}
                    className="h-9 text-xs rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-medium text-foreground">{isKh ? 'ចំណាំ / ទីតាំងជិតៗ' : 'Notes / Location'}</label>
                <textarea
                  rows={2}
                  placeholder={isKh ? 'ឧ. នៅជិតផ្សារទួលគោក មកដល់ក្នុងរង្វង់ ២០ នាទី' : 'e.g. Near Toul Kork market, arrives within 20 mins'}
                  value={newTechNotes}
                  onChange={e => setNewTechNotes(e.target.value)}
                  className="w-full rounded-xl border border-input bg-background p-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddTechOpen(false)}
                className="flex-1 h-10 rounded-xl text-xs cursor-pointer"
              >
                {t.cancel}
              </Button>
              <Button
                type="submit"
                disabled={techSaving}
                className="flex-1 h-10 rounded-xl bg-primary text-primary-foreground font-semibold text-xs cursor-pointer shadow-xs gap-1.5"
              >
                {techSaving ? <Clock className="size-4 animate-pulse" /> : <CheckCircle2 className="size-4" />}
                {techSaving ? (isKh ? 'កំពុងរក្សាទុក...' : 'Saving...') : (isKh ? 'រក្សាទុកជាង' : 'Save Handyman')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>


    </div>
  );
}

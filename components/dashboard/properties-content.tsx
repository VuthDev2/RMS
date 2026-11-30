'use client';

import {
  Search, Filter, Plus, ChevronLeft, Building2, Home, MapPin, ArrowUpRight,
  Droplets, Download, Zap, Gauge, Radio, Loader2, Trash2, Phone, CreditCard, AlertTriangle, QrCode
} from 'lucide-react';
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useModal } from '@/contexts/modal-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { DormitoryFormContent, RoomFormContent, ActionPlaceholderContent } from '@/components/modals/modal-contents';
import { PortalLinksDialog } from '@/components/dashboard/portal-links-dialog';

interface PropertyRow {
  id: string;
  name: string;
  property_type: string | null;
  address: string | null;
  province: string | null;
  khan: string | null;
  sangkat: string | null;
  phone: string | null;
  aba_account_name: string | null;
  aba_account_number: string | null;
  electric_rate_khr: number | null;
  water_rate_khr: number | null;
  garbage_fee_khr: number | null;
  exchange_rate: number | null;
  total_rooms: number;
  occupied_rooms: number;
  monthly_revenue_usd: number;
}

interface RoomRow {
  id: string;
  property_id: string;
  room_number: string;
  floor: number | null;
  price_usd: number | null;
  room_type: string;
  status: string;
  tenant_name: string | null;
  tenant_phone: string | null;
}

function formatAddress(p: PropertyRow) {
  const parts = [p.address, p.sangkat, p.khan, p.province].filter(Boolean);
  return parts.length ? parts.join(', ') : 'Address not set';
}

function statusMeta(status: string) {
  if (status === 'occupied') return { label: 'Occupied', className: 'bg-blue-500 text-white' };
  if (status === 'maintenance') return { label: 'Maintenance', className: 'bg-amber-500 text-white' };
  return { label: 'Vacant', className: 'bg-emerald-500 text-white' };
}

export function PropertiesContent({ tier = 'pro' }: { tier?: string }) {
  const { openModal } = useModal();
  const [activeTab, setActiveTab] = useState<'dormitories' | 'rooms'>('dormitories');
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFloor, setSelectedFloor] = useState<number | null>(null);
  const [qrOpen, setQrOpen] = useState(false);

  const [properties, setProperties] = useState<PropertyRow[]>([]);
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch('/api/properties');
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data?.error || 'Could not load your portfolio.');
        return;
      }
      setProperties(data.properties || []);
      setRooms(data.rooms || []);
    } catch (err) {
      console.error(err);
      setError('Could not reach the server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const refresh = () => load();
    window.addEventListener('property-updated', refresh);
    window.addEventListener('room-updated', refresh);
    return () => {
      window.removeEventListener('property-updated', refresh);
      window.removeEventListener('room-updated', refresh);
    };
  }, [load]);

  const selectedBuilding = useMemo(
    () => properties.find(b => b.id === selectedBuildingId) || null,
    [properties, selectedBuildingId]
  );

  const propertyById = useMemo(() => {
    const map = new Map<string, PropertyRow>();
    properties.forEach(p => map.set(p.id, p));
    return map;
  }, [properties]);

  const filteredRooms = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    let base = activeTab === 'rooms'
      ? rooms
      : selectedBuildingId
        ? rooms.filter(r => r.property_id === selectedBuildingId)
        : [];
    if (term) {
      base = base.filter(r =>
        r.room_number.toLowerCase().includes(term) ||
        (r.tenant_name || '').toLowerCase().includes(term) ||
        (propertyById.get(r.property_id)?.name || '').toLowerCase().includes(term)
      );
    }
    return base;
  }, [activeTab, rooms, selectedBuildingId, searchTerm, propertyById]);

  // Floors are derived from the rooms themselves, so there is no extra table
  // to keep in sync when a room is added, moved or deleted.
  const floors = useMemo(() => {
    const map = new Map<number, { total: number; occupied: number }>();
    filteredRooms.forEach(r => {
      const floor = Number(r.floor) || 1;
      const entry = map.get(floor) || { total: 0, occupied: 0 };
      entry.total += 1;
      if (r.status === 'occupied') entry.occupied += 1;
      map.set(floor, entry);
    });
    return Array.from(map.entries())
      .map(([floor, stats]) => ({ floor, ...stats }))
      .sort((a, b) => a.floor - b.floor);
  }, [filteredRooms]);

  const visibleRooms = useMemo(
    () => (selectedFloor === null ? filteredRooms : filteredRooms.filter(r => (Number(r.floor) || 1) === selectedFloor)),
    [filteredRooms, selectedFloor]
  );

  const portfolioStats = useMemo(() => {
    const totalRooms = rooms.length;
    const occupied = rooms.filter(r => r.status === 'occupied').length;
    const monthlyRent = rooms
      .filter(r => r.status === 'occupied')
      .reduce((sum, r) => sum + (Number(r.price_usd) || 0), 0);
    return { totalRooms, occupied, monthlyRent };
  }, [rooms]);

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-700 pb-10">

      {/* 1. PROFESSIONAL HUB HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-background/50 backdrop-blur-md p-4 rounded-2xl border border-border/40 sticky top-0 z-30">
        <div className="flex items-center gap-4">
          <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center text-white shadow-lg shadow-primary/20">
             <Building2 className="w-5 h-5" />
          </div>
          <div>
             <h1 className="text-xl font-bold tracking-tight text-foreground uppercase">Asset Terminal</h1>
             <div className="text-[10px] font-black text-muted-foreground/60 uppercase tracking-widest flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]" />
                {loading ? 'Syncing portfolio…' : `${properties.length} properties · ${portfolioStats.totalRooms} units`}
             </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex p-1 bg-muted/20 rounded-xl border border-border/20 shadow-inner">
             {['dormitories', 'rooms'].map((tab) => (
               <button
                 key={tab}
                 onClick={() => { setActiveTab(tab as 'dormitories' | 'rooms'); setSelectedBuildingId(null); setSelectedFloor(null); }}
                 className={cn(
                   "px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all",
                   activeTab === tab ? "bg-background text-primary shadow-sm border border-border/40" : "text-muted-foreground hover:text-foreground"
                 )}
               >
                 {tab === 'rooms' ? 'Global Registry' : 'Property Portfolio'}
               </button>
             ))}
          </div>
          <Button
            size="sm"
            className="h-10 rounded-xl bg-primary text-white font-bold gap-2 text-xs uppercase tracking-widest px-5 shadow-xl shadow-primary/20"
            onClick={() => openModal({
              id: 'new-asset',
              title: 'Create New Property',
              component: <DormitoryFormContent />,
              size: 'lg'
            })}
          >
            <Plus className="w-4 h-4" /> New Asset
          </Button>
        </div>
      </div>

      {error && (
        <Card className="p-4 border-rose-200 bg-rose-50 rounded-2xl border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-rose-600">
            <AlertTriangle className="w-4 h-4" /> {error}
          </div>
          <Button size="sm" variant="outline" className="h-8 rounded-lg text-[10px] font-black uppercase" onClick={() => { setLoading(true); load(); }}>
            Retry
          </Button>
        </Card>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-3 py-24 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-[10px] font-black uppercase tracking-widest">Loading portfolio…</span>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {/* VIEW 1: DORMITORIES (Portfolio List) */}
          {activeTab === 'dormitories' && !selectedBuildingId && (
            <motion.div key="portfolio" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
              {properties.length === 0 ? (
                <Card className="p-14 rounded-[2rem] border-border/40 border bg-card text-center space-y-4">
                  <div className="mx-auto w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                    <Building2 className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-lg font-black uppercase tracking-tight">No properties yet</h3>
                    <p className="text-xs text-muted-foreground">Create your first property to start registering units and residents.</p>
                  </div>
                  <Button
                    className="h-11 rounded-xl bg-primary text-white text-[10px] font-black uppercase tracking-widest px-6"
                    onClick={() => openModal({
                      id: 'new-asset',
                      title: 'Create New Property',
                      component: <DormitoryFormContent />,
                      size: 'lg'
                    })}
                  >
                    <Plus className="w-4 h-4 mr-2" /> New Asset
                  </Button>
                </Card>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {properties.map((b) => {
                    const occupancy = b.total_rooms > 0 ? Math.round((b.occupied_rooms / b.total_rooms) * 100) : 0;
                    return (
                      <Card key={b.id} className="group border-border/40 bg-card rounded-[2rem] overflow-hidden hover:shadow-2xl transition-all duration-500 border flex flex-col relative p-0 gap-0">
                        <div className="relative h-28 bg-gradient-to-br from-primary/15 via-primary/5 to-muted shrink-0 overflow-hidden border-b border-border/10 flex items-end p-4">
                          <Badge className="absolute top-4 left-4 bg-white/90 backdrop-blur-md text-primary border-none text-[9px] font-black uppercase tracking-[0.2em] px-3 shadow-sm">
                            {b.property_type || 'Property'}
                          </Badge>
                          <div className="text-[9px] font-black uppercase tracking-[0.25em] text-primary/50">Ref: {b.id.slice(0, 8)}</div>
                        </div>

                        <div className="p-6 flex-1 space-y-6">
                          <div className="space-y-1">
                             <h3 className="text-xl font-black text-foreground tracking-tight leading-none uppercase">{b.name}</h3>
                             <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.1em] flex items-center gap-1.5 mt-1.5">
                                <MapPin className="w-3.5 h-3.5 text-primary shrink-0" /> <span className="truncate">{formatAddress(b)}</span>
                             </p>
                          </div>

                          <div className="flex justify-between gap-2 border-y border-border/5 py-4">
                            <div className="flex-1 flex flex-col items-center gap-1.5 p-2.5 rounded-2xl border bg-muted/5 border-border/40">
                              <Home className="w-4 h-4 text-primary/60" />
                              <span className="text-[8px] font-black uppercase tracking-widest text-muted-foreground/40">Units</span>
                              <span className="text-[11px] font-black font-mono">{b.total_rooms}</span>
                            </div>
                            <div className="flex-1 flex flex-col items-center gap-1.5 p-2.5 rounded-2xl border bg-muted/5 border-border/40">
                              <Building2 className="w-4 h-4 text-blue-500/60" />
                              <span className="text-[8px] font-black uppercase tracking-widest text-muted-foreground/40">Occupied</span>
                              <span className="text-[11px] font-black font-mono">{b.occupied_rooms}</span>
                            </div>
                            <div className="flex-1 flex flex-col items-center gap-1.5 p-2.5 rounded-2xl border bg-muted/5 border-border/40">
                              <Gauge className="w-4 h-4 text-emerald-500/60" />
                              <span className="text-[8px] font-black uppercase tracking-widest text-muted-foreground/40">Rent</span>
                              <span className="text-[11px] font-black font-mono">${Number(b.monthly_revenue_usd || 0).toLocaleString()}</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                              <p className="text-[9px] font-black text-muted-foreground/40 uppercase tracking-widest leading-none mb-1">Occupancy</p>
                              <p className="text-lg font-black text-foreground leading-none">{occupancy}%</p>
                            </div>
                            <Button onClick={() => { setSelectedBuildingId(b.id); setSearchTerm(''); setSelectedFloor(null); }} size="sm" className="rounded-[1.25rem] h-12 px-6 text-[10px] font-black uppercase tracking-[0.2em] bg-primary text-white hover:scale-[1.05] transition-all shadow-lg shadow-primary/20">
                              Manage <ArrowUpRight className="w-4 h-4 ml-2" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* VIEW 2: DORMITORY DEEP-DIVE MANAGEMENT */}
          {activeTab === 'dormitories' && selectedBuilding && (
            <motion.div key="drilldown" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="grid lg:grid-cols-12 gap-6">

              <div className="lg:col-span-9 space-y-6">
                 {/* Contextual Header */}
                 <div className="bg-card/50 p-3 rounded-2xl border border-border/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm backdrop-blur-md">
                    <div className="flex items-center gap-4">
                       <button onClick={() => { setSelectedBuildingId(null); setSelectedFloor(null); }} className="w-10 h-10 rounded-xl bg-muted/20 flex items-center justify-center hover:bg-primary/10 hover:text-primary transition-all group">
                          <ChevronLeft className="w-5 h-5 transition-transform group-hover:-translate-x-1" />
                       </button>
                       <div>
                          <h2 className="text-lg font-black tracking-tight uppercase leading-none">{selectedBuilding.name} Registry</h2>
                          <p className="text-[9px] font-black text-muted-foreground/40 uppercase tracking-widest mt-1.5 flex items-center gap-2">
                             <Radio className="w-3 h-3 text-emerald-500 animate-pulse" /> {selectedBuilding.total_rooms} units · {selectedBuilding.occupied_rooms} occupied
                          </p>
                       </div>
                    </div>
                    <div className="flex gap-2">
                       <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                          <Input placeholder="Filter Unit ID..." className="pl-9 h-10 bg-muted/10 border-border/40 rounded-xl text-xs font-bold w-40" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                       </div>
                       <Button
                         size="sm"
                         variant="outline"
                         className="h-10 rounded-xl px-4 text-[10px] font-black uppercase tracking-widest gap-1.5"
                         onClick={() => setQrOpen(true)}
                       >
                         <QrCode className="w-3.5 h-3.5" /> Tenant QR
                       </Button>
                       <Button
                         size="sm"
                         className="h-10 rounded-xl bg-primary text-white font-black px-4 text-[10px] uppercase tracking-widest"
                         onClick={() => openModal({
                           id: `new-unit-${selectedBuildingId}`,
                           title: `Add Unit — ${selectedBuilding.name}`,
                           component: <RoomFormContent />,
                           size: 'lg'
                         })}
                       >
                         Add Unit
                       </Button>
                    </div>
                 </div>

                 {/* Floor overview — derived from the rooms */}
                 {floors.length > 0 && (
                   <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                     {floors.map(({ floor, total, occupied }) => (
                       <button
                         key={floor}
                         onClick={() => setSelectedFloor(selectedFloor === floor ? null : floor)}
                         className={cn(
                           "p-4 rounded-2xl border text-left transition-all",
                           selectedFloor === floor
                             ? "border-primary bg-primary/5 shadow-lg shadow-primary/10"
                             : "border-border/40 bg-card hover:border-primary/30"
                         )}
                       >
                         <div className="flex items-center justify-between">
                           <span className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/50">
                             Level
                           </span>
                           <Building2 className="w-3.5 h-3.5 text-primary/50" />
                         </div>
                         <p className="text-2xl font-black tracking-tighter leading-none mt-1">{floor}</p>
                         <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-1.5">
                           {occupied}/{total} occupied
                         </p>
                       </button>
                     ))}
                   </div>
                 )}

                 {/* Units Grid for this Building */}
                 {visibleRooms.length === 0 ? (
                   <Card className="p-12 rounded-[2rem] border-border/40 border bg-card text-center space-y-3">
                     <div className="mx-auto w-12 h-12 rounded-2xl bg-muted/30 text-muted-foreground flex items-center justify-center">
                       <Home className="w-6 h-6" />
                     </div>
                     <p className="text-xs font-bold text-muted-foreground">
                       {searchTerm || selectedFloor !== null ? 'No unit matches this filter.' : 'This property has no units registered yet.'}
                     </p>
                   </Card>
                 ) : (
                   <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                      {visibleRooms.map((r) => {
                        const meta = statusMeta(r.status);
                        return (
                          <Card key={r.id} className="p-5 border-border/40 bg-card rounded-[2rem] hover:shadow-2xl transition-all border group relative overflow-hidden">
                             <div className="space-y-5">
                                <div className="flex justify-between items-start">
                                   <div className="space-y-1">
                                      <h4 className="text-xl font-black tracking-tighter text-foreground leading-none">{r.room_number}</h4>
                                      <p className="text-[8px] font-black text-muted-foreground/40 uppercase tracking-widest">Level {r.floor ?? '—'} • {r.room_type}</p>
                                   </div>
                                   <div className={cn("w-2 h-2 rounded-full mt-1", r.status === 'occupied' ? "bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" : r.status === 'maintenance' ? "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]" : "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]")} />
                                </div>
                                <div className="py-3 border-y border-border/10 space-y-3">
                                   <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-tight">
                                      <span className="text-muted-foreground/40 italic">Resident</span>
                                      <span className="text-foreground truncate max-w-[110px]">{r.tenant_name || 'Vacant Unit'}</span>
                                   </div>
                                   <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-tight">
                                      <span className="text-muted-foreground/40 italic">Status</span>
                                      <span className={cn(r.status === 'occupied' ? "text-blue-500" : r.status === 'maintenance' ? "text-amber-500" : "text-emerald-500")}>{meta.label}</span>
                                   </div>
                                </div>
                                <div className="flex items-center justify-between">
                                   <p className="text-sm font-black text-foreground font-mono">${Number(r.price_usd || 0).toFixed(2)}<span className="text-[9px] text-muted-foreground/50 font-normal">/mo</span></p>
                                   <Button
                                     size="sm"
                                     variant="ghost"
                                     className="h-8 rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-primary hover:text-white transition-all"
                                     onClick={() => openModal({
                                       id: `manage-unit-${r.id}`,
                                       title: `Manage Unit: ${r.room_number}`,
                                       component: <RoomFormContent />,
                                       size: 'lg'
                                     })}
                                   >
                                     Manage Unit
                                   </Button>
                                </div>
                             </div>
                          </Card>
                        );
                      })}
                   </div>
                 )}
              </div>

              {/* PROPERTY CONFIGURATION PANEL */}
              <div className="lg:col-span-3 space-y-6">
                 <Card className="p-6 border-border/40 bg-card rounded-[2.5rem] border shadow-xl space-y-6">
                    <div className="space-y-1">
                       <h3 className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/40">Property Configuration</h3>
                       <p className="text-xl font-black tracking-tight leading-none">{selectedBuilding.name}</p>
                    </div>

                    <div className="space-y-3">
                       <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 px-1 border-l-2 border-primary ml-1 pl-3">Utility Rates</p>
                       <div className="grid grid-cols-1 gap-2">
                          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/5 border border-border/40">
                             <div className="flex items-center gap-2">
                                <Zap className="w-3.5 h-3.5 text-amber-500" />
                                <span className="text-[10px] font-black text-foreground/80 uppercase">Electricity</span>
                             </div>
                             <span className="text-[10px] font-mono font-bold">{Number(selectedBuilding.electric_rate_khr || 0).toLocaleString()} ៛</span>
                          </div>
                          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/5 border border-border/40">
                             <div className="flex items-center gap-2">
                                <Droplets className="w-3.5 h-3.5 text-blue-500" />
                                <span className="text-[10px] font-black text-foreground/80 uppercase">Water</span>
                             </div>
                             <span className="text-[10px] font-mono font-bold">{Number(selectedBuilding.water_rate_khr || 0).toLocaleString()} ៛</span>
                          </div>
                          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/5 border border-border/40">
                             <div className="flex items-center gap-2">
                                <Trash2 className="w-3.5 h-3.5 text-emerald-500" />
                                <span className="text-[10px] font-black text-foreground/80 uppercase">Garbage</span>
                             </div>
                             <span className="text-[10px] font-mono font-bold">{Number(selectedBuilding.garbage_fee_khr || 0).toLocaleString()} ៛</span>
                          </div>
                          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/5 border border-border/40">
                             <div className="flex items-center gap-2">
                                <Gauge className="w-3.5 h-3.5 text-primary" />
                                <span className="text-[10px] font-black text-foreground/80 uppercase">FX Rate</span>
                             </div>
                             <span className="text-[10px] font-mono font-bold">{Number(selectedBuilding.exchange_rate || 0).toLocaleString()} ៛/$</span>
                          </div>
                       </div>
                    </div>

                    <div className="space-y-3">
                       <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 px-1 border-l-2 border-primary ml-1 pl-3">Contact & Payout</p>
                       <div className="space-y-2 text-[10px] font-bold text-foreground/70">
                          <p className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-muted-foreground shrink-0" /> <span className="truncate">{formatAddress(selectedBuilding)}</span></p>
                          <p className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-muted-foreground" /> {selectedBuilding.phone || 'No phone set'}</p>
                          <p className="flex items-center gap-2"><CreditCard className="w-3.5 h-3.5 text-muted-foreground" /> {selectedBuilding.aba_account_number || 'No ABA account'}</p>
                       </div>
                    </div>
                 </Card>
              </div>
            </motion.div>
          )}

          {/* GLOBAL REGISTRY (Rooms Tab - Table View) */}
          {activeTab === 'rooms' && (
            <motion.div key="rooms" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-4">
              <Card className="p-2 bg-card/50 backdrop-blur-md rounded-2xl border border-border/40 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
                 <div className="relative flex-1 group w-full max-w-xl ml-2">
                    <Search className="absolute left-0 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-muted-foreground/40" />
                    <Input placeholder="Search master unit registry across all properties..." className="pl-8 h-12 border-none bg-transparent text-sm font-bold focus-visible:ring-0" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                 </div>
                 <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      className="h-12 rounded-xl border-border/40 gap-2 text-[10px] font-black uppercase px-6 tracking-widest"
                      onClick={() => openModal({
                        id: 'property-filter',
                        title: 'Filter Registry',
                        component: <ActionPlaceholderContent action="Configure property filters" />,
                        size: 'md'
                      })}
                    >
                      <Filter className="w-4 h-4" /> Filter
                    </Button>
                    <Button
                      variant="outline"
                      className="h-12 rounded-xl border-border/40 gap-2 text-[10px] font-black uppercase px-6 tracking-widest"
                      onClick={() => openModal({
                        id: 'property-export',
                        title: 'Export Property Registry',
                        component: <ActionPlaceholderContent action="Export property registry" detail="Export modal is ready; connect this action to CSV/PDF endpoint." />,
                        size: 'md'
                      })}
                    >
                      <Download className="w-4 h-4" /> Export
                    </Button>
                 </div>
              </Card>

              <Card className="border-border/40 bg-card rounded-[2rem] border overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-muted/10 border-b border-border/10">
                      <tr>
                        <th className="p-5 pl-8 text-[10px] font-black uppercase text-muted-foreground/40 tracking-[0.2em]">Unit Identity</th>
                        <th className="p-5 text-[10px] font-black uppercase text-muted-foreground/40 tracking-[0.2em]">Parent Asset</th>
                        <th className="p-5 text-[10px] font-black uppercase text-muted-foreground/40 tracking-[0.2em] text-center">Status</th>
                        <th className="p-5 text-[10px] font-black uppercase text-muted-foreground/40 tracking-[0.2em]">Occupant</th>
                        <th className="p-5 pr-8 text-[10px] font-black uppercase text-muted-foreground/40 tracking-[0.2em] text-right">Value</th>
                        <th className="p-5" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/5">
                      {filteredRooms.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-12 text-center text-xs font-bold text-muted-foreground">
                            {rooms.length === 0 ? 'No units registered yet. Add a property, then add units.' : 'No unit matches this search.'}
                          </td>
                        </tr>
                      ) : (
                        filteredRooms.map((r) => {
                          const meta = statusMeta(r.status);
                          return (
                            <tr key={r.id} className="group hover:bg-muted/5 transition-all h-16 cursor-pointer">
                              <td className="p-5 pl-8">
                                <div className="flex items-center gap-4">
                                  <div className="w-10 h-10 rounded-xl bg-primary/5 flex items-center justify-center text-primary border border-primary/10 group-hover:scale-110 transition-transform">
                                    <Home className="w-5 h-5" />
                                  </div>
                                  <div className="space-y-0.5">
                                    <p className="text-sm font-black text-foreground tracking-tight uppercase">{r.room_number}</p>
                                    <p className="text-[9px] font-bold text-muted-foreground/40 uppercase tracking-widest">{r.room_type} • LVL {r.floor ?? '—'}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="p-5 text-[11px] font-black text-foreground/60 uppercase tracking-widest">{propertyById.get(r.property_id)?.name || '—'}</td>
                              <td className="p-5">
                                <div className="flex justify-center">
                                   <Badge className={cn("text-[8px] font-black uppercase px-3 py-1 rounded-full border-none shadow-sm", meta.className)}>{meta.label}</Badge>
                                </div>
                              </td>
                              <td className="p-5 text-[11px] font-black text-foreground/60 uppercase tracking-tight">{r.tenant_name || 'Unassigned'}</td>
                              <td className="p-5 pr-8 text-right text-sm font-black text-foreground tracking-tighter font-mono">${Number(r.price_usd || 0).toFixed(2)}</td>
                              <td className="p-5 text-right">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-9 w-9 rounded-xl opacity-0 group-hover:opacity-100 transition-all hover:bg-primary hover:text-white"
                                  onClick={() => openModal({
                                    id: `open-room-${r.id}`,
                                    title: `Open Unit: ${r.room_number}`,
                                    component: <RoomFormContent />,
                                    size: 'lg'
                                  })}
                                >
                                  <ArrowUpRight className="w-5 h-5" />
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
            </motion.div>
          )}
        </AnimatePresence>
      )}

      <PortalLinksDialog
        open={qrOpen}
        onOpenChange={setQrOpen}
        propertyId={selectedBuildingId}
        propertyName={selectedBuilding?.name}
      />
    </div>
  );
}

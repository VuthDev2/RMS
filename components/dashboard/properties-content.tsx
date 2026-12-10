'use client';

import {
  Search, Plus, ChevronLeft, Building2, Home, MapPin, ArrowUpRight,
  Droplets, Zap, Gauge, Loader2, Trash2, Phone, CreditCard, AlertTriangle, QrCode
} from 'lucide-react';
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useModal } from '@/contexts/modal-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { DormitoryFormContent, RoomFormContent } from '@/components/modals/modal-contents';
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
  if (status === 'occupied') {
    return { label: 'Occupied', className: 'bg-primary/10 text-primary border-primary/20' };
  }
  if (status === 'maintenance') {
    return { label: 'Maintenance', className: 'bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-400' };
  }
  return { label: 'Vacant', className: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400' };
}

export function PropertiesContent({ tier: _tier = 'pro' }: { tier?: string }) {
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

  const load = useCallback(() => {
    return fetch('/api/properties')
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok || !data.success) {
          setError(data?.error || 'Could not load your properties.');
          return;
        }
        setProperties(data.properties || []);
        setRooms(data.rooms || []);
      })
      .catch((err) => {
        console.error(err);
        setError('Could not reach the server.');
      })
      .finally(() => setLoading(false));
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
    () => properties.find((b) => b.id === selectedBuildingId) || null,
    [properties, selectedBuildingId]
  );

  const propertyById = useMemo(() => {
    const map = new Map<string, PropertyRow>();
    properties.forEach((p) => map.set(p.id, p));
    return map;
  }, [properties]);

  const filteredRooms = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    let base = activeTab === 'rooms'
      ? rooms
      : selectedBuildingId
        ? rooms.filter((r) => r.property_id === selectedBuildingId)
        : [];
    if (term) {
      base = base.filter((r) =>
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
    filteredRooms.forEach((r) => {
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
    () => (selectedFloor === null ? filteredRooms : filteredRooms.filter((r) => (Number(r.floor) || 1) === selectedFloor)),
    [filteredRooms, selectedFloor]
  );

  const portfolioStats = useMemo(() => {
    const totalRooms = rooms.length;
    const occupied = rooms.filter((r) => r.status === 'occupied').length;
    const monthlyRent = rooms
      .filter((r) => r.status === 'occupied')
      .reduce((sum, r) => sum + (Number(r.price_usd) || 0), 0);
    return { totalRooms, occupied, monthlyRent };
  }, [rooms]);

  return (
    <div className="w-full space-y-5 pb-10">

      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Properties</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {loading
              ? 'Loading properties…'
              : `${properties.length} ${properties.length === 1 ? 'property' : 'properties'} · ${portfolioStats.totalRooms} rooms · ${portfolioStats.occupied} occupied`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-border bg-muted/40 p-0.5">
            {(['dormitories', 'rooms'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => { setActiveTab(tab); setSelectedBuildingId(null); setSelectedFloor(null); }}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  activeTab === tab
                    ? 'bg-background text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {tab === 'rooms' ? 'All rooms' : 'Properties'}
              </button>
            ))}
          </div>
          <Button
            size="sm"
            className="h-9 gap-1.5 rounded-lg px-3.5 text-sm font-semibold"
            onClick={() => openModal({
              id: 'new-property',
              title: 'Add property',
              component: <DormitoryFormContent />,
              size: 'lg'
            })}
          >
            <Plus className="size-4" /> Add property
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3.5">
          <p className="flex items-center gap-2 text-sm text-destructive">
            <AlertTriangle className="size-4 shrink-0" /> {error}
          </p>
          <Button size="sm" variant="outline" className="h-8 rounded-lg text-xs" onClick={() => { setLoading(true); load(); }}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2.5 py-20 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Loading properties…
        </div>
      ) : (
        <>
          {/* Property list */}
          {activeTab === 'dormitories' && !selectedBuildingId && (
            properties.length === 0 ? (
              <Card className="space-y-4 p-12 text-center">
                <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <Building2 className="size-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-foreground">No properties yet</h2>
                  <p className="text-sm text-muted-foreground">
                    Add your first property to start registering rooms and tenants.
                  </p>
                </div>
                <Button
                  className="h-9 gap-1.5 rounded-lg px-4 text-sm font-semibold"
                  onClick={() => openModal({
                    id: 'new-property',
                    title: 'Add property',
                    component: <DormitoryFormContent />,
                    size: 'lg'
                  })}
                >
                  <Plus className="size-4" /> Add property
                </Button>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {properties.map((b) => {
                  const occupancy = b.total_rooms > 0 ? Math.round((b.occupied_rooms / b.total_rooms) * 100) : 0;
                  return (
                    <Card key={b.id} className="flex flex-col overflow-hidden p-0">
                      <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
                        <div className="min-w-0">
                          <h2 className="truncate text-base font-semibold text-foreground">{b.name}</h2>
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <MapPin className="size-3.5 shrink-0" />
                            <span className="truncate">{formatAddress(b)}</span>
                          </p>
                        </div>
                        <Badge variant="outline" className="shrink-0 text-xs font-medium">
                          {b.property_type || 'Property'}
                        </Badge>
                      </div>

                      <div className="grid flex-1 grid-cols-3 divide-x divide-border border-b border-border">
                        <div className="px-4 py-3">
                          <p className="text-xs text-muted-foreground">Rooms</p>
                          <p className="mt-0.5 text-sm font-semibold text-foreground">{b.total_rooms}</p>
                        </div>
                        <div className="px-4 py-3">
                          <p className="text-xs text-muted-foreground">Occupied</p>
                          <p className="mt-0.5 text-sm font-semibold text-foreground">{b.occupied_rooms}</p>
                        </div>
                        <div className="px-4 py-3">
                          <p className="text-xs text-muted-foreground">Monthly rent</p>
                          <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                            ${Number(b.monthly_revenue_usd || 0).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 px-5 py-4">
                        <div>
                          <p className="text-xs text-muted-foreground">Occupancy</p>
                          <p className="text-sm font-semibold text-foreground">{occupancy}%</p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 rounded-lg px-3.5 text-sm font-medium"
                          onClick={() => { setSelectedBuildingId(b.id); setSearchTerm(''); setSelectedFloor(null); }}
                        >
                          Manage
                          <ArrowUpRight className="ml-1.5 size-4" />
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )
          )}

          {/* Property detail */}
          {activeTab === 'dormitories' && selectedBuilding && (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-9">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-9 rounded-lg"
                      aria-label="Back to properties"
                      onClick={() => { setSelectedBuildingId(null); setSelectedFloor(null); }}
                    >
                      <ChevronLeft className="size-4" />
                    </Button>
                    <div>
                      <h2 className="text-base font-semibold text-foreground">{selectedBuilding.name}</h2>
                      <p className="text-xs text-muted-foreground">
                        {selectedBuilding.total_rooms} rooms · {selectedBuilding.occupied_rooms} occupied
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        placeholder="Search rooms"
                        className="h-9 w-44 rounded-lg pl-8 text-sm"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 gap-1.5 rounded-lg px-3.5 text-sm font-medium"
                      onClick={() => setQrOpen(true)}
                    >
                      <QrCode className="size-4" /> Tenant QR
                    </Button>
                    <Button
                      size="sm"
                      className="h-9 rounded-lg px-3.5 text-sm font-semibold"
                      onClick={() => openModal({
                        id: `new-room-${selectedBuildingId}`,
                        title: `Add room — ${selectedBuilding.name}`,
                        component: <RoomFormContent />,
                        size: 'lg'
                      })}
                    >
                      Add room
                    </Button>
                  </div>
                </div>

                {floors.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {floors.map(({ floor, total, occupied }) => (
                      <button
                        key={floor}
                        type="button"
                        onClick={() => setSelectedFloor(selectedFloor === floor ? null : floor)}
                        className={cn(
                          'rounded-xl border p-3 text-left transition-colors',
                          selectedFloor === floor
                            ? 'border-primary bg-primary/5'
                            : 'border-border bg-card hover:border-primary/40'
                        )}
                      >
                        <p className="text-xs text-muted-foreground">Floor</p>
                        <p className="mt-0.5 text-lg font-semibold leading-none text-foreground">{floor}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{occupied}/{total} occupied</p>
                      </button>
                    ))}
                  </div>
                )}

                {visibleRooms.length === 0 ? (
                  <Card className="space-y-2 p-10 text-center">
                    <Home className="mx-auto size-5 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      {searchTerm || selectedFloor !== null
                        ? 'No room matches this filter.'
                        : 'This property has no rooms yet.'}
                    </p>
                  </Card>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {visibleRooms.map((r) => {
                      const meta = statusMeta(r.status);
                      return (
                        <Card key={r.id} className="p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <h3 className="text-base font-semibold text-foreground">Room {r.room_number}</h3>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                Floor {r.floor ?? '—'} · {r.room_type}
                              </p>
                            </div>
                            <Badge variant="outline" className={cn('shrink-0 text-xs font-medium', meta.className)}>
                              {meta.label}
                            </Badge>
                          </div>

                          <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
                            <div className="flex items-center justify-between gap-3">
                              <dt className="text-muted-foreground">Tenant</dt>
                              <dd className="truncate font-medium text-foreground">{r.tenant_name || 'None'}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                              <dt className="text-muted-foreground">Rent</dt>
                              <dd className="font-mono font-medium text-foreground">
                                ${Number(r.price_usd || 0).toFixed(2)}
                                <span className="text-xs font-normal text-muted-foreground">/mo</span>
                              </dd>
                            </div>
                          </dl>

                          <Button
                            size="sm"
                            variant="outline"
                            className="mt-3 h-8 w-full rounded-lg text-xs font-medium"
                            onClick={() => openModal({
                              id: `manage-room-${r.id}`,
                              title: `Manage room ${r.room_number}`,
                              component: <RoomFormContent />,
                              size: 'lg'
                            })}
                          >
                            Manage room
                          </Button>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Property details */}
              <div className="lg:col-span-3">
                <Card className="space-y-5 p-5">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Property details</h3>
                    <p className="text-xs text-muted-foreground">{selectedBuilding.name}</p>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-medium text-muted-foreground">Utility rates</h4>
                    <dl className="space-y-1.5">
                      {[
                        { icon: Zap, label: 'Electricity', value: `${Number(selectedBuilding.electric_rate_khr || 0).toLocaleString()} ៛` },
                        { icon: Droplets, label: 'Water', value: `${Number(selectedBuilding.water_rate_khr || 0).toLocaleString()} ៛` },
                        { icon: Trash2, label: 'Garbage', value: `${Number(selectedBuilding.garbage_fee_khr || 0).toLocaleString()} ៛` },
                        { icon: Gauge, label: 'Exchange rate', value: `${Number(selectedBuilding.exchange_rate || 0).toLocaleString()} ៛/$` },
                      ].map(({ icon: Icon, label, value }) => (
                        <div key={label} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
                          <dt className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Icon className="size-3.5" /> {label}
                          </dt>
                          <dd className="font-mono text-xs font-medium text-foreground">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  <div className="space-y-2 border-t border-border pt-4">
                    <h4 className="text-xs font-medium text-muted-foreground">Contact & payout</h4>
                    <dl className="space-y-2 text-xs">
                      <div className="flex items-start gap-2">
                        <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                        <dd className="text-foreground">{formatAddress(selectedBuilding)}</dd>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="size-3.5 shrink-0 text-muted-foreground" />
                        <dd className="text-foreground">{selectedBuilding.phone || 'No phone set'}</dd>
                      </div>
                      <div className="flex items-center gap-2">
                        <CreditCard className="size-3.5 shrink-0 text-muted-foreground" />
                        <dd className="font-mono text-foreground">{selectedBuilding.aba_account_number || 'No ABA account'}</dd>
                      </div>
                    </dl>
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* All rooms */}
          {activeTab === 'rooms' && (
            <div className="space-y-3">
              <div className="relative max-w-sm">
                <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search all rooms"
                  className="h-9 rounded-lg pl-8 text-sm"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <Card className="overflow-hidden p-0">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead className="border-b border-border bg-muted/40">
                      <tr>
                        <th className="px-5 py-3 text-xs font-medium text-muted-foreground">Room</th>
                        <th className="px-5 py-3 text-xs font-medium text-muted-foreground">Property</th>
                        <th className="px-5 py-3 text-center text-xs font-medium text-muted-foreground">Status</th>
                        <th className="px-5 py-3 text-xs font-medium text-muted-foreground">Tenant</th>
                        <th className="px-5 py-3 text-right text-xs font-medium text-muted-foreground">Rent</th>
                        <th className="w-12 px-5 py-3" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredRooms.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-5 py-10 text-center text-sm text-muted-foreground">
                            {rooms.length === 0
                              ? 'No rooms yet. Add a property, then add rooms to it.'
                              : 'No room matches this search.'}
                          </td>
                        </tr>
                      ) : (
                        filteredRooms.map((r) => {
                          const meta = statusMeta(r.status);
                          return (
                            <tr key={r.id} className="hover:bg-muted/30">
                              <td className="px-5 py-3">
                                <p className="text-sm font-medium text-foreground">Room {r.room_number}</p>
                                <p className="text-xs text-muted-foreground">{r.room_type} · Floor {r.floor ?? '—'}</p>
                              </td>
                              <td className="px-5 py-3 text-sm text-muted-foreground">
                                {propertyById.get(r.property_id)?.name || '—'}
                              </td>
                              <td className="px-5 py-3 text-center">
                                <Badge variant="outline" className={cn('text-xs font-medium', meta.className)}>
                                  {meta.label}
                                </Badge>
                              </td>
                              <td className="px-5 py-3 text-sm text-foreground">{r.tenant_name || 'None'}</td>
                              <td className="px-5 py-3 text-right font-mono text-sm text-foreground">
                                ${Number(r.price_usd || 0).toFixed(2)}
                              </td>
                              <td className="px-5 py-3 text-right">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-8 rounded-lg text-muted-foreground hover:text-foreground"
                                  aria-label={`Open room ${r.room_number}`}
                                  onClick={() => openModal({
                                    id: `open-room-${r.id}`,
                                    title: `Open room ${r.room_number}`,
                                    component: <RoomFormContent />,
                                    size: 'lg'
                                  })}
                                >
                                  <ArrowUpRight className="size-4" />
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
            </div>
          )}
        </>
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

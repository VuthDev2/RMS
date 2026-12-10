'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Building2, Home, Users, Zap, Wrench, Wallet, Receipt, FileText, Settings, CornerDownLeft, X, Moon, Sun, Languages } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/contexts/language-context';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role?: string;
}

interface PaletteRoom {
  id: string;
  room_number: string;
  price_usd: number | string | null;
  tenant_name: string | null;
}

interface PaletteTenant {
  id: string;
  full_name: string;
  phone: string | null;
  room_number?: string | null;
}

interface CommandItem {
  id: string;
  titleKh: string;
  titleEn: string;
  subtitleKh?: string;
  subtitleEn?: string;
  category: 'pages' | 'rooms' | 'tenants' | 'actions';
  icon: React.ElementType;
  badge?: string;
  badgeColor?: string;
  action: () => void;
  keywords?: string[];
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const { language, toggleLanguage } = useLanguage();
  const { theme, setTheme } = useTheme();
  const isKh = language === 'kh';
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [liveRooms, setLiveRooms] = useState<PaletteRoom[]>([]);
  const [liveTenants, setLiveTenants] = useState<PaletteTenant[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const base = '/dashboard';

  // Reset the search whenever the palette opens, adjusting state during render
  // (the React-endorsed alternative to a setState effect) and then focus it.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }

  // Focus input when opened
  useEffect(() => {
    if (!open) return;
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 50);
    return () => clearTimeout(focusTimer);
  }, [open]);

  // Real rooms and tenants, loaded when the palette opens.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    Promise.all([
      fetch('/api/rooms').then((res) => (res.ok ? res.json() : null)).catch(() => null),
      fetch('/api/residents').then((res) => (res.ok ? res.json() : null)).catch(() => null),
    ]).then(([roomsData, tenantsData]) => {
      if (cancelled) return;
      if (roomsData?.success) setLiveRooms(roomsData.rooms || []);
      if (tenantsData?.success) setLiveTenants(tenantsData.tenants || []);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const liveItems: CommandItem[] = useMemo(() => {
    const roomItems: CommandItem[] = liveRooms.map((room) => {
      const number = String(room.room_number || '').replace(/^Room\s*/i, '');
      const rent = Number(room.price_usd ?? 0);
      return {
        id: `room-${room.id}`,
        titleKh: `បន្ទប់ ${number}`,
        titleEn: `Room ${number}`,
        subtitleKh: room.tenant_name ? `អ្នកជួល: ${room.tenant_name} · $${rent.toFixed(0)}/ខែ` : 'បន្ទប់ទំនេរ',
        subtitleEn: room.tenant_name ? `Tenant: ${room.tenant_name} · $${rent.toFixed(0)}/mo` : 'Vacant room',
        category: 'rooms',
        icon: Building2,
        badge: `$${rent.toFixed(0)}`,
        badgeColor: room.tenant_name ? 'emerald' : 'rose',
        action: () => { router.push(`${base}/rooms`); onOpenChange(false); },
        keywords: [number, room.tenant_name || '', `room ${number}`, `បន្ទប់ ${number}`].filter(Boolean),
      };
    });

    const tenantItems: CommandItem[] = liveTenants.map((tenant) => {
      const number = tenant.room_number ? String(tenant.room_number).replace(/^Room\s*/i, '') : null;
      return {
        id: `tenant-${tenant.id}`,
        titleKh: tenant.full_name || 'អ្នកជួល',
        titleEn: number ? `${tenant.full_name} · Room ${number}` : tenant.full_name,
        subtitleKh: tenant.phone || '',
        subtitleEn: tenant.phone || '',
        category: 'tenants',
        icon: Users,
        badge: tenant.phone || undefined,
        action: () => { router.push(`${base}/residents`); onOpenChange(false); },
        keywords: [tenant.full_name || '', tenant.phone || '', number || ''].filter(Boolean),
      };
    });

    return [...roomItems, ...tenantItems];
  }, [liveRooms, liveTenants, base, onOpenChange, router]);

  // Global Items Registry
  const items: CommandItem[] = useMemo(() => [
    // 1. Pages Navigation
    {
      id: 'nav-dash',
      titleKh: 'ផ្ទាំងគ្រប់គ្រង (Dashboard)',
      titleEn: 'Dashboard Overview',
      subtitleKh: 'ទិដ្ឋភាពទូទៅនៃផ្ទះជួល ចំណូល និងស្ថិតិបន្ទប់',
      subtitleEn: 'Property occupancy, revenue overview and KPIs',
      category: 'pages',
      icon: Home,
      action: () => { router.push(base); onOpenChange(false); },
      keywords: ['dashboard', 'home', 'overview', 'ទិដ្ឋភាព', 'ផ្ទាំងគ្រប់គ្រង']
    },
    {
      id: 'nav-rooms',
      titleKh: 'បន្ទប់ជួល (Rooms Management)',
      titleEn: 'Rooms Management',
      subtitleKh: 'បញ្ជីបន្ទប់ ស្ថានភាពស្នាក់នៅ និងតម្លៃជួលប្រចាំខែ',
      subtitleEn: 'Room cards, occupancy status and monthly pricing',
      category: 'pages',
      icon: Building2,
      badge: liveRooms.length ? `${liveRooms.length}` : undefined,
      action: () => { router.push(`${base}/rooms`); onOpenChange(false); },
      keywords: ['room', 'rooms', 'បន្ទប់', 'បន្ទប់ជួល']
    },
    {
      id: 'nav-meters',
      titleKh: 'កុងទ័រភ្លើង-ទឹក (Utilities & Meters)',
      titleEn: 'Utilities & Meter Readings',
      subtitleKh: 'កត់ត្រាលេខកុងទ័រ គណនាថ្លៃភ្លើង-ទឹក និងចេញវិក្កយបត្រ',
      subtitleEn: 'Record kWh & m3 meter readings and compute bills',
      category: 'pages',
      icon: Zap,

      action: () => { router.push(`${base}/meters`); onOpenChange(false); },
      keywords: ['meter', 'electricity', 'water', 'កុងទ័រ', 'ភ្លើង', 'ទឹក', 'edc', 'ppwsa']
    },
    {
      id: 'nav-residents',
      titleKh: 'បញ្ជីអ្នកជួល (Tenants & Leases)',
      titleEn: 'Tenants & Lease Agreements',
      subtitleKh: 'ព័ត៌មានអ្នកជួល លេខទូរស័ព្ទ អត្តសញ្ញាណប័ណ្ណ និងកិច្ចសន្យា',
      subtitleEn: 'Tenant profiles, emergency contacts and leases',
      category: 'pages',
      icon: Users,
      badge: liveTenants.length ? `${liveTenants.length}` : undefined,
      action: () => { router.push(`${base}/residents`); onOpenChange(false); },
      keywords: ['tenant', 'residents', 'lease', 'អ្នកជួល', 'កិច្ចសន្យា']
    },
    {
      id: 'nav-payments',
      titleKh: 'ការទូទាត់ & វិក្កយបត្រ (Payments & KHQR)',
      titleEn: 'Payments & ABA KHQR Invoices',
      subtitleKh: 'តាមដានការបង់ប្រាក់ ផ្ទៀងផ្ទាត់ ABA និងចេញបង្កាន់ដៃ',
      subtitleEn: 'Track invoices, verify ABA transfers and receipts',
      category: 'pages',
      icon: Wallet,
      badge: 'ABA KHQR',
      badgeColor: 'emerald',
      action: () => { router.push(`${base}/payments`); onOpenChange(false); },
      keywords: ['payment', 'invoice', 'khqr', 'aba', 'ការទូទាត់', 'វិក្កយបត្រ', 'លុយ']
    },
    {
      id: 'nav-expenses',
      titleKh: 'ការចំណាយ & លំហូរសាច់ប្រាក់ (Expenses)',
      titleEn: 'Expense Tracking & Cash Flow',
      subtitleKh: 'កត់ត្រាថ្លៃភ្លើង-ទឹកមេ ការជួសជុល និងសម្ភារៈ',
      subtitleEn: 'Master utility bills, maintenance and net cash flow',
      category: 'pages',
      icon: Receipt,
      action: () => { router.push(`${base}/expenses`); onOpenChange(false); },
      keywords: ['expense', 'cost', 'ចំណាយ', 'ថ្លៃជួសជុល']
    },
    {
      id: 'nav-maintenance',
      titleKh: 'ការជួសជុល & ថែទាំ (Maintenance)',
      titleEn: 'Maintenance & Repairs',
      subtitleKh: 'តាមដានសំណើជួសជុល និងចំណាយជាក់ស្តែង',
      subtitleEn: 'Repair tickets, technician status and costs',
      category: 'pages',
      icon: Wrench,
      action: () => { router.push(`${base}/maintenance`); onOpenChange(false); },
      keywords: ['repair', 'maintenance', 'fix', 'ជួសជុល', 'ថែទាំ']
    },
    {
      id: 'nav-reports',
      titleKh: 'របាយការណ៍ហិរញ្ញវត្ថុ (Financial Reports)',
      titleEn: 'Financial & Occupancy Reports',
      subtitleKh: 'របាយការណ៍ចំណូលប្រចាំខែ ប្រចាំឆ្នាំ និងអត្រាស្នាក់នៅ',
      subtitleEn: 'Monthly revenue, occupancy analytics and statements',
      category: 'pages',
      icon: FileText,
      action: () => { router.push(`${base}/reports`); onOpenChange(false); },
      keywords: ['report', 'analytics', 'statement', 'របាយការណ៍']
    },
    {
      id: 'nav-settings',
      titleKh: 'ការកំណត់ប្រព័ន្ធ (System Settings)',
      titleEn: 'System Settings & ABA Account',
      subtitleKh: 'ព័ត៌មានផ្ទះជួល អត្រាតម្លៃភ្លើង-ទឹក និងគណនី ABA KHQR',
      subtitleEn: 'Property profile, utility tariffs and Bakong KHQR',
      category: 'pages',
      icon: Settings,
      action: () => { router.push(`${base}/settings`); onOpenChange(false); },
      keywords: ['setting', 'settings', 'config', 'profile', 'aba', 'ការកំណត់', 'អត្រា']
    },

    // Real rooms and tenants
    ...liveItems,

    // 4. Quick Actions
    {
      id: 'action-meters',
      titleKh: 'កត់ត្រាកុងទ័រភ្លើង-ទឹកថ្មី',
      titleEn: 'Record Monthly Meters',
      subtitleKh: 'បញ្ចូលលេខកុងទ័រភ្លើង និងទឹកខែនេះ',
      subtitleEn: 'Enter electricity and water meter readings',
      category: 'actions',
      icon: Zap,
      action: () => { router.push(`${base}/meters`); onOpenChange(false); },
      keywords: ['meter', 'record', 'កត់ត្រា', 'កុងទ័រ']
    },
    {
      id: 'action-theme',
      titleKh: isKh ? 'ប្តូរពន្លឺ / ងងឹត (Toggle Theme)' : 'Toggle Dark / Light Theme',
      titleEn: 'Toggle Dark / Light Theme',
      subtitleKh: isKh ? 'ប្តូរស្បែកអេក្រង់តាមចំណូលចិត្ត' : 'Switch appearance between light and dark',
      category: 'actions',
      icon: theme === 'dark' ? Sun : Moon,
      action: () => { setTheme(theme === 'dark' ? 'light' : 'dark'); onOpenChange(false); },
      keywords: ['theme', 'dark', 'light', 'ពន្លឺ', 'ងងឹត']
    },
    {
      id: 'action-lang',
      titleKh: isKh ? 'ប្តូរភាសា (Switch to English)' : 'Switch to Khmer (ប្តូរភាសាខ្មែរ)',
      titleEn: isKh ? 'Switch to English' : 'Switch to Khmer',
      subtitleKh: isKh ? 'ផ្លាស់ប្តូរភាសាបង្ហាញក្នុងកម្មវិធី' : 'Change display language',
      category: 'actions',
      icon: Languages,
      action: () => { toggleLanguage(); onOpenChange(false); },
      keywords: ['language', 'khmer', 'english', 'ភាសា', 'ខ្មែរ']
    }
  ], [base, isKh, liveItems, liveRooms.length, liveTenants.length, onOpenChange, router, setTheme, theme, toggleLanguage]);

  // Filtering
  const filteredItems = useMemo(() => {
    if (!query.trim()) return items;
    const q = query.toLowerCase().trim();
    return items.filter(item => {
      const matchKh = item.titleKh.toLowerCase().includes(q) || (item.subtitleKh && item.subtitleKh.toLowerCase().includes(q));
      const matchEn = item.titleEn.toLowerCase().includes(q) || (item.subtitleEn && item.subtitleEn.toLowerCase().includes(q));
      const matchKeywords = item.keywords?.some(k => k.toLowerCase().includes(q));
      return matchKh || matchEn || matchKeywords;
    });
  }, [items, query]);

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % Math.max(1, filteredItems.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + filteredItems.length) % Math.max(1, filteredItems.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        filteredItems[selectedIndex].action();
      }
    }
  };

  const categories = [
    { key: 'pages', labelKh: 'ទំព័រប្រព័ន្ធ', labelEn: 'Pages' },
    { key: 'rooms', labelKh: 'បន្ទប់ជួល', labelEn: 'Rooms' },
    { key: 'tenants', labelKh: 'អ្នកជួល', labelEn: 'Tenants' },
    { key: 'actions', labelKh: 'សកម្មភាពរហ័ស', labelEn: 'Quick Actions' },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent 
        aria-describedby={undefined}
        className="p-0 max-w-2xl bg-card border border-border shadow-2xl rounded-2xl overflow-hidden gap-0 top-[20%] translate-y-0"
      >
        <DialogTitle className="sr-only">
          {isKh ? 'ស្វែងរកទូទាំងប្រព័ន្ធ (Command Palette)' : 'Command Palette'}
        </DialogTitle>

        {/* Search Header Input */}
        <div className="flex items-center px-4 h-14 border-b border-border bg-background/50">
          <Search className="size-5 text-muted-foreground shrink-0 mr-3" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder={isKh ? 'វាយស្វែងរកបន្ទប់, ឈ្មោះអ្នកជួល, លេខទូរស័ព្ទ, ឬទំព័រ...' : 'Search rooms, tenants, phone, or pages...'}
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none font-medium h-full"
          />
          {query ? (
            <button
              onClick={() => {
                setQuery('');
                setSelectedIndex(0);
              }}
              className="size-6 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer mr-1.5"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
          <Badge variant="outline" className="text-xs font-mono px-1.5 py-0.5 text-muted-foreground hidden sm:inline-flex">
            ESC
          </Badge>
        </div>

        {/* Results List */}
        <div className="max-h-[380px] overflow-y-auto p-2 space-y-3">
          {filteredItems.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <Search className="size-8 text-muted-foreground/40 mx-auto" />
              <p className="text-sm font-semibold text-foreground">
                {isKh ? 'រកមិនឃើញទិន្នន័យដែលផ្គូផ្គងទេ' : 'No matching results found'}
              </p>
              <p className="text-xs text-muted-foreground">
                {isKh ? 'សូមវាយលេខបន្ទប់ ឈ្មោះអ្នកជួល ឬឈ្មោះទំព័រ' : 'Try a room number, a tenant name, or a page name'}
              </p>
            </div>
          ) : (
            categories.map(cat => {
              const catItems = filteredItems.filter(item => item.category === cat.key);
              if (catItems.length === 0) return null;

              return (
                <div key={cat.key} className="space-y-1">
                  <div className="px-2.5 py-1 text-micro font-bold uppercase tracking-wider text-muted-foreground/70">
                    {isKh ? cat.labelKh : cat.labelEn}
                  </div>
                  {catItems.map((item) => {
                    const globalIdx = filteredItems.indexOf(item);
                    const isSelected = globalIdx === selectedIndex;
                    const Icon = item.icon;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={item.action}
                        onMouseEnter={() => setSelectedIndex(globalIdx)}
                        className={cn(
                          "w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer group",
                          isSelected 
                            ? "bg-primary text-primary-foreground" 
                            : "hover:bg-muted text-foreground"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={cn(
                            "size-8 rounded-lg flex items-center justify-center shrink-0 transition-colors",
                            isSelected 
                              ? "bg-white/20 text-white" 
                              : "bg-muted text-muted-foreground group-hover:text-foreground"
                          )}>
                            <Icon className="size-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate leading-tight">
                              {isKh ? item.titleKh : item.titleEn}
                            </div>
                            <div className={cn(
                              "text-xs truncate mt-0.5",
                              isSelected ? "text-white/80" : "text-muted-foreground"
                            )}>
                              {isKh ? item.subtitleKh : item.subtitleEn}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 ml-3">
                          {item.badge && (
                            <span className={cn(
                              "text-xs font-semibold px-2 py-0.5 rounded-md",
                              isSelected 
                                ? "bg-white/20 text-white" 
                                : item.badgeColor === 'emerald'
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                : item.badgeColor === 'amber'
                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                : item.badgeColor === 'rose'
                                ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                                : "bg-muted text-muted-foreground"
                            )}>
                              {item.badge}
                            </span>
                          )}
                          {isSelected && (
                            <CornerDownLeft className="size-3.5 text-white/80" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2 border-t border-border bg-muted/30 flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1 rounded bg-background border border-border text-micro font-mono">↑</kbd>
              <kbd className="px-1 rounded bg-background border border-border text-micro font-mono">↓</kbd>
              <span>{isKh ? 'ជ្រើសរើស' : 'Navigate'}</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1 rounded bg-background border border-border text-micro font-mono">↵</kbd>
              <span>{isKh ? 'បើក' : 'Select'}</span>
            </span>
          </div>
          <span className="text-xs">
            BONTOB Quick Search
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}

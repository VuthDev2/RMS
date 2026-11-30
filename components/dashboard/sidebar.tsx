'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Users, Settings, LogOut, Building2, Wallet, FileText, Zap, ChevronLeft, Receipt, Home, Wrench, X, ShieldCheck, Pin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { authClient } from '@/lib/auth/client';
import { useLanguage } from '@/contexts/language-context';

interface SidebarProps {
  role: 'admin' | 'tenant' | 'chef';
  tier?: 'normal' | 'pro' | 'premium';
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function Sidebar({
  role,
  tier = 'normal',
  isCollapsed: controlledCollapsed,
  onToggleCollapse,
  mobileOpen = false,
  onMobileClose
}: SidebarProps) {
  const pathname = usePathname();
  const { t, language } = useLanguage();
  const isKh = language === 'kh';
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [scope, setScope] = useState<{ isOwner: boolean; modules: string[] | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/session/scope')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.success) {
          setScope({ isOwner: data.isOwner !== false, modules: data.modules ?? null });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const isCollapsed = controlledCollapsed !== undefined ? controlledCollapsed : internalCollapsed;

  const [isHovered, setIsHovered] = useState(false);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    if (isCollapsed) {
      setIsHovered(true);
    }
  };

  const handleMouseLeave = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    hoverTimeoutRef.current = setTimeout(() => {
      setIsHovered(false);
    }, 180);
  };

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setIsHovered(false);
  }, [isCollapsed]);

  const isExpanded = !isCollapsed || isHovered;

  const toggleSidebar = () => {
    setIsHovered(false);
    if (onToggleCollapse) {
      onToggleCollapse();
    } else {
      const next = !internalCollapsed;
      setInternalCollapsed(next);
      try {
        localStorage.setItem('sidebar-collapsed', JSON.stringify(next));
      } catch (_) {}
    }
  };

  const handleSignOut = async () => {
    try {
      await authClient.signOut();
    } catch (_) {
      // Continue to login
    }
    window.location.href = '/login?logged_out=true';
  };

  useEffect(() => {
    setMounted(true);
    if (controlledCollapsed === undefined) {
      try {
        const saved = localStorage.getItem('sidebar-collapsed');
        if (saved !== null) {
          setInternalCollapsed(JSON.parse(saved));
        }
      } catch (_) {}
    }
  }, [controlledCollapsed]);

  const base = '/dashboard';

  const getMenuGroups = () => {
    if (role === 'admin') {
      return [
        {
          label: t.nav_overview_group,
          items: [
            { label: t.nav_dashboard, href: base, icon: LayoutDashboard },
          ]
        },
        {
          label: t.nav_management_group,
          items: [
            { label: t.nav_utilities, href: `${base}/meters`, icon: Zap },
            { label: t.nav_rooms, href: `${base}/rooms`, icon: Home },
            { label: t.nav_tenants, href: `${base}/residents`, icon: Users },
            { label: t.nav_maintenance, href: `${base}/maintenance`, icon: Wrench },
          ]
        },
        {
          label: t.nav_finances_group,
          items: [
            { label: t.nav_payments, href: `${base}/payments`, icon: Wallet },
            { label: t.nav_expenses, href: `${base}/expenses`, icon: Receipt },
            { label: t.nav_reports, href: `${base}/reports`, icon: FileText },
          ]
        },
        {
          label: t.nav_system_group,
          items: [
            { label: isKh ? 'ក្រុម & សិទ្ធិ' : 'Team & roles', href: `${base}/staff`, icon: ShieldCheck },
            { label: t.nav_settings, href: `${base}/settings`, icon: Settings },
          ]
        }
      ];
    }

    return [
      {
        label: t.nav_overview_group,
        items: [
          { label: t.nav_dashboard, href: base, icon: LayoutDashboard },
        ]
      },
      {
        label: t.nav_management_group,
        items: [
          { label: t.nav_utilities, href: `${base}/meters`, icon: Zap },
          { label: t.nav_rooms, href: `${base}/rooms`, icon: Home },
          { label: t.nav_tenants, href: `${base}/residents`, icon: Users },
        ]
      },
      {
        label: t.nav_finances_group,
        items: [
          { label: t.nav_payments, href: `${base}/payments`, icon: Wallet },
          { label: t.nav_reports, href: `${base}/reports`, icon: FileText },
        ]
      },
      {
        label: t.nav_system_group,
        items: [
          { label: t.nav_settings, href: `${base}/settings`, icon: Settings },
        ]
      }
    ];
  };

  const isActive = (href: string) => {
    if (href === base) return pathname === base;
    return pathname.startsWith(href);
  };

  if (!mounted) return <aside className="hidden lg:block shrink-0 lg:w-64 border-r border-border bg-card" />;

  // Staff only see the modules their role grants. Hidden entries stay hidden
  // even if typed into the address bar — the API rejects them too.
  const moduleForHref = (href: string) => {
    if (href === base) return null;
    const segment = href.split('/').filter(Boolean).pop() || '';
    return segment === 'staff' ? 'settings' : segment;
  };

  const canSee = (href: string) => {
    if (!scope || scope.isOwner || scope.modules === null) return true;
    const mod = moduleForHref(href);
    return !mod || scope.modules.includes(mod);
  };

  const menuGroups = getMenuGroups()
    .map((group) => ({ ...group, items: group.items.filter((item) => canSee(item.href)) }))
    .filter((group) => group.items.length > 0);

  return (
    <TooltipProvider delayDuration={0}>
      {/* =========================================================================
          1. Desktop Sidebar (In-flow hover expand & collapse, perfectly aligned)
         ========================================================================= */}
      <motion.aside 
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        initial={false}
        animate={{ width: isExpanded ? 240 : 68 }}
        transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
        className="hidden lg:flex flex-col shrink-0 h-full border-r border-border bg-card z-30 overflow-hidden select-none"
      >
        {/* Brand Header (Strictly h-16, single flush border-b) */}
        {!isExpanded ? (
          <div className="h-16 shrink-0 flex items-center justify-center border-b border-border">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={toggleSidebar}
                  className="size-10 rounded-xl bg-primary flex items-center justify-center text-primary-foreground shadow-2xs hover:bg-primary/90 transition-all cursor-pointer"
                  title={isKh ? 'ខ្ទាស់របារចំហៀង (⌘B)' : 'Pin Sidebar (⌘B)'}
                >
                  <Building2 className="size-5" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={12} className="text-xs font-medium bg-foreground text-background px-2.5 py-1.5 rounded-lg shadow-md border-none">
                {isKh ? 'ខ្ទាស់របារចំហៀង (⌘B)' : 'Pin Sidebar (⌘B)'}
              </TooltipContent>
            </Tooltip>
          </div>
        ) : (
          <div className="h-16 shrink-0 flex items-center justify-between border-b border-border px-4 overflow-hidden">
            <Link 
              href="/" 
              onClick={() => {
                if (isCollapsed) setIsHovered(false);
              }}
              className="flex items-center gap-2.5 min-w-0"
            >
              <div className="size-9 shrink-0 rounded-xl bg-primary flex items-center justify-center text-primary-foreground shadow-2xs">
                <Building2 className="size-4.5" />
              </div>
              <div className="flex flex-col min-w-0 overflow-hidden">
                <span className="text-sm font-bold text-foreground leading-tight tracking-tight whitespace-nowrap">Dormify</span>
                <span className="text-[10px] text-muted-foreground truncate leading-none mt-0.5 whitespace-nowrap">
                  {t.brand_tagline}
                </span>
              </div>
            </Link>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSidebar();
                  }}
                  className="size-8 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer shrink-0"
                  aria-label={
                    isCollapsed
                      ? (isKh ? 'ខ្ទាស់របារចំហៀង' : 'Pin sidebar')
                      : (isKh ? 'បង្រួមរបារចំហៀង' : 'Collapse sidebar')
                  }
                >
                  {isCollapsed ? (
                    <Pin className="size-4" />
                  ) : (
                    <ChevronLeft className="size-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={12} className="text-xs font-medium bg-foreground text-background px-2.5 py-1.5 rounded-lg shadow-md border-none">
                {isCollapsed 
                  ? (isKh ? 'ខ្ទាស់របារចំហៀង (⌘B)' : 'Pin Sidebar (⌘B)')
                  : (isKh ? 'បង្រួមរបារចំហៀង (⌘B)' : 'Collapse Sidebar (⌘B)')
                }
              </TooltipContent>
            </Tooltip>
          </div>
        )}

        {/* Navigation Menu (Scrollable inside, cleanly spaced) */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {menuGroups.map((group, i) => (
            <div key={i} className="space-y-1">
              {group.label && isExpanded && (
                <h3 className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80 whitespace-nowrap overflow-hidden">
                  {group.label}
                </h3>
              )}

              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(item.href);
                  
                  const content = (
                    <Link
                      href={item.href}
                      onClick={() => {
                        if (isCollapsed) setIsHovered(false);
                      }}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all cursor-pointer overflow-hidden",
                        active 
                          ? "bg-primary text-primary-foreground shadow-2xs" 
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
                        !isExpanded && "justify-center px-0 size-10 mx-auto"
                      )}
                    >
                      <item.icon className={cn(
                        "size-4 shrink-0",
                        active ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground"
                      )} />

                      {isExpanded && (
                        <span className="truncate whitespace-nowrap">
                          {item.label}
                        </span>
                      )}
                    </Link>
                  );

                  if (!isExpanded) {
                    return (
                      <Tooltip key={item.href}>
                        <TooltipTrigger asChild>{content}</TooltipTrigger>
                        <TooltipContent side="right" sideOffset={12} className="text-xs font-medium bg-foreground text-background px-2.5 py-1.5 rounded-lg shadow-md border-none">
                          {item.label}
                        </TooltipContent>
                      </Tooltip>
                    );
                  }

                  return <div key={item.href}>{content}</div>;
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer: Sign Out (Always 100% visible, anchored at bottom) */}
        <div className="p-3 border-t border-border mt-auto shrink-0 bg-card overflow-hidden">
          {!isExpanded ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-10 mx-auto rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer flex items-center justify-center"
                  onClick={handleSignOut}
                  aria-label={t.sign_out}
                >
                  <LogOut className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={12} className="text-xs font-medium bg-foreground text-background px-2.5 py-1.5 rounded-lg shadow-md border-none">
                {t.sign_out}
              </TooltipContent>
            </Tooltip>
          ) : (
            <Button
              variant="ghost"
              className="w-full justify-start rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 px-3 py-2.5 text-xs font-medium cursor-pointer overflow-hidden whitespace-nowrap"
              onClick={handleSignOut}
            >
              <LogOut className="size-4 mr-2.5 shrink-0 text-muted-foreground" />
              <span className="truncate">{t.sign_out}</span>
            </Button>
          )}
        </div>
      </motion.aside>

      {/* =========================================================================
          2. Mobile Sidebar Drawer (Slides over on screens < lg)
         ========================================================================= */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            {/* Dark Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={onMobileClose}
              className="fixed inset-0 bg-background/80 backdrop-blur-xs"
            />

            {/* Slide-over Container */}
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="dashboard-mobile-drawer relative z-50 flex h-full w-72 max-w-[85vw] flex-col overflow-hidden border-r border-border bg-card shadow-2xl"
            >
              {/* Mobile Header */}
              <div className="h-16 shrink-0 flex items-center justify-between border-b border-border px-4">
                <Link href="/" onClick={onMobileClose} className="flex items-center gap-2.5 min-w-0">
                  <div className="size-9 shrink-0 rounded-xl bg-primary flex items-center justify-center text-primary-foreground shadow-2xs">
                    <Building2 className="size-4.5" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-bold text-foreground leading-tight tracking-tight">Dormify</span>
                    <span className="text-[10px] text-muted-foreground truncate leading-none mt-0.5">
                      {t.brand_tagline}
                    </span>
                  </div>
                </Link>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onMobileClose}
                  className="size-8 rounded-lg text-muted-foreground hover:bg-muted cursor-pointer"
                  aria-label={isKh ? 'បិទម៉ឺនុយ' : 'Close menu'}
                >
                  <X className="size-4" />
                </Button>
              </div>

              {/* Mobile Nav Links */}
              <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
                {menuGroups.map((group, i) => (
                  <div key={i} className="space-y-1">
                    {group.label && (
                      <h3 className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                        {group.label}
                      </h3>
                    )}

                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const active = isActive(item.href);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={onMobileClose}
                            className={cn(
                              "group flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer",
                              active 
                                ? "bg-primary text-primary-foreground shadow-2xs" 
                                : "text-muted-foreground hover:bg-muted hover:text-foreground"
                            )}
                          >
                            <item.icon className={cn(
                              "size-4 shrink-0",
                              active ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground"
                            )} />
                            <span className="truncate">{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>

              {/* Mobile Footer */}
              <div className="p-3 border-t border-border mt-auto shrink-0 bg-card">
                <Button
                  variant="ghost"
                  className="w-full justify-start rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 px-3 py-2.5 text-xs font-medium cursor-pointer"
                  onClick={handleSignOut}
                >
                  <LogOut className="size-4 mr-2.5 text-muted-foreground" />
                  <span>{t.sign_out}</span>
                </Button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </TooltipProvider>
  );
}

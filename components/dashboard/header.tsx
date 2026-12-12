'use client';

import { useState, useEffect } from 'react';
import { Bell, Search, ChevronDown, Command, LogOut, Menu, PanelLeft, Smartphone, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ThemeToggle } from './theme-toggle';
import { LanguageToggle } from '@/components/layout/language-toggle';
import { useLanguage } from '@/contexts/language-context';
import { cn } from '@/lib/utils';
import { useModal } from '@/contexts/modal-context';
import dynamic from 'next/dynamic';

// Loaded on demand: modal-contents also re-exports chart-heavy components, and
// the header is on every dashboard route.
const ActionPlaceholderContent = dynamic(
  () => import('@/components/modals/modal-contents').then((m) => m.ActionPlaceholderContent),
  { ssr: false, loading: () => null }
);
import { authClient } from '@/lib/auth/client';
import { CommandPalette } from './command-palette';

interface HeaderProps {
  role: 'admin' | 'tenant' | 'chef';

  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  onOpenMobileNav?: () => void;
}

export function Header({
  role,

  isSidebarCollapsed = false,
  onToggleSidebar,
  onOpenMobileNav
}: HeaderProps) {
  const { openModal } = useModal();
  const isChef = role === 'chef';
  const isTenant = role === 'tenant';
  const isAdmin = role === 'admin';

  const [userName, setUserName] = useState<string>('');
  const [userEmail, setUserEmail] = useState<string>('');
  const [commandOpen, setCommandOpen] = useState(false);
  const [portalBusy, setPortalBusy] = useState(false);
  const [notifBusy, setNotifBusy] = useState(false);

  useEffect(() => {
    try {
      authClient.getSession().then(({ data }) => {
        if (data?.user) {
          const name = data.user.name || data.user.email?.split('@')[0] || '';
          setUserName(name);
          setUserEmail(data.user.email || '');
        }
      }).catch(() => {
        // Signed out or session unavailable — leave the name empty.
      });
    } catch (_) {
      // Session client unavailable — leave the name empty.
    }
  }, []);

  // Keyboard shortcut listener for ⌘K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSignOut = async () => {
    try {
      await authClient.signOut();
    } catch (_) {
      // Continue to login
    }
    window.location.href = '/login?logged_out=true';
  };

  // Opens a real tenant portal (signed link, real data) for the first room with
  // a tenant, in a new tab.
  const openTenantPortal = async () => {
    if (portalBusy) return;
    setPortalBusy(true);
    try {
      const propsRes = await fetch('/api/properties');
      const propsData = await propsRes.json();
      const propertyId = propsData?.properties?.[0]?.id;
      if (!propertyId) throw new Error('no-property');

      const linksRes = await fetch(`/api/portal/links?propertyId=${encodeURIComponent(propertyId)}`);
      const linksData = await linksRes.json();
      const links: { roomNumber: string; tenantName: string | null; url: string }[] = linksData?.links || [];
      const link = links.find((entry) => entry.tenantName) || links[0];
      if (!link) throw new Error('no-room');

      window.open(link.url, '_blank', 'noopener,noreferrer');
    } catch {
      openModal({
        id: 'tenant-portal-unavailable',
        title: language === 'kh' ? 'ផតថលអ្នកជួល' : 'Tenant portal',
        component: (
          <ActionPlaceholderContent
            action={language === 'kh' ? 'ផតថលអ្នកជួល' : 'Tenant portal'}
            detail={
              language === 'kh'
                ? 'បន្ថែមបន្ទប់មួយជាមួយអ្នកជួលសកម្ម ដើម្បីបើកផតថល។'
                : 'Add a room with an active tenant to open their portal.'
            }
          />
        ),
        size: 'md',
      });
    } finally {
      setPortalBusy(false);
    }
  };

  // Real counts instead of a placeholder notification screen.
  const openNotifications = async () => {
    if (notifBusy) return;
    setNotifBusy(true);
    try {
      const res = await fetch('/api/dashboard/summary');
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error('unavailable');

      const unpaid = data?.financials?.unpaidInvoicesCount ?? 0;
      const openTickets = data?.maintenance?.pendingCount ?? 0;

      openModal({
        id: 'notifications',
        title: language === 'kh' ? 'ត្រូវការយកចិត្តទុកដាក់' : 'Needs attention',
        component: (
          <div className="space-y-2 text-xs">
            <a
              href={`/dashboard/payments`}
              className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5 hover:bg-muted/40 transition-colors"
            >
              <span className="text-foreground">
                {language === 'kh' ? 'វិក្កយបត្រមិនទាន់បង់' : 'Unpaid invoices'}
              </span>
              <span className="font-mono font-bold text-primary">{unpaid}</span>
            </a>
            <a
              href={`/dashboard/maintenance`}
              className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5 hover:bg-muted/40 transition-colors"
            >
              <span className="text-foreground">
                {language === 'kh' ? 'សំណើជួសជុលមិនទាន់ដោះស្រាយ' : 'Open maintenance requests'}
              </span>
              <span className="font-mono font-bold text-primary">{openTickets}</span>
            </a>
            <p className="text-xs text-muted-foreground pt-1">
              {language === 'kh'
                ? 'លេខទាំងនេះគណនាពីទិន្នន័យខែនេះ។'
                : 'Counts are computed from this month’s data.'}
            </p>
          </div>
        ),
        size: 'md',
      });
    } catch {
      openModal({
        id: 'notifications',
        title: language === 'kh' ? 'ការជូនដំណឹង' : 'Notifications',
        component: (
          <ActionPlaceholderContent
            action={language === 'kh' ? 'ការជូនដំណឹង' : 'Notifications'}
            detail={language === 'kh' ? 'មិនអាចទាញយកទិន្នន័យបានទេ។' : 'Could not load the summary right now.'}
          />
        ),
        size: 'md',
      });
    } finally {
      setNotifBusy(false);
    }
  };

  const { t, language } = useLanguage();

  const displayName = userName || (isChef ? 'Chef' : isTenant ? 'Tenant' : (language === 'kh' ? 'ម្ចាស់ផ្ទះ' : 'Landlord'));
  const initials = displayName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const searchPrompt =
    language === 'kh'
      ? 'ស្វែងរកបន្ទប់, អ្នកជួល...'
      : 'Search rooms, tenants...';

  return (
    <>
      <header className="dashboard-header print:hidden sticky top-0 z-40 flex h-16 w-full shrink-0 items-center justify-between gap-4 border-b border-border bg-card px-3 sm:px-5 lg:px-8">
        {/* Left: Sidebar Toggle & Search Trigger */}
        <div className="flex items-center gap-2 flex-1 max-w-md min-w-0">
          {/* Mobile Hamburger Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={onOpenMobileNav}
            className="lg:hidden size-9 rounded-xl text-muted-foreground hover:bg-muted shrink-0 cursor-pointer"
            aria-label={language === 'kh' ? 'បើកម៉ឺនុយ' : 'Open menu'}
            title={language === 'kh' ? 'បើកម៉ឺនុយ' : 'Open Menu'}
          >
            <Menu className="size-5" />
          </Button>

          {/* Desktop Sidebar Toggle Button */}
          {onToggleSidebar && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleSidebar}
              className="hidden lg:flex size-9 rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground shrink-0 cursor-pointer"
              aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isSidebarCollapsed 
                ? (language === 'kh' ? 'ពង្រីករបារចំហៀង (⌘B)' : 'Expand Sidebar (⌘B)')
                : (language === 'kh' ? 'បង្រួមរបារចំហៀង (⌘B)' : 'Collapse Sidebar (⌘B)')
              }
            >
              <PanelLeft className="size-4.5" />
            </Button>
          )}

          {/* Desktop / Tablet Interactive Command Palette Trigger */}
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="hidden sm:flex w-full h-9 px-3.5 rounded-xl bg-background border border-border hover:border-primary/50 text-xs text-muted-foreground items-center justify-between gap-2 transition-all cursor-pointer group shadow-2xs min-w-[200px]"
          >
            <div className="flex items-center gap-2.5 min-w-0 overflow-hidden">
              <Search className="size-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
              <span className="truncate text-xs text-muted-foreground font-normal">
                {searchPrompt}
              </span>
            </div>
            <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border border-border bg-muted/60 text-xs font-mono text-muted-foreground shrink-0">
              <Command className="size-2.5" /> K
            </kbd>
          </button>

          {/* Mobile Search Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCommandOpen(true)}
            className="sm:hidden size-9 rounded-xl text-muted-foreground hover:bg-muted shrink-0 cursor-pointer"
            aria-label={language === 'kh' ? 'ស្វែងរក' : 'Search'}
            title={language === 'kh' ? 'ស្វែងរក' : 'Search'}
          >
            <Search className="size-4.5" />
          </Button>
        </div>

        {/* Right Action Icons & Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 ml-auto shrink-0">
          {/* Persona Quick-Switch Pill */}
          {isTenant && (
            <a
              href="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/95 shadow-2xs transition-all cursor-pointer"
            >
              <Building2 className="size-3.5" />
              <span>{language === 'kh' ? 'ត្រឡប់ទៅផ្ទាំងម្ចាស់ផ្ទះ' : 'Landlord Dashboard'}</span>
            </a>
          )}

          {/* Phones get the single-button toggle: the two-language pill eats
              half the row next to search, notifications and the account menu. */}
          <LanguageToggle variant="compact" className="sm:hidden" />
          <LanguageToggle className="hidden sm:inline-flex" />
          <ThemeToggle />

          <Button
            variant="ghost"
            size="icon"
            className="relative size-9 rounded-xl text-muted-foreground hover:bg-muted transition-all cursor-pointer"
            onClick={openNotifications}
            disabled={notifBusy}
            aria-label={language === 'kh' ? 'អ្វីដែលត្រូវការយកចិត្តទុកដាក់' : 'Needs attention'}
            title={language === 'kh' ? 'អ្វីដែលត្រូវការយកចិត្តទុកដាក់' : 'Needs attention'}
          >
            <Bell className={cn('size-4.5', notifBusy && 'animate-pulse')} />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={language === 'kh' ? 'ម៉ឺនុយគណនី' : 'Account menu'}
                className="flex items-center gap-2.5 pl-2 sm:pl-3 border-l border-border transition-all group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-lg"
              >
                <Avatar className="size-8 sm:size-8.5 border border-border shadow-2xs">
                  <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col text-left hidden lg:flex">
                  <p className="text-xs font-semibold leading-tight text-foreground">
                    {displayName}
                  </p>
                  <p className="text-xs text-muted-foreground font-medium">
                    {userEmail || (isAdmin ? (language === 'kh' ? 'ម្ចាស់ផ្ទះ' : 'Landlord') : isChef ? 'Chef' : 'Resident')}
                  </p>
                </div>
                <ChevronDown className="size-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-xl p-1.5 shadow-lg border border-border bg-popover">
              <DropdownMenuLabel className="font-semibold text-xs text-foreground px-2.5 py-1.5">
                {displayName}
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-border" />
              
              {/* Persona Switch in Dropdown */}
              {isTenant ? (
                <DropdownMenuItem 
                  className="rounded-lg cursor-pointer py-2 px-2.5 font-semibold text-xs text-primary focus:text-primary focus:bg-primary/10 flex items-center gap-2"
                  onClick={() => window.location.href = '/dashboard'}
                >
                  <Building2 className="size-3.5" />
                  {language === 'kh' ? 'ត្រឡប់ទៅផ្ទាំងម្ចាស់ផ្ទះ' : 'Landlord Dashboard'}
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem 
                  className="rounded-lg cursor-pointer py-2 px-2.5 font-semibold text-xs text-primary focus:text-primary focus:bg-primary/10 flex items-center gap-2"
                  onClick={openTenantPortal}
                >
                  <Smartphone className="size-3.5" />
                  {language === 'kh' ? 'មើលជាអ្នកជួល' : 'Preview tenant portal'}
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator className="bg-border" />

              <DropdownMenuItem 
                className="rounded-lg cursor-pointer py-2 px-2.5 font-medium text-xs text-foreground"
                onClick={() => { window.location.href = '/dashboard/settings'; }}
              >
                {language === 'kh' ? 'ការកំណត់គណនី & អចលនទ្រព្យ' : 'Account & property settings'}
              </DropdownMenuItem>
              {isAdmin && (
                <DropdownMenuItem 
                  className="rounded-lg cursor-pointer py-2 px-2.5 font-medium text-xs text-foreground"
                  onClick={() => { window.location.href = '/dashboard/staff'; }}
                >
                  {language === 'kh' ? 'ក្រុមការងារ' : 'Team & roles'}
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem 
                className="rounded-lg cursor-pointer py-2 px-2.5 font-medium text-xs text-destructive focus:text-destructive focus:bg-destructive/10 flex items-center gap-2"
                onClick={handleSignOut}
              >
                <LogOut className="size-3.5" />
                {t.sign_out}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Global Command Palette Dialog */}
      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        role={role}
      />
    </>
  );
}

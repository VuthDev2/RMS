'use client';

import { ReactNode, useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Sidebar } from './sidebar';
import { Header } from './header';

interface DashboardLayoutProps {
  children: ReactNode;
  role: 'admin' | 'tenant' | 'chef';
  tier?: 'normal' | 'pro' | 'premium';
}

export function DashboardLayout({ children, role, tier = 'normal' }: DashboardLayoutProps) {
  // Read the saved preference in the initializer: the sidebar renders a matching
  // placeholder until hydration, so this cannot disagree with the server markup.
  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      const saved = localStorage.getItem('sidebar-collapsed');
      return saved !== null ? Boolean(JSON.parse(saved)) : false;
    } catch {
      return false;
    }
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  // Staff accounts are scoped to their role's modules. The grant does not
  // change while the user navigates, so resolve it once per session instead of
  // refetching on every route change.
  const [scope, setScope] = useState<{
    isOwner: boolean;
    modules: string[] | null;
  } | null>(null);

  useEffect(() => {
    if (role !== 'admin') return;
    let cancelled = false;
    fetch('/api/session/scope')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.success) return;
        setScope({
          isOwner: data.isOwner !== false,
          modules: data.modules ?? null,
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [role]);

  // Send a staff account back to the dashboard when they open a module their
  // role does not grant. The API enforces the same rule; this only avoids
  // showing an empty 401 screen.
  useEffect(() => {
    if (role !== 'admin' || !scope) return;
    if (scope.isOwner || scope.modules === null) return;
    const base = pathname.split('/').slice(0, 3).join('/');
    const segment = pathname.split('/').slice(3)[0];
    if (!segment) return;
    const mod = segment === 'staff' ? 'settings' : segment;
    if (!scope.modules.includes(mod)) router.replace(base);
  }, [pathname, role, scope, router]);

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sidebar-collapsed', JSON.stringify(next));
      } catch (_) {}
      return next;
    });
  };

  // Keyboard shortcut: ⌘+B or Ctrl+B to toggle sidebar (Industry Standard)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="dashboard-shell relative flex h-dvh min-h-0 overflow-hidden bg-background selection:bg-primary/10">
      {/* Keyboard users land here first, so they can jump past the navigation
          instead of tabbing through every sidebar link on each page. */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg"
      >
        Skip to content
      </a>
      <div className="relative z-10 flex h-full w-full min-w-0">
        <Sidebar
          role={role}
          tier={tier}
          isCollapsed={isCollapsed}
          onToggleCollapse={toggleSidebar}
          mobileOpen={mobileNavOpen}
          onMobileClose={() => setMobileNavOpen(false)}
        />
        <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <Header
            role={role}
            isSidebarCollapsed={isCollapsed}
            onToggleSidebar={toggleSidebar}
            onOpenMobileNav={() => setMobileNavOpen(true)}
          />
          <main id="main-content" tabIndex={-1} className="relative min-h-0 flex-1 overflow-y-auto overscroll-y-contain focus-visible:outline-none">
            <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

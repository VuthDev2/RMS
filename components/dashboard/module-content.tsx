'use client';

import dynamic from 'next/dynamic';
import { useLanguage } from '@/contexts/language-context';

/**
 * Each dashboard module is loaded on its own.
 *
 * These files are large (rooms alone is ~2.8k lines), so importing them
 * statically would ship every module's code to every route. With `dynamic`
 * a route only downloads the module it actually renders.
 */
function ModuleSkeleton() {
  const { t } = useLanguage();

  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-9 w-64 animate-pulse rounded-lg bg-muted" />
      <div className="h-4 w-80 animate-pulse rounded bg-muted/60" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-2xl border border-border/50 bg-muted/40"
            style={{ animationDelay: `${i * 80}ms` }}
          />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-2xl border border-border/50 bg-muted/40" />
      <span className="sr-only">{t.loading}</span>
    </div>
  );
}

const loading = ModuleSkeleton;

const RoomsManagement = dynamic(
  () => import('./rooms-management').then((m) => m.RoomsManagement),
  { loading }
);
const StaffContent = dynamic(
  () => import('./staff-content').then((m) => m.StaffContent),
  { loading }
);
const ResidentsManagement = dynamic(
  () => import('./residents-management').then((m) => m.ResidentsManagement),
  { loading }
);
const PropertiesContent = dynamic(
  () => import('./properties-content').then((m) => m.PropertiesContent),
  { loading }
);
const SettingsContent = dynamic(
  () => import('./settings-content').then((m) => m.SettingsContent),
  { loading }
);
const FinanceContent = dynamic(
  () => import('./finance-content').then((m) => m.FinanceContent),
  { loading }
);
const MetersManagement = dynamic(
  () => import('./meters-management').then((m) => m.MetersManagement),
  { loading }
);
const ExpensesManagement = dynamic(
  () => import('./expenses-management').then((m) => m.ExpensesManagement),
  { loading }
);
const MaintenanceManagement = dynamic(
  () => import('./maintenance-management').then((m) => m.MaintenanceManagement),
  { loading }
);
const ReportsContent = dynamic(
  () => import('./reports-content').then((m) => m.ReportsContent),
  { loading }
);

interface ModuleContentProps {
  title?: string;
  type: 'residents' | 'rooms' | 'meters' | 'payments' | 'expenses' | 'staff' | 'reports' | 'properties' | 'maintenance' | 'settings';
  subType?: string;
  tier?: 'normal' | 'pro' | 'premium';
  role?: 'admin' | 'tenant' | 'chef';
}

export function ModuleContent({ title = '', type, tier = 'normal', role = 'admin' }: ModuleContentProps) {
  const { language } = useLanguage();

  if (type === 'meters') {
    return <MetersManagement title={title || undefined} tier={tier} />;
  }

  if (type === 'properties') {
    return <PropertiesContent tier={tier} />;
  }

  if (type === 'payments') {
    return <FinanceContent />;
  }

  if (type === 'expenses') {
    return <ExpensesManagement />;
  }

  if (type === 'staff') {
    return <StaffContent tier={tier} role={role} />;
  }

  if (type === 'residents') {
    return (
      <ResidentsManagement
        title={language === 'kh' ? 'បញ្ជីអ្នកជួល & កិច្ចសន្យា' : 'Tenants & Leases'}
        description={language === 'kh' ? 'គ្រប់គ្រងព័ត៌មានអ្នកជួល លេខទូរស័ព្ទ អត្តសញ្ញាណប័ណ្ណ និងកិច្ចសន្យាស្នាក់នៅប្រចាំខែ' : 'Manage tenant records, contact numbers, national IDs, and monthly leases'}
      />
    );
  }

  if (type === 'reports') {
    return <ReportsContent />;
  }

  if (type === 'rooms') {
    return (
      <RoomsManagement
        title={language === 'kh' ? 'ការគ្រប់គ្រងបន្ទប់ជួល' : 'Rooms Management'}
        description={language === 'kh' ? 'គ្រប់គ្រងបន្ទប់ជួល តម្លៃប្រចាំខែ ស្ថានភាពបន្ទប់ និងអ្នកស្នាក់នៅ' : 'Manage rooms, monthly pricing, occupancy status, and current tenants'}
      />
    );
  }

  if (type === 'settings') {
    return <SettingsContent title={title} tier={tier} />;
  }

  if (type === 'maintenance') {
    return <MaintenanceManagement />;
  }

  return null;
}

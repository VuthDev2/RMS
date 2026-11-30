import { DashboardLayout } from '@/components/dashboard/layout';

/**
 * Shell for every /dashboard/normal/* route.
 *
 * This lives in the layout (not in each page) so the sidebar, header and their
 * state survive client-side navigation instead of remounting on every click.
 */
export default function NormalDashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <DashboardLayout role="admin" tier="normal">
      {children}
    </DashboardLayout>
  );
}

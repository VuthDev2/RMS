import { DashboardContent } from '@/components/dashboard/dashboard-content';
import { getCurrentLandlord } from '@/lib/auth/landlord';
import { getDashboardSummary } from '@/lib/dashboard/summary';
import { currentBillingMonth } from '@/lib/billing';

export const dynamic = 'force-dynamic';

/**
 * Fetches the summary here, on the server, so the KPIs are part of the first
 * HTML response. The client only refetches when data actually changes (a room,
 * invoice or property is updated) or the billing month rolls over.
 */
export default async function NormalDashboard() {
  const month = currentBillingMonth();
  let initialSummary = null;

  try {
    const landlord = await getCurrentLandlord('reports');
    if (landlord) {
      initialSummary = await getDashboardSummary({
        property: landlord.property,
        landlordId: landlord.landlordId,
        isOwner: landlord.modules === null,
        month,
      });
    }
  } catch (error) {
    // Render the shell with empty totals rather than failing the whole route;
    // the client retries when it mounts.
    console.error('Error loading dashboard summary on the server:', error);
  }

  return (
    <DashboardContent
      role="admin"
      tier="normal"
      initialSummary={initialSummary}
      initialMonth={month}
    />
  );
}

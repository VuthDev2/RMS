import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { sql } from '@/lib/neon/db';
import { verifyPortalToken } from '@/lib/portal/token';
import { currentBillingMonth } from '@/lib/billing';
import {
  TenantPortalView,
  type PortalData,
  type PortalInvoice,
  type PortalMeter,
  type PortalTicket,
} from '@/components/portal/tenant-portal-view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Tenant Portal — BONTOB',
  robots: { index: false, follow: false },
};

interface PortalRoomRow {
  id: string;
  room_number: string;
  floor: number | string | null;
  price_usd: number | string | null;
  room_type: string;
  property_id: string;
  property_name: string;
  address: string | null;
  province: string | null;
  khan: string | null;
  sangkat: string | null;
  property_phone: string | null;
  aba_account_name: string | null;
  aba_account_number: string | null;
  exchange_rate: number | string | null;
  electric_rate_khr: number | string | null;
  water_rate_khr: number | string | null;
  billing_day: number | string | null;
}

interface PortalInvoiceRow {
  id: string;
  invoice_number: string;
  month_year: string;
  room_rent_usd: number | string | null;
  electric_cost_khr: number | string | null;
  water_cost_khr: number | string | null;
  garbage_cost_khr: number | string | null;
  total_usd: number | string | null;
  total_khr: number | string | null;
  status: string | null;
  paid_at: string | null;
  paid_amount_usd: number | string | null;
  balance_usd: number | string | null;
  previous_balance_usd: number | string | null;
}

interface PortalMeterRow {
  month_year: string;
  electric_old: number | string | null;
  electric_new: number | string | null;
  water_old: number | string | null;
  water_new: number | string | null;
}

interface PortalTicketRow {
  id: string;
  issue_category: string;
  description: string;
  priority: string;
  status: string;
  reported_at: string | null;
  actual_cost: number | string | null;
  technician_name: string | null;
  technician_phone: string | null;
}

interface PortalTenantRow {
  full_name: string;
  phone: string | null;
  telegram: string | null;
  start_date: string | null;
  lease_end: string | null;
  deposit_usd: number | string | null;
}

function AccessProblem({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="min-h-screen bg-muted/20 flex items-center justify-center px-4">
      <div className="max-w-md w-full p-8 rounded-2xl border border-border bg-card text-center space-y-3">
        <div className="mx-auto size-12 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
          <ShieldAlert className="size-6" />
        </div>
        <h1 className="text-lg font-bold">{title}</h1>
        <p className="text-xs text-muted-foreground leading-relaxed">{detail}</p>
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline pt-2"
        >
          <ArrowLeft className="size-3.5" /> Landlord sign in
        </Link>
      </div>
    </div>
  );
}

export default async function PublicTenantPortalPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomNumber: string }>;
  searchParams: Promise<{ p?: string; t?: string }>;
}) {
  const { roomNumber } = await params;
  const { p: propertyId, t: token } = await searchParams;
  const plainRoomNumber = decodeURIComponent(roomNumber || '').trim();

  if (!propertyId || !token) {
    return (
      <AccessProblem
        title="This portal needs your personal link"
        detail="Scan the QR code from your landlord, or open the link they sent you. Each room has its own private link."
      />
    );
  }

  const rows = await sql`
    SELECT
      r.id, r.room_number, r.floor, r.price_usd,
      COALESCE(NULLIF(r.room_type, ''), 'Standard') AS room_type,
      p.id AS property_id, p.name AS property_name,
      p.address, p.province, p.khan, p.sangkat,
      p.phone AS property_phone,
      p.aba_account_name, p.aba_account_number,
      COALESCE(p.exchange_rate, 4100) AS exchange_rate,
      COALESCE(p.electric_rate_khr, 1000) AS electric_rate_khr,
      COALESCE(p.water_rate_khr, 2000) AS water_rate_khr,
      COALESCE(p.billing_day, 1) AS billing_day
    FROM rooms r
    JOIN properties p ON p.id = r.property_id
    WHERE r.property_id = ${propertyId} AND r.room_number = ${plainRoomNumber}
    LIMIT 1;
  `;

  const room = (rows as unknown as PortalRoomRow[])[0];

  if (!room || !verifyPortalToken(room.property_id, room.id, token)) {
    return (
      <AccessProblem
        title="This link is not valid"
        detail="The link may be incomplete or belong to a different room. Please scan your room's QR code again, or ask your landlord for a fresh link."
      />
    );
  }

  const [tenantRows, invoiceRows, meterRows, ticketRows] = await Promise.all([
    sql`
      SELECT full_name, phone, telegram, start_date, lease_end, COALESCE(deposit_usd, 0) AS deposit_usd
      FROM tenants
      WHERE room_id = ${room.id} AND LOWER(status) = 'active'
      ORDER BY created_at DESC
      LIMIT 1;
    `,
    sql`
      SELECT
        id, invoice_number, month_year, room_rent_usd,
        COALESCE(electric_cost_khr, 0) AS electric_cost_khr,
        COALESCE(water_cost_khr, 0) AS water_cost_khr,
        COALESCE(garbage_cost_khr, 0) AS garbage_cost_khr,
        COALESCE(total_usd, 0) AS total_usd,
        COALESCE(total_khr, 0) AS total_khr,
        LOWER(COALESCE(status, 'unpaid')) AS status,
        paid_at, COALESCE(paid_amount_usd, 0) AS paid_amount_usd,
        COALESCE(balance_usd, 0) AS balance_usd,
        COALESCE(previous_balance_usd, 0) AS previous_balance_usd
      FROM invoices
      WHERE room_id = ${room.id}
      ORDER BY month_year DESC
      LIMIT 12;
    `,
    sql`
      SELECT month_year, electric_old, electric_new, water_old, water_new
      FROM meter_readings
      WHERE room_id = ${room.id}
      ORDER BY month_year DESC
      LIMIT 12;
    `,
    sql`
      SELECT id, issue_category, description, priority, status, reported_at,
             COALESCE(actual_cost, 0) AS actual_cost,
             technician_name, technician_phone
      FROM maintenance_requests
      WHERE room_id = ${room.id}
      ORDER BY reported_at DESC
      LIMIT 8;
    `,
  ]);

  const currentMonth = currentBillingMonth();

  const invoices: PortalInvoice[] = (invoiceRows as unknown as PortalInvoiceRow[]).map(row => {
    const rawStatus = String(row.status || 'unpaid').toLowerCase();
    const balance = Number(row.balance_usd) || 0;
    let status: PortalInvoice['status'] = 'unpaid';
    if (rawStatus === 'paid') status = 'paid';
    else if (rawStatus === 'partial') status = 'partial';
    else if (row.month_year < currentMonth) status = 'overdue';
    else status = 'unpaid';
    // A fully-paid invoice that still carries a balance is really part paid.
    if (status === 'paid' && balance > 0.01) status = 'partial';

    return {
      id: row.id,
      invoiceNumber: row.invoice_number,
      month: row.month_year,
      roomRentUsd: Number(row.room_rent_usd) || 0,
      electricCostKhr: Number(row.electric_cost_khr) || 0,
      waterCostKhr: Number(row.water_cost_khr) || 0,
      garbageCostKhr: Number(row.garbage_cost_khr) || 0,
      totalUsd: Number(row.total_usd) || 0,
      totalKhr: Number(row.total_khr) || 0,
      status,
      paidAt: row.paid_at ? new Date(row.paid_at).toISOString() : null,
      paidAmountUsd: Number(row.paid_amount_usd) || 0,
      balanceUsd: balance,
      previousBalanceUsd: Number(row.previous_balance_usd) || 0,
    };
  });

  const meters: PortalMeter[] = (meterRows as unknown as PortalMeterRow[]).map(row => ({
    month: row.month_year,
    electricOld: Number(row.electric_old) || 0,
    electricNew: Number(row.electric_new) || 0,
    waterOld: Number(row.water_old) || 0,
    waterNew: Number(row.water_new) || 0,
  }));

  const tickets: PortalTicket[] = (ticketRows as unknown as PortalTicketRow[]).map(row => ({
    id: row.id,
    category: row.issue_category,
    description: row.description,
    priority: row.priority,
    status: row.status,
    reportedAt: row.reported_at ? new Date(row.reported_at).toISOString() : new Date().toISOString(),
    actualCost: Number(row.actual_cost) || 0,
    technicianName: row.technician_name || null,
    technicianPhone: row.technician_phone || null,
  }));

  const tenant = (tenantRows as unknown as PortalTenantRow[])[0];
  const data: PortalData = {
    property: {
      id: room.property_id,
      name: room.property_name,
      address: [room.address, room.sangkat, room.khan, room.province].filter(Boolean).join(', '),
      phone: room.property_phone || null,
      abaAccountName: room.aba_account_name || null,
      abaAccountNumber: room.aba_account_number || null,
      exchangeRate: Number(room.exchange_rate) || 4100,
      electricRateKhr: Number(room.electric_rate_khr) || 1000,
      waterRateKhr: Number(room.water_rate_khr) || 2000,
      billingDay: Number(room.billing_day) || 1,
    },
    room: {
      id: room.id,
      number: room.room_number,
      floor: Number(room.floor) || 1,
      type: room.room_type,
      rentUsd: Number(room.price_usd) || 0,
    },
    tenant: tenant
      ? {
          name: tenant.full_name,
          phone: tenant.phone || null,
          telegram: tenant.telegram || null,
          startDate: tenant.start_date ? new Date(tenant.start_date).toISOString().slice(0, 10) : null,
          leaseEnd: tenant.lease_end ? new Date(tenant.lease_end).toISOString().slice(0, 10) : null,
          depositUsd: Number(tenant.deposit_usd) || 0,
        }
      : null,
    invoices,
    meters,
    tickets,
    token,
  };

  return <TenantPortalView data={data} />;
}

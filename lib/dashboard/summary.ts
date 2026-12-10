import { sql } from '@/lib/neon/db';
import { shiftBillingMonth } from '@/lib/billing';

/**
 * Dashboard summary payload.
 *
 * Shared by the API route (`/api/dashboard/summary`) and the dashboard page,
 * which renders it on the server so the KPIs are in the first HTML response
 * instead of appearing after a client fetch.
 */
export interface DashboardRoom {
  id: string;
  room_number: string;
  floor: number | string | null;
  price_usd: number | string;
  status: string | null;
  room_type?: string | null;
  tenant_id: string | null;
  tenant_name: string | null;
  tenant_phone: string | null;
}

export interface DashboardInvoice {
  id: string;
  room_id: string;
  room_number: string;
  month_year: string;
  status: string;
  tenant_name: string | null;
  tenant_phone?: string | null;
  total_usd: number | string;
  total_khr: number | string;
  paid_amount_usd: number | string | null;
  paid_amount_khr: number | string | null;
  balance_usd: number | string | null;
  balance_khr: number | string | null;
  room_rent_usd?: number | string | null;
  electric_kwh?: number | string | null;
  electric_cost_khr?: number | string | null;
  water_m3?: number | string | null;
  water_cost_khr?: number | string | null;
  garbage_cost_khr?: number | string | null;
  payment_method?: string | null;
  paid_at?: string | null;
}

/** A row of the dashboard's recent-activity list (income or expense). */
export interface DashboardTransaction {
  id: string;
  type: 'income' | 'expense';
  title: string;
  tenantName?: string;
  category?: string;
  amountUsd: number;
  amountKhr: number;
  date: string;
  method: string | null;
}

export interface DashboardMaintenanceRequest {
  id: string;
  title: string | null;
  status: string;
  created_at?: string | null;
}

export interface DashboardSummary {
  month: string;
  property: {
    id: string;
    name: string;
    phone: string | null;
    abaAccountName: string;
    abaAccountNumber: string;
    exchangeRate: number;
    electricRateKhr: number;
    waterRateKhr: number;
    garbageFeeKhr: number;
  };
  occupancy: {
    totalRooms: number;
    occupiedRooms: number;
    vacantRooms: number;
    occupancyRate: number;
    expectedMonthlyRentUsd: number;
  };
  financials: {
    totalBilledUsd: number;
    totalBilledKhr: number;
    actualCollectedRevenueUsd: number;
    actualCollectedRevenueKhr: number;
    outstandingInvoicesTotalUsd: number;
    outstandingInvoicesTotalKhr: number;
    paidInvoicesCount: number;
    unpaidInvoicesCount: number;
    monthlyOperatingExpensesUsd: number;
    monthlyOperatingExpensesKhr: number;
    netCashFlowUsd: number;
    netCashFlowKhr: number;
  };
  revenueBreakdown: {
    rentUsd: number;
    rentKhr: number;
    electricityKwh: number;
    electricityCostKhr: number;
    electricityCostUsd: number;
    waterM3: number;
    waterCostKhr: number;
    waterCostUsd: number;
    garbageCostKhr: number;
    garbageCostUsd: number;
  };
  /**
   * Invoiced and collected totals per billing month, oldest first, for the
   * six months ending in `month`. Months with no invoices are present with
   * zeros so a trend chart has a continuous axis.
   */
  monthlyHistory: {
    month: string;
    billedUsd: number;
    collectedUsd: number;
    invoiceCount: number;
    paidInvoicesCount: number;
  }[];
  maintenance: {
    pendingCount: number;
    inProgressCount: number;
    recentRequests: DashboardMaintenanceRequest[];
  };
  recentTransactions: DashboardTransaction[];
  invoices: DashboardInvoice[];
  rooms: DashboardRoom[];
}

interface SummaryProperty {
  id: string;
  name: string;
  phone: string | null;
  aba_account_name?: string | null;
  aba_account_number?: string | null;
  electric_rate_khr?: number | null;
  water_rate_khr?: number | null;
  garbage_fee_khr?: number | null;
  exchange_rate?: number | null;
}

interface GetDashboardSummaryOptions {
  property: SummaryProperty;
  landlordId: string;
  isOwner: boolean;
  /** `YYYY-MM` billing month. */
  month: string;
}

export async function getDashboardSummary({
  property,
  landlordId,
  isOwner,
  month,
}: GetDashboardSummaryOptions): Promise<DashboardSummary> {
  const propertyId = property.id;
  const startDate = `${month}-01`;
  const exRate = property.exchange_rate || 4100;

  // The four reads are independent, so run them together: one round trip of
  // latency instead of four.
  const [rooms, invoices, expenses, maintenance, history] = await Promise.all([
    // 1. Rooms & occupancy
    sql`
      SELECT
        r.id,
        r.room_number,
        r.floor,
        r.price_usd,
        r.status,
        r.room_type,
        t.id as tenant_id,
        t.full_name as tenant_name,
        t.phone as tenant_phone
      FROM rooms r
      LEFT JOIN tenants t ON t.room_id = r.id AND LOWER(t.status) = 'active'
      WHERE r.property_id = ${propertyId}
        OR (${isOwner} AND r.landlord_id = ${landlordId})
      ORDER BY r.floor ASC, r.room_number ASC;
    `,

    // 2. Invoices for the month
    sql`
      SELECT
        inv.id,
        inv.invoice_number,
        inv.room_id,
        r.room_number,
        -- The tenant snapshot on the invoice wins: a past bill keeps the name it
        -- was issued to even after that tenant moves out.
        COALESCE(inv.tenant_name, t.full_name, 'Guest') as tenant_name,
        COALESCE(inv.tenant_phone, t.phone) as tenant_phone,
        inv.room_rent_usd,
        inv.electric_cost_khr,
        inv.water_cost_khr,
        inv.garbage_cost_khr,
        inv.total_usd,
        inv.total_khr,
        COALESCE(inv.paid_amount_usd, CASE WHEN inv.status = 'paid' THEN inv.total_usd ELSE 0.00 END) as paid_amount_usd,
        COALESCE(inv.paid_amount_khr, CASE WHEN inv.status = 'paid' THEN inv.total_khr ELSE 0.00 END) as paid_amount_khr,
        COALESCE(inv.balance_usd, CASE WHEN inv.status = 'paid' THEN 0.00 ELSE inv.total_usd END) as balance_usd,
        COALESCE(inv.balance_khr, CASE WHEN inv.status = 'paid' THEN 0.00 ELSE inv.total_khr END) as balance_khr,
        inv.status,
        COALESCE(inv.payment_method, 'Pending') as payment_method,
        inv.paid_at,
        inv.created_at,
        to_char(COALESCE(inv.due_date, (inv.month_year || '-01')::date), 'YYYY-MM-DD') as due_date,
        GREATEST(0, CURRENT_DATE - COALESCE(inv.due_date, (inv.month_year || '-01')::date))::int as days_past_due,
        COALESCE(m.electric_new - m.electric_old, 0) as electric_kwh,
        COALESCE(m.water_new - m.water_old, 0) as water_m3
      FROM invoices inv
      JOIN rooms r ON r.id = inv.room_id
      LEFT JOIN tenants t ON t.room_id = r.id AND LOWER(t.status) = 'active'
      LEFT JOIN meter_readings m ON m.room_id = r.id AND m.month_year = inv.month_year
      WHERE (inv.property_id = ${propertyId}
        OR (${isOwner} AND inv.landlord_id = ${landlordId}))
        AND inv.month_year = ${month}
      ORDER BY r.room_number ASC;
    `,

    // 3. Monthly expenses
    sql`
      SELECT
        e.id,
        e.category,
        e.description,
        e.amount_usd,
        e.amount_khr,
        e.expense_date,
        e.payment_method
      FROM expenses e
      WHERE e.property_id = ${propertyId}
        AND e.expense_date >= ${startDate}::date
        AND e.expense_date < (${startDate}::date + INTERVAL '1 month')
      ORDER BY e.expense_date DESC;
    `,

    // 4. Maintenance requests
    sql`
      SELECT
        m.id,
        m.room_id,
        r.room_number,
        m.issue_category,
        m.description,
        m.priority,
        m.status,
        m.estimated_cost,
        m.actual_cost,
        m.reported_at
      FROM maintenance_requests m
      LEFT JOIN rooms r ON r.id = m.room_id
      WHERE m.property_id = ${propertyId}
      ORDER BY m.reported_at DESC;
    `,

    // 5. Six-month invoiced vs collected history
    sql`
      SELECT
        inv.month_year,
        COALESCE(SUM(inv.total_usd), 0) AS billed_usd,
        COALESCE(SUM(
          COALESCE(inv.paid_amount_usd, CASE WHEN inv.status = 'paid' THEN inv.total_usd ELSE 0 END)
        ), 0) AS collected_usd,
        COUNT(*)::int AS invoice_count,
        (COUNT(*) FILTER (WHERE inv.status = 'paid'))::int AS paid_count
      FROM invoices inv
      WHERE (inv.property_id = ${propertyId}
        OR (${isOwner} AND inv.landlord_id = ${landlordId}))
        AND inv.month_year >= ${shiftBillingMonth(month, -5)}
        AND inv.month_year <= ${month}
      GROUP BY inv.month_year
      ORDER BY inv.month_year ASC;
    `,
  ]);

  // --- Occupancy ---
  const totalRooms = rooms.length;
  // Occupancy comes from an active tenant, not the stored status column: the
  // status can lag behind a tenant being deactivated or moved between rooms.
  const occupiedRooms = rooms.filter((r) => !!r.tenant_id).length;
  const vacantRooms = totalRooms - occupiedRooms;
  const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;
  const expectedMonthlyRentUsd = rooms
    .filter((r) => !!r.tenant_id)
    .reduce((sum, r) => sum + parseFloat(r.price_usd || 0), 0);

  // --- Financials ---
  const totalBilledUsd = invoices.reduce((sum, inv) => sum + parseFloat(inv.total_usd || 0), 0);
  const totalBilledKhr = invoices.reduce((sum, inv) => sum + parseFloat(inv.total_khr || 0), 0);
  const actualCollectedRevenueUsd = invoices.reduce((sum, inv) => sum + parseFloat(inv.paid_amount_usd || 0), 0);
  const actualCollectedRevenueKhr = invoices.reduce((sum, inv) => sum + parseFloat(inv.paid_amount_khr || 0), 0);
  const outstandingInvoicesTotalUsd = invoices.reduce((sum, inv) => sum + parseFloat(inv.balance_usd || 0), 0);
  const outstandingInvoicesTotalKhr = invoices.reduce((sum, inv) => sum + parseFloat(inv.balance_khr || 0), 0);

  const paidInvoicesCount = invoices.filter((inv) => inv.status === 'paid').length;
  const unpaidInvoicesCount = invoices.filter((inv) => inv.status !== 'paid').length;

  const totalRentComponentUsd = invoices.reduce((sum, inv) => sum + parseFloat(inv.room_rent_usd || 0), 0);
  const totalRentComponentKhr = totalRentComponentUsd * exRate;
  const totalElectricityKwh = invoices.reduce((sum, inv) => sum + parseFloat(inv.electric_kwh || 0), 0);
  const totalElectricityCostKhr = invoices.reduce((sum, inv) => sum + parseFloat(inv.electric_cost_khr || 0), 0);
  const totalElectricityCostUsd = Math.round((totalElectricityCostKhr / exRate) * 100) / 100;
  const totalWaterM3 = invoices.reduce((sum, inv) => sum + parseFloat(inv.water_m3 || 0), 0);
  const totalWaterCostKhr = invoices.reduce((sum, inv) => sum + parseFloat(inv.water_cost_khr || 0), 0);
  const totalWaterCostUsd = Math.round((totalWaterCostKhr / exRate) * 100) / 100;
  const totalGarbageCostKhr = invoices.reduce((sum, inv) => sum + parseFloat(inv.garbage_cost_khr || 0), 0);
  const totalGarbageCostUsd = Math.round((totalGarbageCostKhr / exRate) * 100) / 100;

  const monthlyOperatingExpensesUsd = expenses.reduce((sum, e) => sum + parseFloat(e.amount_usd || 0), 0);
  const monthlyOperatingExpensesKhr = expenses.reduce((sum, e) => sum + parseFloat(e.amount_khr || 0), 0);

  const netCashFlowUsd = actualCollectedRevenueUsd - monthlyOperatingExpensesUsd;
  const netCashFlowKhr = actualCollectedRevenueKhr - monthlyOperatingExpensesKhr;

  // --- Maintenance ---
  const pendingMaintenanceCount = maintenance.filter((m) => m.status === 'pending').length;
  const inProgressMaintenanceCount = maintenance.filter((m) => m.status === 'in_progress').length;

  // --- Billing history (six months ending in `month`) ---
  const monthlyHistory = Array.from({ length: 6 }, (_, index) => shiftBillingMonth(month, index - 5)).map(
    (billingMonth) => {
      const row = history.find((entry) => entry.month_year === billingMonth);
      return {
        month: billingMonth,
        billedUsd: Math.round(parseFloat(row?.billed_usd || 0) * 100) / 100,
        collectedUsd: Math.round(parseFloat(row?.collected_usd || 0) * 100) / 100,
        invoiceCount: Number(row?.invoice_count || 0),
        paidInvoicesCount: Number(row?.paid_count || 0),
      };
    }
  );

  // --- Recent activity (recent paid invoices + recent expenses) ---
  const recentPaidInvoices = invoices
    .filter((i) => i.status === 'paid' && i.paid_at)
    .map((i) => ({
      id: i.id,
      type: 'income' as const,
      title: `Room ${i.room_number} Rent & Utilities`,
      tenantName: i.tenant_name,
      amountUsd: parseFloat(i.paid_amount_usd),
      amountKhr: parseFloat(i.paid_amount_khr),
      date: i.paid_at,
      method: i.payment_method,
    }));

  const recentExpenseItems = expenses.slice(0, 5).map((e) => ({
    id: e.id,
    type: 'expense' as const,
    title: e.description,
    category: e.category,
    amountUsd: parseFloat(e.amount_usd),
    amountKhr: parseFloat(e.amount_khr),
    date: e.expense_date,
    method: e.payment_method,
  }));

  const recentTransactions = [...recentPaidInvoices, ...recentExpenseItems]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 6);

  return {
    month,
    property: {
      id: propertyId,
      name: property.name,
      phone: property.phone,
      abaAccountName: property.aba_account_name || '',
      abaAccountNumber: property.aba_account_number || '',
      exchangeRate: exRate,
      electricRateKhr: property.electric_rate_khr || 1000,
      waterRateKhr: property.water_rate_khr || 2000,
      garbageFeeKhr: property.garbage_fee_khr || 5000,
    },
    occupancy: {
      totalRooms,
      occupiedRooms,
      vacantRooms,
      occupancyRate,
      expectedMonthlyRentUsd: Math.round(expectedMonthlyRentUsd * 100) / 100,
    },
    financials: {
      totalBilledUsd: Math.round(totalBilledUsd * 100) / 100,
      totalBilledKhr: Math.round(totalBilledKhr),
      actualCollectedRevenueUsd: Math.round(actualCollectedRevenueUsd * 100) / 100,
      actualCollectedRevenueKhr: Math.round(actualCollectedRevenueKhr),
      outstandingInvoicesTotalUsd: Math.round(outstandingInvoicesTotalUsd * 100) / 100,
      outstandingInvoicesTotalKhr: Math.round(outstandingInvoicesTotalKhr),
      paidInvoicesCount,
      unpaidInvoicesCount,
      monthlyOperatingExpensesUsd: Math.round(monthlyOperatingExpensesUsd * 100) / 100,
      monthlyOperatingExpensesKhr: Math.round(monthlyOperatingExpensesKhr),
      netCashFlowUsd: Math.round(netCashFlowUsd * 100) / 100,
      netCashFlowKhr: Math.round(netCashFlowKhr),
    },
    revenueBreakdown: {
      rentUsd: Math.round(totalRentComponentUsd * 100) / 100,
      rentKhr: Math.round(totalRentComponentKhr),
      electricityKwh: totalElectricityKwh,
      electricityCostKhr: Math.round(totalElectricityCostKhr),
      electricityCostUsd: totalElectricityCostUsd,
      waterM3: totalWaterM3,
      waterCostKhr: Math.round(totalWaterCostKhr),
      waterCostUsd: totalWaterCostUsd,
      garbageCostKhr: Math.round(totalGarbageCostKhr),
      garbageCostUsd: totalGarbageCostUsd,
    },
    monthlyHistory,
    maintenance: {
      pendingCount: pendingMaintenanceCount,
      inProgressCount: inProgressMaintenanceCount,
      recentRequests: maintenance.slice(0, 3) as DashboardMaintenanceRequest[],
    },
    recentTransactions,
    invoices: invoices as unknown as DashboardInvoice[],
    rooms: rooms as unknown as DashboardRoom[],
  };
}

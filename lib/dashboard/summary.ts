import { sql } from '@/lib/neon/db';

/**
 * Dashboard summary payload.
 *
 * Shared by the API route (`/api/dashboard/summary`) and the dashboard page,
 * which renders it on the server so the KPIs are in the first HTML response
 * instead of appearing after a client fetch.
 */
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
  maintenance: {
    pendingCount: number;
    inProgressCount: number;
    recentRequests: any[];
  };
  recentTransactions: any[];
  invoices: any[];
  rooms: any[];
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
  /** `YYYY-MM` billing month. */
  month: string;
}

export async function getDashboardSummary({
  property,
  landlordId,
  month,
}: GetDashboardSummaryOptions): Promise<DashboardSummary> {
  const propertyId = property.id;
  const startDate = `${month}-01`;
  const exRate = property.exchange_rate || 4100;

  // The four reads are independent, so run them together: one round trip of
  // latency instead of four.
  const [rooms, invoices, expenses, maintenance] = await Promise.all([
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
      WHERE r.property_id = ${propertyId} OR r.landlord_id = ${landlordId}
      ORDER BY r.floor ASC, r.room_number ASC;
    `,

    // 2. Invoices for the month
    sql`
      SELECT
        inv.id,
        inv.invoice_number,
        inv.room_id,
        r.room_number,
        COALESCE(t.full_name, 'Guest') as tenant_name,
        t.phone as tenant_phone,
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
        COALESCE(m.electric_new - m.electric_old, 0) as electric_kwh,
        COALESCE(m.water_new - m.water_old, 0) as water_m3
      FROM invoices inv
      JOIN rooms r ON r.id = inv.room_id
      LEFT JOIN tenants t ON t.room_id = r.id AND LOWER(t.status) = 'active'
      LEFT JOIN meter_readings m ON m.room_id = r.id AND m.month_year = inv.month_year
      WHERE (inv.property_id = ${propertyId} OR inv.landlord_id = ${landlordId})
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
  ]);

  // --- Occupancy ---
  const totalRooms = rooms.length;
  const occupiedRooms = rooms.filter((r) => r.status === 'occupied').length;
  const vacantRooms = totalRooms - occupiedRooms;
  const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;
  const expectedMonthlyRentUsd = rooms
    .filter((r) => r.status === 'occupied')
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

  // --- Recent activity (recent paid invoices + recent expenses) ---
  const recentPaidInvoices = invoices
    .filter((i) => i.status === 'paid' && i.paid_at)
    .map((i) => ({
      id: i.id,
      type: 'income',
      title: `Room ${i.room_number} Rent & Utilities`,
      tenantName: i.tenant_name,
      amountUsd: parseFloat(i.paid_amount_usd),
      amountKhr: parseFloat(i.paid_amount_khr),
      date: i.paid_at,
      method: i.payment_method,
    }));

  const recentExpenseItems = expenses.slice(0, 5).map((e) => ({
    id: e.id,
    type: 'expense',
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
    maintenance: {
      pendingCount: pendingMaintenanceCount,
      inProgressCount: inProgressMaintenanceCount,
      recentRequests: maintenance.slice(0, 3),
    },
    recentTransactions,
    invoices,
    rooms,
  };
}

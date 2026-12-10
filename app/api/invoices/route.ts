import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { currentBillingMonth, isBillingMonth } from "@/lib/billing";
import { effectiveInvoiceStatus } from "@/lib/billing/invoice-status";
import { generateMonthlyInvoices } from "@/lib/billing/generate";

/** Columns shared by the room-history and month-list invoice queries. */
interface InvoiceRow {
  id: string;
  invoice_number: string;
  month_year: string;
  status: string | null;
  balance_usd: number | string | null;
  due_date: string | null;
}

// GET /api/invoices?month=YYYY-MM
export async function GET(req: Request) {
  try {
    const landlord = await getCurrentLandlord("payments");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { property, landlordId } = landlord;
    const { searchParams } = new URL(req.url);
    const monthParam = searchParams.get("month");
    const month = isBillingMonth(monthParam) ? monthParam : currentBillingMonth();
    const roomId = searchParams.get("roomId");

    // Room history: every invoice for one room, newest first.
    if (roomId) {
      const history = await sql`
        SELECT
          inv.id,
          inv.invoice_number,
          inv.month_year,
          inv.room_id,
          inv.total_usd,
          inv.total_khr,
          COALESCE(inv.balance_usd, CASE WHEN inv.status = 'paid' THEN 0.00 ELSE inv.total_usd END) as balance_usd,
          COALESCE(inv.paid_amount_usd, CASE WHEN inv.status = 'paid' THEN inv.total_usd ELSE 0.00 END) as paid_amount_usd,
          inv.status,
          COALESCE(inv.payment_method, 'Pending') as payment_method,
          inv.paid_at,
          -- The tenant the invoice was issued to, not whoever lives there now.
          COALESCE(inv.tenant_name, 'No tenant on record') as tenant_name,
          inv.tenant_phone,
          to_char(COALESCE(inv.due_date, (inv.month_year || '-01')::date), 'YYYY-MM-DD') as due_date,
          (SELECT COUNT(*)::int FROM payments p
            WHERE p.invoice_id = inv.id AND p.voided_at IS NULL) as payment_count
        FROM invoices inv
        WHERE inv.room_id = ${roomId}
          AND (inv.property_id = ${property.id}
            OR (${landlord.modules === null} AND inv.landlord_id = ${landlordId}))
        ORDER BY inv.month_year DESC
        LIMIT 24;
      `;

      return NextResponse.json({
        success: true,
        invoices: (history as InvoiceRow[]).map((invoice) => ({
          ...invoice,
          effective_status: effectiveInvoiceStatus({
            status: invoice.status,
            monthYear: invoice.month_year,
            balanceUsd: invoice.balance_usd,
            dueDate: invoice.due_date,
          }),
        })),
      });
    }

    const invoices = await sql`
      SELECT 
        inv.id,
        inv.invoice_number,
        inv.month_year,
        inv.room_id,
        r.room_number,
        r.floor,
        -- Snapshot first: an invoice keeps the name it was issued to.
        COALESCE(inv.tenant_name, t.full_name, 'No tenant') as tenant_name,
        COALESCE(inv.tenant_phone, t.phone, '—') as tenant_phone,
        inv.tenant_id,
        inv.room_rent_usd,
        inv.electric_cost_khr,
        inv.water_cost_khr,
        inv.garbage_cost_khr,
        inv.total_khr,
        inv.total_usd,
        COALESCE(inv.paid_amount_usd, CASE WHEN inv.status = 'paid' THEN inv.total_usd ELSE 0.00 END) as paid_amount_usd,
        COALESCE(inv.paid_amount_khr, CASE WHEN inv.status = 'paid' THEN inv.total_khr ELSE 0.00 END) as paid_amount_khr,
        COALESCE(inv.balance_usd, CASE WHEN inv.status = 'paid' THEN 0.00 ELSE inv.total_usd END) as balance_usd,
        COALESCE(inv.balance_khr, CASE WHEN inv.status = 'paid' THEN 0.00 ELSE inv.total_khr END) as balance_khr,
        inv.status,
        COALESCE(inv.payment_method, 'Pending') as payment_method,
        inv.notes,
        inv.paid_at,
        inv.created_at,
        to_char(COALESCE(inv.due_date, (inv.month_year || '-01')::date), 'YYYY-MM-DD') as due_date,
        inv.late_fee_usd,
        GREATEST(0, CURRENT_DATE - COALESCE(inv.due_date, (inv.month_year || '-01')::date))::int as days_past_due,
        (SELECT COUNT(*)::int FROM payments p
          WHERE p.invoice_id = inv.id AND p.voided_at IS NULL) as payment_count,
        (SELECT p.receipt_number FROM payments p
          WHERE p.invoice_id = inv.id AND p.voided_at IS NULL
          ORDER BY p.received_at DESC, p.created_at DESC LIMIT 1) as last_receipt_number,
        COALESCE(m.electric_new - m.electric_old, 0) as electricity_kwh,
        COALESCE(m.water_new - m.water_old, 0) as water_m3
      FROM invoices inv
      JOIN rooms r ON r.id = inv.room_id
      LEFT JOIN tenants t ON t.room_id = r.id AND LOWER(t.status) = 'active'
      LEFT JOIN meter_readings m ON m.room_id = r.id AND m.month_year = inv.month_year
      WHERE (inv.property_id = ${property.id}
          OR (${landlord.modules === null} AND inv.landlord_id = ${landlordId}))
        AND inv.month_year = ${month}
      ORDER BY r.room_number ASC, inv.created_at DESC;
    `;

    const derivedInvoices = (invoices as InvoiceRow[]).map((invoice) => ({
      ...invoice,
      effective_status: effectiveInvoiceStatus({
        status: invoice.status,
        monthYear: invoice.month_year,
        balanceUsd: invoice.balance_usd,
        dueDate: invoice.due_date,
      }),
    }));

    return NextResponse.json({
      success: true,
      invoices: derivedInvoices,
      rates: {
        exchangeRate: property.exchange_rate || 4100,
        electricRateKhr: property.electric_rate_khr || 1000,
        waterRateKhr: property.water_rate_khr || 2000,
        garbageFeeKhr: property.garbage_fee_khr || 5000,
      },
      property,
    });
  } catch (error) {
    console.error("Error fetching invoices:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

// POST /api/invoices - Generate invoices for all occupied rooms for a month
export async function POST(req: Request) {
  try {
    const landlord = await getCurrentLandlord("payments");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { property, landlordId } = landlord;
    const body = await req.json().catch(() => ({}));
    const month = isBillingMonth(body?.month) ? body.month : currentBillingMonth();

    const result = await generateMonthlyInvoices({
      property,
      landlordId,
      month,
      isOwner: landlord.modules === null,
    });

    return NextResponse.json({
      success: true,
      message: `Generated ${result.generated} and updated ${result.updated} invoice(s) for ${month}.`,
      count: result.generated,
      updated: result.updated,
    });
  } catch (error) {
    console.error("Error bulk generating invoices:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

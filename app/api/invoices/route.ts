import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { currentBillingMonth, isBillingMonth } from "@/lib/billing";
import { effectiveInvoiceStatus } from "@/lib/billing/invoice-status";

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
          inv.paid_at
        FROM invoices inv
        WHERE inv.room_id = ${roomId}
          AND (inv.property_id = ${property.id} OR inv.landlord_id = ${landlordId})
        ORDER BY inv.month_year DESC
        LIMIT 24;
      `;

      return NextResponse.json({
        success: true,
        invoices: (history as any[]).map((invoice) => ({
          ...invoice,
          effective_status: effectiveInvoiceStatus({
            status: invoice.status,
            monthYear: invoice.month_year,
            balanceUsd: invoice.balance_usd,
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
        COALESCE(t.full_name, 'No Tenant') as tenant_name,
        COALESCE(t.phone, '—') as tenant_phone,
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
        COALESCE(m.electric_new - m.electric_old, 0) as electricity_kwh,
        COALESCE(m.water_new - m.water_old, 0) as water_m3
      FROM invoices inv
      JOIN rooms r ON r.id = inv.room_id
      LEFT JOIN tenants t ON t.room_id = r.id AND LOWER(t.status) = 'active'
      LEFT JOIN meter_readings m ON m.room_id = r.id AND m.month_year = inv.month_year
      WHERE (inv.property_id = ${property.id} OR inv.landlord_id = ${landlordId})
        AND inv.month_year = ${month}
      ORDER BY r.room_number ASC, inv.created_at DESC;
    `;

    const derivedInvoices = (invoices as any[]).map((invoice) => ({
      ...invoice,
      effective_status: effectiveInvoiceStatus({
        status: invoice.status,
        monthYear: invoice.month_year,
        balanceUsd: invoice.balance_usd,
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
  } catch (error: any) {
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
    const body = await req.json();
    const month = isBillingMonth(body?.month) ? body.month : currentBillingMonth();

    const exRate = property.exchange_rate || 4100;
    const elRate = property.electric_rate_khr || 1000;
    const wtRate = property.water_rate_khr || 2000;
    const gbRate = property.garbage_fee_khr || 5000;
    const fixedFees = Array.isArray(property.fixed_fees) ? property.fixed_fees : [];
    const fixedFeesUsd = fixedFees.reduce(
      (sum, fee) => sum + (Number(fee?.amountUsd) || 0),
      0
    );
    const fixedFeesNote = fixedFees.length
      ? fixedFees
          .map((fee) => `${fee.label} $${(Number(fee?.amountUsd) || 0).toFixed(2)}`)
          .join(', ')
      : null;

    // Fetch all occupied rooms and their meter readings for this month
    const occupiedRooms = await sql`
      SELECT 
        r.id as room_id,
        r.room_number,
        r.price_usd,
        t.id as tenant_id,
        t.full_name as tenant_name,
        COALESCE(m.electric_new - m.electric_old, 0) as electric_used,
        COALESCE(m.water_new - m.water_old, 0) as water_used
      FROM rooms r
      LEFT JOIN tenants t ON t.room_id = r.id AND LOWER(t.status) = 'active'
      LEFT JOIN meter_readings m ON m.room_id = r.id AND m.month_year = ${month}
      WHERE (r.property_id = ${property.id} OR r.landlord_id = ${landlordId})
        AND t.id IS NOT NULL;
    `;

    let generatedCount = 0;

    for (const item of occupiedRooms) {
      const rentUsd =
        Number(item.price_usd) || Number(property.default_rent_usd) || 65;
      const rentKhr = rentUsd * exRate;
      const elCostKhr = item.electric_used * elRate;
      const wtCostKhr = item.water_used * wtRate;
      const totalKhr = rentKhr + elCostKhr + wtCostKhr + gbRate + fixedFeesUsd * exRate;
      const totalUsd = Math.round((totalKhr / exRate) * 100) / 100;
      const invNum = `INV-${month.replace('-', '')}-${property.id.slice(0, 8)}-${item.room_number.replace(/\D/g, '') || item.room_id.slice(0, 8)}`;

      const inserted = await sql`
        INSERT INTO invoices (
          property_id,
          landlord_id,
          room_id,
          invoice_number,
          month_year,
          room_rent_usd,
          electric_cost_khr,
          water_cost_khr,
          garbage_cost_khr,
          total_khr,
          total_usd,
          paid_amount_usd,
          paid_amount_khr,
          balance_usd,
          balance_khr,
          status,
          payment_method,
          notes
        )
        VALUES (
          ${property.id},
          ${landlordId},
          ${item.room_id},
          ${invNum},
          ${month},
          ${rentUsd},
          ${elCostKhr},
          ${wtCostKhr},
          ${gbRate},
          ${totalKhr},
          ${totalUsd},
          0.00,
          0.00,
          ${totalUsd},
          ${totalKhr},
          'pending',
          'Pending',
          ${fixedFeesNote}
        )
        ON CONFLICT (invoice_number) DO NOTHING
        RETURNING id;
      `;
      if (inserted.length > 0) {
        generatedCount++;
      }
    }

    return NextResponse.json({
      success: true,
      message: `Generated invoices for ${generatedCount} occupied room(s) for ${month}!`,
      count: generatedCount,
    });
  } catch (error: any) {
    console.error("Error bulk generating invoices:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";

// GET /api/payments/alerts?status=unmatched — PayWay alerts for review
export async function GET(req: Request) {
  try {
    const landlord = await getCurrentLandlord("payments");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const status = new URL(req.url).searchParams.get("status");
    const alerts = await sql`
      SELECT
        a.id,
        a.amount_usd,
        a.amount_khr,
        a.currency,
        a.transaction_ref,
        a.raw_text,
        a.status,
        a.received_at,
        a.matched_at,
        a.invoice_id,
        inv.invoice_number,
        inv.month_year,
        r.room_number,
        inv.balance_usd AS invoice_balance_usd
      FROM payment_alerts a
      JOIN properties p ON p.id = a.property_id
      LEFT JOIN invoices inv ON inv.id = a.invoice_id
      LEFT JOIN rooms r ON r.id = inv.room_id
      WHERE p.landlord_id = ${landlord.landlordId}
        AND (${landlord.modules === null} OR p.id = ${landlord.property.id})
        AND (${status || null}::text IS NULL OR a.status = ${status})
      ORDER BY a.received_at DESC
      LIMIT 50;
    `;

    const counts = await sql`
      SELECT status, COUNT(*)::int AS count
      FROM payment_alerts a
      JOIN properties p ON p.id = a.property_id
      WHERE p.landlord_id = ${landlord.landlordId}
        AND (${landlord.modules === null} OR p.id = ${landlord.property.id})
      GROUP BY status;
    `;

    const openInvoices = await sql`
      SELECT
        inv.id,
        inv.invoice_number,
        inv.month_year,
        r.room_number,
        COALESCE(inv.balance_usd, inv.total_usd) AS balance_usd
      FROM invoices inv
      JOIN rooms r ON r.id = inv.room_id
      JOIN properties p ON p.id = COALESCE(inv.property_id, r.property_id)
      WHERE p.landlord_id = ${landlord.landlordId}
        AND (${landlord.modules === null} OR p.id = ${landlord.property.id})
        AND LOWER(COALESCE(inv.status, 'unpaid')) <> 'paid'
        AND COALESCE(inv.balance_usd, inv.total_usd) > 0
      ORDER BY inv.month_year DESC, r.room_number ASC
      LIMIT 60;
    `;

    return NextResponse.json({
      success: true,
      alerts,
      openInvoices,
      counts,
      webhookConfigured: !!process.env.PAYWAY_WEBHOOK_SECRET,
    });
  } catch (error: any) {
    console.error("Error fetching payment alerts:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

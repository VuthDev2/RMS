import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { generateMonthlyInvoices, type BillingProperty } from "@/lib/billing/generate";
import { isAuthorizedCron, todayIn } from "@/lib/automation";

/**
 * GET /api/cron/billing
 *
 * Raises the month's invoices for every property whose billing day is today.
 * Runs once a day (see vercel.json) and is safe to re-run: generation upserts,
 * so a second run updates rather than duplicating, and never disturbs payments
 * or an applied late fee.
 *
 * Query params:
 *   ?propertyId=<uuid>   target one property
 *   ?day=<1-28>          pretend it is that billing day (manual catch-up)
 *
 * Authenticated with `Authorization: Bearer $CRON_SECRET`, which Vercel sends
 * automatically for its own cron invocations.
 */
export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const today = todayIn();
    const month = today.slice(0, 7);
    const dayParam = searchParams.get("day");
    const day = dayParam ? Math.min(28, Math.max(1, parseInt(dayParam, 10) || 1)) : Number(today.slice(8, 10));
    const propertyId = searchParams.get("propertyId");

    const properties = propertyId
      ? await sql`SELECT id, landlord_id, billing_day FROM properties WHERE id = ${propertyId};`
      : await sql`SELECT id, landlord_id, billing_day FROM properties;`;

    const due = properties.filter((property) => (Number(property.billing_day) || 1) === day);

    const results: Array<{
      propertyId: string;
      month: string;
      generated: number;
      updated: number;
    }> = [];

    for (const property of due) {
      const row = await sql`SELECT * FROM properties WHERE id = ${property.id} LIMIT 1;`;
      if (row.length === 0) continue;

      const generated = await generateMonthlyInvoices({
        property: row[0] as BillingProperty,
        landlordId: String(row[0].landlord_id),
        month,
        isOwner: true,
      });

      await sql`
        INSERT INTO reminder_log (property_id, kind, sent_on, invoice_count, ok)
        VALUES (${property.id}, 'billing_generated', ${today}::date, ${generated.generated}, true)
        ON CONFLICT (property_id, kind, sent_on) DO UPDATE SET
          invoice_count = reminder_log.invoice_count + EXCLUDED.invoice_count;
      `;

      results.push({ propertyId: property.id, month, ...generated });
    }

    return NextResponse.json({
      success: true,
      date: today,
      billingDay: day,
      checked: properties.length,
      due: due.length,
      results,
    });
  } catch (error) {
    console.error("Error running scheduled billing:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

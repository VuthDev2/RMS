import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";

export type AgingBucket = "current" | "1-30" | "31-60" | "61-90" | "90+";

/** Raw SQL row: numeric columns arrive as strings from Postgres. */
interface AgingRowInput {
  id: string;
  invoice_number: string;
  room_number: string;
  tenant_name: string;
  tenant_phone: string | null;
  month_year: string;
  due_date: string | null;
  days_past_due: number | string | null;
  balance_usd: number | string | null;
  balance_khr: number | string | null;
}

export interface AgingRow {
  invoiceId: string;
  invoiceNumber: string;
  roomNumber: string;
  tenantName: string;
  tenantPhone: string | null;
  monthYear: string;
  dueDate: string;
  daysPastDue: number;
  bucket: AgingBucket;
  balanceUsd: number;
  balanceKhr: number;
}

function bucketFor(daysPastDue: number): AgingBucket {
  if (daysPastDue <= 0) return "current";
  if (daysPastDue <= 30) return "1-30";
  if (daysPastDue <= 60) return "31-60";
  if (daysPastDue <= 90) return "61-90";
  return "90+";
}

/**
 * GET /api/reports/aging
 *
 * Every invoice that still carries a balance, aged by days past its due date.
 * This is the collections worklist: bucketed totals first, then the rows,
 * oldest debt first.
 */
export async function GET() {
  try {
    const landlord = await getCurrentLandlord("reports");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { property, landlordId } = landlord;

    const rows = await sql`
      SELECT
        inv.id,
        inv.invoice_number,
        r.room_number,
        COALESCE(inv.tenant_name, t.full_name, 'No tenant') AS tenant_name,
        COALESCE(inv.tenant_phone, t.phone) AS tenant_phone,
        inv.month_year,
        -- Formatted in SQL: a DATE arrives as local midnight, and slicing an ISO
        -- string would shift it back a day in +07:00.
        to_char(COALESCE(inv.due_date, (inv.month_year || '-01')::date), 'YYYY-MM-DD') AS due_date,
        GREATEST(0, CURRENT_DATE - COALESCE(inv.due_date, (inv.month_year || '-01')::date))::int AS days_past_due,
        COALESCE(inv.balance_usd, CASE WHEN LOWER(inv.status) = 'paid' THEN 0 ELSE inv.total_usd END) AS balance_usd,
        COALESCE(inv.balance_khr, CASE WHEN LOWER(inv.status) = 'paid' THEN 0 ELSE inv.total_khr END) AS balance_khr
      FROM invoices inv
      JOIN rooms r ON r.id = inv.room_id
      LEFT JOIN tenants t ON t.id = inv.tenant_id
      WHERE (inv.property_id = ${property.id}
          OR (${landlord.modules === null} AND inv.landlord_id = ${landlordId}))
        AND COALESCE(inv.balance_usd, CASE WHEN LOWER(inv.status) = 'paid' THEN 0 ELSE inv.total_usd END) > 0.005
      ORDER BY days_past_due DESC, r.room_number ASC;
    `;

    const buckets: Record<AgingBucket, { count: number; totalUsd: number; totalKhr: number }> = {
      current: { count: 0, totalUsd: 0, totalKhr: 0 },
      "1-30": { count: 0, totalUsd: 0, totalKhr: 0 },
      "31-60": { count: 0, totalUsd: 0, totalKhr: 0 },
      "61-90": { count: 0, totalUsd: 0, totalKhr: 0 },
      "90+": { count: 0, totalUsd: 0, totalKhr: 0 },
    };

    const agingRows: AgingRow[] = (rows as AgingRowInput[]).map((row) => {
      const daysPastDue = Number(row.days_past_due) || 0;
      const bucket = bucketFor(daysPastDue);
      const balanceUsd = Number(row.balance_usd) || 0;
      const balanceKhr = Number(row.balance_khr) || 0;

      buckets[bucket].count += 1;
      buckets[bucket].totalUsd += balanceUsd;
      buckets[bucket].totalKhr += balanceKhr;

      return {
        invoiceId: row.id,
        invoiceNumber: row.invoice_number,
        roomNumber: row.room_number,
        tenantName: row.tenant_name,
        tenantPhone: row.tenant_phone,
        monthYear: row.month_year,
        dueDate: String(row.due_date).slice(0, 10),
        daysPastDue,
        bucket,
        balanceUsd: Math.round(balanceUsd * 100) / 100,
        balanceKhr: Math.round(balanceKhr),
      };
    });

    for (const key of Object.keys(buckets) as AgingBucket[]) {
      buckets[key].totalUsd = Math.round(buckets[key].totalUsd * 100) / 100;
      buckets[key].totalKhr = Math.round(buckets[key].totalKhr);
    }

    const totalOutstandingUsd = Math.round(
      Object.values(buckets).reduce((sum, bucket) => sum + bucket.totalUsd, 0) * 100
    ) / 100;
    const overdueUsd = Math.round(
      (totalOutstandingUsd - buckets.current.totalUsd) * 100
    ) / 100;

    return NextResponse.json({
      success: true,
      buckets,
      rows: agingRows,
      totals: {
        invoiceCount: agingRows.length,
        outstandingUsd: totalOutstandingUsd,
        overdueUsd,
      },
    });
  } catch (error) {
    console.error("Error building aging report:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { recomputeInvoice, roundMoney } from "@/lib/billing/ledger";

/**
 * POST /api/invoices/late-fees
 *
 * Applies the property's late-fee policy to every overdue invoice that has not
 * been charged yet. One charge per invoice: `late_fee_applied_at` is the guard,
 * so running it twice (or from a scheduler later) is harmless.
 *
 * Policy lives on the property:
 *   late_fee_type  'none' | 'flat' | 'percent'
 *   late_fee_value flat amount in USD, or a percentage of the open balance
 *   grace_days     days after the due date before a fee applies
 *   late_fee_cap_usd  optional ceiling
 */
export async function POST() {
  try {
    const landlord = await getCurrentLandlord("payments");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const property = landlord.property;
    const feeType = String(property.late_fee_type || "none").toLowerCase();
    if (feeType !== "flat" && feeType !== "percent") {
      return NextResponse.json({
        success: true,
        applied: 0,
        totalUsd: 0,
        message: "No late-fee policy is configured for this property.",
      });
    }

    const graceDays = Math.max(0, Number(property.grace_days) || 0);
    const feeValue = Math.max(0, Number(property.late_fee_value) || 0);
    const capUsd = property.late_fee_cap_usd === null || property.late_fee_cap_usd === undefined
      ? null
      : Number(property.late_fee_cap_usd);
    const exRate = Number(property.exchange_rate) || 4100;

    const eligible = await sql`
      SELECT id, total_usd, total_khr,
             COALESCE(balance_usd, CASE WHEN LOWER(status) = 'paid' THEN 0 ELSE total_usd END) AS balance_usd
      FROM invoices
      WHERE property_id = ${property.id}
        AND COALESCE(balance_usd, CASE WHEN LOWER(status) = 'paid' THEN 0 ELSE total_usd END) > 0.005
        AND late_fee_applied_at IS NULL
        AND COALESCE(due_date, (month_year || '-01')::date) + ${graceDays}::int < CURRENT_DATE;
    `;

    let applied = 0;
    let totalUsd = 0;

    for (const invoice of eligible) {
      const balance = Number(invoice.balance_usd) || 0;
      let fee = feeType === "percent" ? (balance * feeValue) / 100 : feeValue;
      if (capUsd !== null && capUsd > 0) fee = Math.min(fee, capUsd);
      fee = roundMoney(fee);
      if (fee <= 0) continue;

      await sql`
        UPDATE invoices
        SET
          total_usd = total_usd + ${fee},
          total_khr = total_khr + ${Math.round(fee * exRate)},
          late_fee_usd = late_fee_usd + ${fee},
          late_fee_applied_at = now()
        WHERE id = ${invoice.id};
      `;
      await sql`
        INSERT INTO invoice_lines (
          invoice_id, property_id, kind, description,
          amount_usd, amount_khr, source
        )
        VALUES (
          ${invoice.id}, ${property.id}, 'late_fee', 'Late fee',
          ${fee}, ${Math.round(fee * exRate)}, 'late_fee'
        );
      `;
      await recomputeInvoice(invoice.id as string);
      applied++;
      totalUsd = roundMoney(totalUsd + fee);
    }

    return NextResponse.json({
      success: true,
      applied,
      totalUsd,
      message:
        applied > 0
          ? `Late fees applied to ${applied} invoice(s), $${totalUsd.toFixed(2)} total.`
          : "No invoices were eligible for a late fee.",
    });
  } catch (error) {
    console.error("Error applying late fees:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

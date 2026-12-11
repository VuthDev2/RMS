import { sql } from "@/lib/neon/db";
import { billingDueDate, invoiceNumberFor } from "@/lib/billing/invoice";
import { roundMoney } from "@/lib/billing/ledger";
import { replaceGeneratedInvoiceLines } from "@/lib/billing/lines";
import { prorateMonthlyRent } from "@/lib/billing/prorate";
import { normalizeTariffMode, utilityCostKhr } from "@/lib/billing/tariffs";

/**
 * Monthly invoice generation — the one implementation.
 *
 * Shared by the "Generate invoices" button and the scheduled job, so a bill
 * raised at 8am by the scheduler is byte-for-byte the bill the button would
 * have raised. Regenerating updates an existing invoice (a corrected meter
 * reading has to reach a bill that was already issued) while preserving what
 * has been paid and any late fee already applied.
 */

export interface BillingProperty {
  id: string;
  billing_day?: number | null;
  exchange_rate?: number | null;
  electric_rate_khr?: number | null;
  water_rate_khr?: number | null;
  garbage_fee_khr?: number | null;
  default_rent_usd?: number | null;
  first_bill_include_utilities?: boolean | null;
  fixed_fees?: Array<{ label: string; amountUsd: number }> | null;
  /** 'flat' (default) | 'edc_tiered' — official EDC blocks instead of the flat building rate. */
  electric_tariff_mode?: string | null;
  /** 'flat' (default) | 'ppwsa_tiered' — official PPWSA blocks instead of the flat building rate. */
  water_tariff_mode?: string | null;
}

export interface GenerateResult {
  generated: number;
  updated: number;
}

export async function generateMonthlyInvoices(input: {
  property: BillingProperty;
  landlordId: string;
  /** `YYYY-MM` */
  month: string;
  /** Owner scope falls back to `landlord_id` for legacy rows. */
  isOwner: boolean;
}): Promise<GenerateResult> {
  const { property, landlordId, month, isOwner } = input;

  const exRate = property.exchange_rate || 4100;
  const elRate = property.electric_rate_khr || 1000;
  const wtRate = property.water_rate_khr || 2000;
  const gbRate = property.garbage_fee_khr || 5000;
  const dueDate = billingDueDate(month, property.billing_day);
  const fixedFees = Array.isArray(property.fixed_fees) ? property.fixed_fees : [];
  const fixedFeesUsd = fixedFees.reduce((sum, fee) => sum + (Number(fee?.amountUsd) || 0), 0);

  const occupiedRooms = await sql`
    SELECT
      r.id as room_id,
      r.room_number,
      r.price_usd,
      t.id as tenant_id,
      t.full_name as tenant_name,
      t.phone as tenant_phone,
      COALESCE(m.electric_new - m.electric_old, 0) as electric_used,
      COALESCE(m.water_new - m.water_old, 0) as water_used,
      EXISTS (
        SELECT 1 FROM invoices prior
        WHERE prior.room_id = r.id AND prior.month_year < ${month}
      ) as has_prior_invoice,
      tx.id as tenancy_id,
      tx.rent_usd as tenancy_rent_usd,
      COALESCE(tx.start_date, t.start_date) as tenancy_start
    FROM rooms r
    LEFT JOIN tenants t ON t.room_id = r.id AND LOWER(t.status) = 'active'
    LEFT JOIN meter_readings m ON m.room_id = r.id AND m.month_year = ${month}
    LEFT JOIN LATERAL (
      SELECT x.id, x.start_date, x.rent_usd FROM tenancies x
      WHERE x.room_id = r.id AND x.status = 'active'
      LIMIT 1
    ) tx ON true
    WHERE (r.property_id = ${property.id}
        OR (${isOwner} AND r.landlord_id = ${landlordId}))
      AND t.id IS NOT NULL;
  `;

  let generated = 0;
  let updated = 0;

  const elMode = normalizeTariffMode(property.electric_tariff_mode);
  const wtMode = normalizeTariffMode(property.water_tariff_mode);

  for (const item of occupiedRooms) {
    // The tenancy's agreed rent wins over today's room price: a room repriced
    // mid-lease must not quietly re-bill a sitting tenant. Legacy tenancies
    // backfilled with rent 0 fall through to the room price.
    const monthlyRentUsd =
      Number(item.tenancy_rent_usd) > 0
        ? Number(item.tenancy_rent_usd)
        : Number(item.price_usd) || Number(property.default_rent_usd) || 65;
    // A tenant who moved in mid-month pays only for the days they have the room.
    const proration = prorateMonthlyRent(monthlyRentUsd, month, item.tenancy_start);
    const rentUsd = proration.rentUsd;
    const rentKhr = rentUsd * exRate;
    // The property may bill the first invoice as rent only; utilities start
    // from the next month. Default (unset) is to include them.
    const includeUtilities =
      property.first_bill_include_utilities !== false || item.has_prior_invoice === true;
    const elCostKhr = includeUtilities
      ? utilityCostKhr({ usage: Number(item.electric_used) || 0, mode: elMode, flatRateKhr: elRate, kind: "electric" })
      : 0;
    const wtCostKhr = includeUtilities
      ? utilityCostKhr({ usage: Number(item.water_used) || 0, mode: wtMode, flatRateKhr: wtRate, kind: "water" })
      : 0;
    const garbageKhr = includeUtilities ? gbRate : 0;
    const totalKhr = rentKhr + elCostKhr + wtCostKhr + garbageKhr + fixedFeesUsd * exRate;
    const totalUsd = Math.round((totalKhr / exRate) * 100) / 100;
    const invNum = invoiceNumberFor(property.id, item.room_id, month);
    const notes =
      [
        proration.prorated
          ? `Rent prorated: ${proration.billableDays}/${proration.daysInMonth} days`
          : null,
      ]
        .filter(Boolean)
        .join(" | ") || null;

    const upserted = await sql`
      INSERT INTO invoices (
        property_id,
        landlord_id,
        room_id,
        tenancy_id,
        tenant_id,
        tenant_name,
        tenant_phone,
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
        due_date,
        notes
      )
      VALUES (
        ${property.id},
        ${landlordId},
        ${item.room_id},
        ${item.tenancy_id},
        ${item.tenant_id},
        ${item.tenant_name},
        ${item.tenant_phone},
        ${invNum},
        ${month},
        ${rentUsd},
        ${elCostKhr},
        ${wtCostKhr},
        ${garbageKhr},
        ${totalKhr},
        ${totalUsd},
        0.00,
        0.00,
        ${totalUsd},
        ${totalKhr},
        'pending',
        'Pending',
        ${dueDate},
        ${notes}
      )
      ON CONFLICT (room_id, month_year) DO UPDATE SET
        room_rent_usd = EXCLUDED.room_rent_usd,
        electric_cost_khr = EXCLUDED.electric_cost_khr,
        water_cost_khr = EXCLUDED.water_cost_khr,
        garbage_cost_khr = EXCLUDED.garbage_cost_khr,
        total_usd = EXCLUDED.total_usd + invoices.late_fee_usd,
        total_khr = EXCLUDED.total_khr + ROUND(invoices.late_fee_usd * ${exRate}),
        tenancy_id = COALESCE(EXCLUDED.tenancy_id, invoices.tenancy_id),
        tenant_id = EXCLUDED.tenant_id,
        tenant_name = EXCLUDED.tenant_name,
        tenant_phone = EXCLUDED.tenant_phone,
        due_date = COALESCE(invoices.due_date, EXCLUDED.due_date),
        notes = EXCLUDED.notes
      RETURNING id, (xmax = 0) AS inserted;
    `;

    if (upserted.length > 0) {
      if (upserted[0].inserted) generated++;
      else updated++;
      await replaceGeneratedInvoiceLines(
        upserted[0].id as string,
        property.id,
        exRate,
        [
          { kind: "rent", description: "Monthly rent", amountUsd: rentUsd, amountKhr: Math.round(rentKhr) },
          { kind: "electric", description: "Electricity", amountUsd: Math.round((elCostKhr / exRate) * 100) / 100, amountKhr: elCostKhr },
          { kind: "water", description: "Water", amountUsd: Math.round((wtCostKhr / exRate) * 100) / 100, amountKhr: wtCostKhr },
          { kind: "garbage", description: "Garbage", amountUsd: Math.round((garbageKhr / exRate) * 100) / 100, amountKhr: garbageKhr },
          ...fixedFees
            .map((fee, index) => {
              const amountUsd = roundMoney(Number(fee?.amountUsd) || 0);
              return amountUsd > 0
                ? {
                    kind: "fixed_fee" as const,
                    description: String(fee?.label || "Fixed fee").trim().slice(0, 500),
                    amountUsd,
                    amountKhr: Math.round(amountUsd * exRate),
                    sourceKey: `fixed_fee:${index}`,
                  }
                : null;
            })
            .filter((line): line is NonNullable<typeof line> => line !== null),
        ]
      );
    }
  }

  return { generated, updated };
}

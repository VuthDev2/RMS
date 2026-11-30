import { sql } from "@/lib/neon/db";
import { shiftBillingMonth, currentBillingMonth } from "@/lib/billing";

export interface PaymentInput {
  propertyId: string;
  amount: number;
  currency: "USD" | "KHR";
  transactionRef?: string | null;
  rawText?: string | null;
}

export interface PaymentResult {
  matched: boolean;
  duplicate?: boolean;
  invoiceId: string | null;
  alertId: string | null;
  amountUsd: number;
  reason?: string;
}

/**
 * Record a payment alert and try to settle the matching invoice.
 *
 * Matching follows one rule: an open invoice of the same property whose
 * outstanding balance equals the paid amount. If several qualify the oldest
 * month wins, so the money clears the longest-overdue bill first. Anything that
 * does not match is kept for the landlord to review by hand.
 */
export async function recordPayment(input: PaymentInput): Promise<PaymentResult> {
  const properties = await sql`
    SELECT exchange_rate FROM properties WHERE id = ${input.propertyId} LIMIT 1;
  `;
  if (properties.length === 0) {
    return { matched: false, invoiceId: null, alertId: null, amountUsd: 0, reason: "Property not found" };
  }

  const exchangeRate = Number(properties[0].exchange_rate) || 4100;
  const amount = Number(input.amount) || 0;
  if (amount <= 0) {
    return { matched: false, invoiceId: null, alertId: null, amountUsd: 0, reason: "Amount must be positive" };
  }

  const amountUsd = input.currency === "KHR" ? amount / exchangeRate : amount;
  const amountKhr = input.currency === "KHR" ? amount : amount * exchangeRate;
  const roundedUsd = Math.round(amountUsd * 100) / 100;

  const since = shiftBillingMonth(currentBillingMonth(), -4);
  const transactionResults = await sql.transaction((tx) => [
    tx`
      WITH claimed AS (
        INSERT INTO payment_alerts (
          property_id, invoice_id, amount_usd, amount_khr, currency,
          transaction_ref, raw_text, status, matched_at
        )
        VALUES (
          ${input.propertyId},
          NULL,
          ${roundedUsd},
          ${amountKhr},
          ${input.currency},
          ${input.transactionRef || null},
          ${input.rawText || null},
          'unmatched',
          NULL
        )
        ON CONFLICT DO NOTHING
        RETURNING id
      ),
      candidate AS (
        SELECT inv.id
        FROM invoices inv
        CROSS JOIN claimed
        WHERE inv.property_id = ${input.propertyId}
          AND LOWER(COALESCE(inv.status, 'unpaid')) <> 'paid'
          AND inv.month_year >= ${since}
          AND ABS(
            COALESCE(
              inv.balance_usd,
              CASE WHEN LOWER(COALESCE(inv.status, '')) = 'paid' THEN 0 ELSE inv.total_usd END
            ) - ${roundedUsd}
          ) < 0.02
        ORDER BY inv.month_year ASC, inv.created_at ASC
        LIMIT 1
        FOR UPDATE OF inv
      ),
      updated AS (
        UPDATE invoices inv
        SET
          paid_amount_usd = COALESCE(inv.paid_amount_usd, 0) + ${roundedUsd},
          paid_amount_khr = COALESCE(inv.paid_amount_khr, 0) + ${amountKhr},
          balance_usd = GREATEST(0, COALESCE(inv.total_usd, 0) - (COALESCE(inv.paid_amount_usd, 0) + ${roundedUsd})),
          balance_khr = GREATEST(0, COALESCE(inv.total_khr, 0) - (COALESCE(inv.paid_amount_khr, 0) + ${amountKhr})),
          status = CASE
            WHEN COALESCE(inv.total_usd, 0) - (COALESCE(inv.paid_amount_usd, 0) + ${roundedUsd}) <= 0.01
              THEN 'paid'
            ELSE 'partial'
          END,
          payment_method = 'ABA PayWay',
          paid_at = CASE
            WHEN COALESCE(inv.total_usd, 0) - (COALESCE(inv.paid_amount_usd, 0) + ${roundedUsd}) <= 0.01
              THEN NOW()
            ELSE inv.paid_at
          END
        FROM candidate c
        WHERE inv.id = c.id
        RETURNING inv.id
      ),
      matched AS (
        UPDATE payment_alerts pa
        SET invoice_id = u.id, status = 'matched', matched_at = NOW()
        FROM updated u
        WHERE pa.id = (SELECT id FROM claimed)
        RETURNING pa.id, pa.invoice_id
      )
      SELECT
        c.id AS alert_id,
        m.invoice_id,
        m.id IS NOT NULL AS matched
      FROM claimed c
      LEFT JOIN matched m ON m.id = c.id;
    `,
  ]);

  const rows = transactionResults[0] as Array<{
    alert_id: string;
    invoice_id: string | null;
    matched: boolean;
  }>;

  if (rows.length === 0) {
    return {
      matched: false,
      duplicate: true,
      invoiceId: null,
      alertId: null,
      amountUsd: roundedUsd,
      reason: "This transaction was already recorded",
    };
  }

  const row = rows[0];
  return {
    matched: row.matched,
    invoiceId: row.invoice_id,
    alertId: row.alert_id,
    amountUsd: roundedUsd,
    reason: row.matched ? undefined : "No open invoice matched the amount",
  };
}

/** Add a payment to an invoice and recompute its status. */
export async function applyPaymentToInvoice(
  invoiceId: string,
  amountUsd: number,
  amountKhr: number,
  method: string
): Promise<void> {
  await sql`
    UPDATE invoices
    SET
      paid_amount_usd = COALESCE(paid_amount_usd, 0) + ${amountUsd},
      paid_amount_khr = COALESCE(paid_amount_khr, 0) + ${amountKhr},
      balance_usd = GREATEST(0, COALESCE(total_usd, 0) - (COALESCE(paid_amount_usd, 0) + ${amountUsd})),
      balance_khr = GREATEST(0, COALESCE(total_khr, 0) - (COALESCE(paid_amount_khr, 0) + ${amountKhr})),
      status = CASE
        WHEN COALESCE(total_usd, 0) - (COALESCE(paid_amount_usd, 0) + ${amountUsd}) <= 0.01 THEN 'paid'
        ELSE 'partial'
      END,
      payment_method = ${method},
      paid_at = CASE
        WHEN COALESCE(total_usd, 0) - (COALESCE(paid_amount_usd, 0) + ${amountUsd}) <= 0.01 THEN NOW()
        ELSE paid_at
      END
    WHERE id = ${invoiceId};
  `;
}

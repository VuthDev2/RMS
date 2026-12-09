import { sql } from "@/lib/neon/db";
import { shiftBillingMonth, currentBillingMonth } from "@/lib/billing";
import { recordLedgerPayment, roundMoney } from "@/lib/billing/ledger";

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
 *
 * A matched payment is written to the payments ledger, so an invoice's balance
 * is always explained by the rows behind it.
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
  const roundedUsd = roundMoney(amountUsd);

  // 1. Claim the alert. The unique index on transaction_ref makes a retried
  //    webhook a no-op instead of a second payment.
  const claimed = await sql`
    INSERT INTO payment_alerts (
      property_id, invoice_id, amount_usd, amount_khr, currency,
      transaction_ref, raw_text, status, matched_at
    )
    VALUES (
      ${input.propertyId},
      NULL,
      ${roundedUsd},
      ${Math.round(amountKhr)},
      ${input.currency},
      ${input.transactionRef || null},
      ${input.rawText || null},
      'unmatched',
      NULL
    )
    ON CONFLICT DO NOTHING
    RETURNING id;
  `;

  if (claimed.length === 0) {
    return {
      matched: false,
      duplicate: true,
      invoiceId: null,
      alertId: null,
      amountUsd: roundedUsd,
      reason: "This transaction was already recorded",
    };
  }

  const alertId = claimed[0].id as string;

  // 2. Find the oldest open invoice whose outstanding balance equals the amount.
  const since = shiftBillingMonth(currentBillingMonth(), -4);
  const candidates = await sql`
    SELECT id
    FROM invoices
    WHERE property_id = ${input.propertyId}
      AND LOWER(COALESCE(status, 'unpaid')) <> 'paid'
      AND month_year >= ${since}
      AND ABS(
        COALESCE(balance_usd, CASE WHEN LOWER(status) = 'paid' THEN 0 ELSE total_usd END)
        - ${roundedUsd}
      ) < 0.02
    ORDER BY month_year ASC, created_at ASC
    LIMIT 1;
  `;

  if (candidates.length === 0) {
    return {
      matched: false,
      invoiceId: null,
      alertId,
      amountUsd: roundedUsd,
      reason: "No open invoice matched the amount",
    };
  }

  const invoiceId = candidates[0].id as string;

  // 3. Post it to the ledger, then mark the alert settled.
  await recordLedgerPayment({
    invoiceId,
    propertyId: input.propertyId,
    amountUsd: roundedUsd,
    amountKhr: Math.round(amountKhr),
    currency: input.currency,
    method: "ABA PayWay",
    reference: input.transactionRef || null,
    notes: input.rawText || null,
    source: "payway",
  });

  await sql`
    UPDATE payment_alerts
    SET invoice_id = ${invoiceId}, status = 'matched', matched_at = NOW()
    WHERE id = ${alertId};
  `;

  return { matched: true, invoiceId, alertId, amountUsd: roundedUsd };
}

/**
 * Add a payment to an invoice and recompute its status.
 *
 * Kept for the manual alert-matching screen, which knows only the invoice and
 * the alert amount; the ledger resolves the property from the invoice.
 */
export async function applyPaymentToInvoice(
  invoiceId: string,
  amountUsd: number,
  amountKhr: number,
  method: string
): Promise<void> {
  const invoices = await sql`
    SELECT property_id FROM invoices WHERE id = ${invoiceId} LIMIT 1;
  `;
  if (invoices.length === 0) return;

  await recordLedgerPayment({
    invoiceId,
    propertyId: invoices[0].property_id as string,
    amountUsd,
    amountKhr,
    currency: "USD",
    method,
    source: "payway",
  });
}

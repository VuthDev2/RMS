import { sql } from "@/lib/neon/db";

/**
 * The payments ledger.
 *
 * Money enters the system only as a row in `payments`. An invoice's
 * `paid_amount_*`, `balance_*` and `status` are caches recomputed from the
 * ledger, so they can always be rebuilt and never lose history:
 *
 *   - a second partial payment is a second row, not an overwrite
 *   - a mistake is voided (kept, with a reason), not erased
 *   - KHR is stored as handed over, so it never drifts with the exchange rate
 */

export interface LedgerPayment {
  id: string;
  invoice_id: string;
  property_id: string;
  receipt_number: string;
  amount_usd: number;
  amount_khr: number;
  currency: string;
  method: string;
  received_at: string;
  received_by: string | null;
  reference: string | null;
  notes: string | null;
  source: string;
  voided_at: string | null;
  void_reason: string | null;
}

export interface RecordPaymentInput {
  invoiceId: string;
  propertyId: string;
  amountUsd: number;
  amountKhr: number;
  currency: "USD" | "KHR";
  method: string;
  receivedAt?: string | null;
  receivedBy?: string | null;
  reference?: string | null;
  notes?: string | null;
  source?: "manual" | "payway" | "backfill";
}

/** Round to cents; money is compared at cent precision throughout. */
export function roundMoney(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/**
 * Rebuild an invoice's cached paid/balance/status columns from its ledger.
 *
 * Safe to call at any time; it is the only writer of those columns.
 */
export async function recomputeInvoice(invoiceId: string): Promise<void> {
  // Invoice lines are the source of truth for charges and adjustments.
  // Existing databases receive this table through migration 010.
  await sql`
    UPDATE invoices i
    SET
      total_usd = GREATEST(0, ROUND(COALESCE(l.total_usd, i.total_usd), 2)),
      total_khr = GREATEST(0, ROUND(COALESCE(l.total_khr, i.total_khr), 0))
    FROM (
      SELECT
        invoice_id,
        SUM(amount_usd) AS total_usd,
        SUM(amount_khr) AS total_khr
      FROM invoice_lines
      WHERE invoice_id = ${invoiceId}
      GROUP BY invoice_id
    ) l
    WHERE i.id = ${invoiceId} AND l.invoice_id = i.id;
  `;

  await sql`
    UPDATE invoices i
    SET
      paid_amount_usd = COALESCE(p.paid_usd, 0),
      paid_amount_khr = COALESCE(p.paid_khr, 0),
      balance_usd = GREATEST(0, ROUND(i.total_usd - COALESCE(p.paid_usd, 0), 2)),
      balance_khr = GREATEST(0, ROUND(i.total_khr - COALESCE(p.paid_khr, 0), 0)),
      status = CASE
        WHEN COALESCE(p.paid_usd, 0) <= 0 THEN 'pending'
        WHEN i.total_usd - COALESCE(p.paid_usd, 0) <= 0.01 THEN 'paid'
        ELSE 'partial'
      END,
      payment_method = COALESCE(
        (SELECT NULLIF(pa.method, '') FROM payments pa
          WHERE pa.invoice_id = i.id AND pa.voided_at IS NULL
          ORDER BY pa.received_at DESC, pa.created_at DESC LIMIT 1),
        'Pending'
      ),
      paid_at = CASE
        WHEN i.total_usd - COALESCE(p.paid_usd, 0) <= 0.01 THEN p.last_paid_at
        ELSE NULL
      END
    FROM (
      SELECT
        COALESCE(SUM(amount_usd), 0) AS paid_usd,
        COALESCE(SUM(amount_khr), 0) AS paid_khr,
        MAX(received_at) AS last_paid_at
      FROM payments
      WHERE invoice_id = ${invoiceId} AND voided_at IS NULL
    ) p
    WHERE i.id = ${invoiceId}
  `;
}

/** Add one payment to an invoice and rebuild the invoice totals. */
export async function recordLedgerPayment(input: RecordPaymentInput): Promise<LedgerPayment> {
  const amountUsd = roundMoney(input.amountUsd);
  const amountKhr = Math.round(Number(input.amountKhr) || 0);
  if (!(amountUsd > 0)) {
    throw new Error("Payment amount must be greater than zero");
  }

  const inserted = await sql`
    INSERT INTO payments (
      invoice_id, property_id, amount_usd, amount_khr, currency, method,
      received_at, received_by, reference, notes, source
    )
    VALUES (
      ${input.invoiceId},
      ${input.propertyId},
      ${amountUsd},
      ${amountKhr},
      ${input.currency},
      ${input.method},
      ${input.receivedAt ? new Date(input.receivedAt) : new Date()},
      ${input.receivedBy ?? null},
      ${input.reference ?? null},
      ${input.notes ?? null},
      ${input.source ?? "manual"}
    )
    RETURNING *;
  `;

  await recomputeInvoice(input.invoiceId);
  return inserted[0] as LedgerPayment;
}

/**
 * Void a payment. The row stays as the record that money was recorded and
 * then reversed, with the reason attached.
 */
export async function voidLedgerPayment(
  paymentId: string,
  propertyId: string,
  reason: string | null
): Promise<{ invoiceId: string | null; receiptNumber: string | null }> {
  const voided = await sql`
    UPDATE payments
    SET voided_at = now(), void_reason = ${reason ?? null}
    WHERE id = ${paymentId} AND property_id = ${propertyId} AND voided_at IS NULL
    RETURNING invoice_id, receipt_number;
  `;

  if (voided.length === 0) {
    return { invoiceId: null, receiptNumber: null };
  }

  const invoiceId = voided[0].invoice_id as string;
  await recomputeInvoice(invoiceId);
  return { invoiceId, receiptNumber: voided[0].receipt_number as string };
}

/** Void every open payment on an invoice (used when a bill is un-paid). */
export async function voidInvoicePayments(
  invoiceId: string,
  propertyId: string,
  reason: string
): Promise<number> {
  const voided = await sql`
    UPDATE payments
    SET voided_at = now(), void_reason = ${reason}
    WHERE invoice_id = ${invoiceId} AND property_id = ${propertyId} AND voided_at IS NULL
    RETURNING id;
  `;
  await recomputeInvoice(invoiceId);
  return voided.length;
}

export async function listInvoicePayments(
  invoiceId: string,
  propertyId: string
): Promise<LedgerPayment[]> {
  const rows = await sql`
    SELECT * FROM payments
    WHERE invoice_id = ${invoiceId} AND property_id = ${propertyId}
    ORDER BY received_at ASC, created_at ASC;
  `;
  return rows as LedgerPayment[];
}

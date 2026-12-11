import { sql } from "@/lib/neon/db";
import { recomputeInvoice, roundMoney } from "@/lib/billing/ledger";
import {
  InvoiceLineAdjustmentInput,
  roundInvoiceLineInput,
} from "@/lib/billing/line-normalization";

export type InvoiceLineKind =
  | "rent"
  | "electric"
  | "water"
  | "garbage"
  | "fixed_fee"
  | "late_fee"
  | "credit"
  | "adjustment"
  | "write_off";

export interface InvoiceLineInput {
  kind: InvoiceLineKind;
  description: string;
  amountUsd: number;
  amountKhr: number;
  sourceKey?: string;
  source?: "generated" | "manual" | "late_fee" | "backfill";
  createdBy?: string | null;
}


export async function replaceGeneratedInvoiceLines(
  invoiceId: string,
  propertyId: string,
  exchangeRate: number,
  lines: InvoiceLineInput[]
): Promise<void> {
  await sql`
    DELETE FROM invoice_lines
    WHERE invoice_id = ${invoiceId}
      AND source = 'generated';
  `;

  for (const line of lines) {
    const amountUsd = roundMoney(line.amountUsd);
    const amountKhr = Math.round(Number(line.amountKhr) || 0);
    if (amountUsd === 0 && amountKhr === 0) continue;
    await sql`
      INSERT INTO invoice_lines (
        invoice_id, property_id, kind, description, amount_usd, amount_khr,
        source, source_key, created_by
      )
      VALUES (
        ${invoiceId}, ${propertyId}, ${line.kind}, ${line.description},
        ${amountUsd}, ${amountKhr}, ${line.source ?? "generated"},
        ${line.sourceKey ?? line.kind}, ${line.createdBy ?? null}
      );
    `;
  }
  await recomputeInvoice(invoiceId);
}

export async function addInvoiceLine(
  invoiceId: string,
  propertyId: string,
  line: InvoiceLineAdjustmentInput,
  exchangeRate: number,
  createdBy?: string | null
) {
  const normalized = roundInvoiceLineInput(line, exchangeRate);
  const inserted = await sql`
    INSERT INTO invoice_lines (
      invoice_id, property_id, kind, description, amount_usd, amount_khr,
      source, created_by
    )
    VALUES (
      ${invoiceId}, ${propertyId}, ${normalized.kind}, ${normalized.description},
      ${normalized.amountUsd}, ${normalized.amountKhr}, 'manual',
      ${createdBy ?? null}
    )
    RETURNING *;
  `;
  await recomputeInvoice(invoiceId);
  return inserted[0];
}

export async function listInvoiceLines(invoiceId: string, propertyId: string) {
  const lines = await sql`
    SELECT *
    FROM invoice_lines
    WHERE invoice_id = ${invoiceId} AND property_id = ${propertyId}
    ORDER BY created_at ASC;
  `;
  return lines;
}

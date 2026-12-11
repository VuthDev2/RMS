import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { effectiveInvoiceStatus } from "@/lib/billing/invoice-status";
import {
  listInvoicePayments,
  recomputeInvoice,
  recordLedgerPayment,
  voidInvoicePayments,
} from "@/lib/billing/ledger";
import { addInvoiceLine, listInvoiceLines } from "@/lib/billing/lines";

async function loadInvoice(invoiceId: string, propertyId: string, isOwner: boolean, landlordId: string) {
  const rows = await sql`
    SELECT
      inv.*,
      r.room_number,
      COALESCE(inv.tenant_name, t.full_name, 'No tenant') as tenant_name_resolved,
      COALESCE(inv.tenant_phone, t.phone, '—') as tenant_phone_resolved,
      to_char(COALESCE(inv.due_date, (inv.month_year || '-01')::date), 'YYYY-MM-DD') as due_date_resolved,
      GREATEST(0, CURRENT_DATE - COALESCE(inv.due_date, (inv.month_year || '-01')::date))::int as days_past_due
    FROM invoices inv
    JOIN rooms r ON r.id = inv.room_id
    LEFT JOIN tenants t ON t.room_id = r.id AND LOWER(t.status) = 'active'
    WHERE inv.id = ${invoiceId}
      AND (inv.property_id = ${propertyId} OR (${isOwner} AND inv.landlord_id = ${landlordId}))
    LIMIT 1;
  `;
  return rows[0] ?? null;
}

// GET /api/invoices/[invoiceId] - invoice with its payment ledger
export async function GET(
  req: Request,
  { params }: { params: Promise<{ invoiceId: string }> }
) {
  try {
    const landlord = await getCurrentLandlord("payments");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { invoiceId } = await params;
    const invoice = await loadInvoice(
      invoiceId,
      landlord.property.id,
      landlord.modules === null,
      landlord.landlordId
    );
    if (!invoice) {
      return NextResponse.json({ success: false, error: "Invoice not found" }, { status: 404 });
    }

    const payments = await listInvoicePayments(invoiceId, invoice.property_id);
    const lines = await listInvoiceLines(invoiceId, invoice.property_id);

    return NextResponse.json({
      success: true,
      invoice: {
        ...invoice,
        effective_status: effectiveInvoiceStatus({
          status: invoice.status,
          monthYear: invoice.month_year,
          balanceUsd: invoice.balance_usd,
          dueDate: invoice.due_date_resolved,
        }),
      },
      payments,
      lines,
    });
  } catch (error) {
    console.error("Error fetching invoice:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

/**
 * PATCH /api/invoices/[invoiceId]
 *
 * Records money, never writes a balance by hand. Every accepted payment
 * becomes an append-only row with a receipt number:
 *
 *   { paidAmountUsd: 50 }        → record a (partial) payment
 *   { paidAmountKhr: 200000 }    → record a payment handed over in riel
 *   { status: 'paid' }           → settle the remaining balance in full
 *   { status: 'pending' }        → void the invoice's payments (reopen it)
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ invoiceId: string }> }
) {
  try {
    const landlord = await getCurrentLandlord("payments");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { invoiceId } = await params;
    const body = await req.json();
    const {
      status,
      paymentMethod = 'ABA KHQR',
      paidAmountUsd,
      paidAmountKhr,
      currency: requestedCurrency,
      reference,
      receivedAt,
      notes,
      line,
    } = body ?? {};

    if (status !== undefined && !["paid", "partial", "pending", "unpaid"].includes(status)) {
      return NextResponse.json({ success: false, error: "Invalid invoice status" }, { status: 400 });
    }
    if (line !== undefined && (!line || !["credit", "adjustment", "write_off"].includes(String(line.kind)))) {
      return NextResponse.json({ success: false, error: "Invalid invoice line kind" }, { status: 400 });
    }

    const invoice = await loadInvoice(
      invoiceId,
      landlord.property.id,
      landlord.modules === null,
      landlord.landlordId
    );
    if (!invoice) {
      return NextResponse.json({ success: false, error: "Invoice not found" }, { status: 404 });
    }

    const exRate = landlord.property.exchange_rate || 4100;
    const totalUsd = Number(invoice.total_usd) || 0;
    const totalKhr = Number(invoice.total_khr) || 0;
    const paidUsd = Number(invoice.paid_amount_usd) || 0;
    const paidKhr = Number(invoice.paid_amount_khr) || 0;
    const remainingUsd = Math.max(0, Math.round((totalUsd - paidUsd) * 100) / 100);
    const remainingKhr = Math.max(0, Math.round(totalKhr - paidKhr));

    let result: { amountUsd: number; receiptNumber: string | null } | null = null;
    let voidedCount = 0;
    let addedLine: Awaited<ReturnType<typeof addInvoiceLine>> | null = null;

    if (
      line &&
      ["credit", "adjustment", "write_off"].includes(String(line.kind))
    ) {
      if (typeof line.description !== "string" || line.description.trim().length === 0) {
        return NextResponse.json({ success: false, error: "Line description is required" }, { status: 400 });
      }
      try {
        addedLine = await addInvoiceLine(
          invoiceId,
          invoice.property_id,
          {
            kind: line.kind,
            description: line.description,
            amountUsd: Number(line.amountUsd),
            amountKhr: line.amountKhr === undefined ? undefined : Number(line.amountKhr),
          },
          exRate,
          landlord.landlordId
        );
      } catch (error) {
        return NextResponse.json(
          { success: false, error: error instanceof Error ? error.message : "Invalid invoice line" },
          { status: 400 }
        );
      }
    } else if (paidAmountUsd !== undefined && paidAmountUsd !== null && Number(paidAmountUsd) > 0) {
      const amountUsd = Math.round(Number(paidAmountUsd) * 100) / 100;
      const payment = await recordLedgerPayment({
        invoiceId,
        propertyId: invoice.property_id,
        amountUsd,
        amountKhr: Math.round(amountUsd * exRate),
        currency: "USD",
        method: paymentMethod,
        receivedAt,
        reference,
        notes,
      });
      result = { amountUsd: amountUsd, receiptNumber: payment.receipt_number };
    } else if (paidAmountKhr !== undefined && paidAmountKhr !== null && Number(paidAmountKhr) > 0) {
      const amountKhr = Math.round(Number(paidAmountKhr));
      const amountUsd = Math.round((amountKhr / exRate) * 100) / 100;
      const payment = await recordLedgerPayment({
        invoiceId,
        propertyId: invoice.property_id,
        amountUsd,
        amountKhr,
        currency: "KHR",
        method: paymentMethod,
        receivedAt,
        reference,
        notes,
      });
      result = { amountUsd: amountUsd, receiptNumber: payment.receipt_number };
    } else if (status === "paid") {
      // Full-payment shortcut: settle exactly what is still owed.
      if (remainingUsd > 0) {
        const payment = await recordLedgerPayment({
          invoiceId,
          propertyId: invoice.property_id,
          amountUsd: remainingUsd,
          amountKhr: remainingKhr,
          currency: requestedCurrency === "KHR" ? "KHR" : "USD",
          method: paymentMethod,
          receivedAt,
          reference,
          notes,
        });
        result = { amountUsd: remainingUsd, receiptNumber: payment.receipt_number };
      }
    } else if (status === "pending" || status === "unpaid") {
      // Reopening a bill reverses its payments with a reason instead of
      // silently dropping the record that money was once received.
      voidedCount = await voidInvoicePayments(
        invoiceId,
        invoice.property_id,
        "Invoice reopened by the landlord"
      );
    }

    if (notes !== undefined && notes !== null) {
      await sql`UPDATE invoices SET notes = ${notes} WHERE id = ${invoiceId}`;
    }

    await recomputeInvoice(invoiceId);

    const refreshed = await loadInvoice(
      invoiceId,
      landlord.property.id,
      landlord.modules === null,
      landlord.landlordId
    );
    const payments = await listInvoicePayments(invoiceId, invoice.property_id);
    const lines = await listInvoiceLines(invoiceId, invoice.property_id);
    const finalInvoice = refreshed ?? invoice;

    return NextResponse.json({
      success: true,
      invoice: {
        ...finalInvoice,
        effective_status: effectiveInvoiceStatus({
          status: finalInvoice.status,
          monthYear: finalInvoice.month_year,
          balanceUsd: finalInvoice.balance_usd,
          dueDate: finalInvoice.due_date_resolved,
        }),
      },
      payments,
      lines,
      line: addedLine,
      payment: result,
      voidedCount,
      message: addedLine
        ? `Invoice ${addedLine.kind} line added.`
        : result
        ? `Payment of $${result.amountUsd.toFixed(2)} recorded (receipt ${result.receiptNumber}).`
        : voidedCount > 0
          ? `${voidedCount} payment(s) voided.`
          : "Invoice updated.",
    });
  } catch (error) {
    console.error("Error updating invoice payment:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

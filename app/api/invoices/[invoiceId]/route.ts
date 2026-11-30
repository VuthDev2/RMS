import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";

// PATCH /api/invoices/[invoiceId] - Record full or partial payment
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
      status, // 'paid' | 'partial' | 'pending' | 'unpaid'
      paymentMethod = 'ABA KHQR',
      paidAmountUsd,
      notes = null,
    } = body;

    if (status !== undefined && !["paid", "partial", "pending", "unpaid"].includes(status)) {
      return NextResponse.json({ success: false, error: "Invalid invoice status" }, { status: 400 });
    }

    // Fetch existing invoice
    const existing = await sql`
      SELECT id, total_usd, total_khr, paid_amount_usd, status, property_id, landlord_id
      FROM invoices
      WHERE id = ${invoiceId} AND (property_id = ${landlord.property.id} OR landlord_id = ${landlord.landlordId});
    `;

    if (existing.length === 0) {
      return NextResponse.json({ success: false, error: "Invoice not found" }, { status: 404 });
    }

    const inv = existing[0];
    const totalUsd = parseFloat(inv.total_usd);
    const exRate = landlord.property.exchange_rate || 4100;
    const previouslyPaidUsd = Math.min(totalUsd, Math.max(0, parseFloat(inv.paid_amount_usd || 0)));

    let finalStatus: string = status || inv.status;
    let finalPaidUsd = previouslyPaidUsd;
    let finalPaidKhr = Math.round(previouslyPaidUsd * exRate);
    let finalBalanceUsd = Math.max(0, Math.round((totalUsd - previouslyPaidUsd) * 100) / 100);
    let finalBalanceKhr = Math.round(finalBalanceUsd * exRate);
    let paidAtDate = previouslyPaidUsd > 0 ? new Date() : null;

    if (status === 'paid' && paidAmountUsd === undefined) {
      // Full payment shortcut
      finalPaidUsd = totalUsd;
      finalPaidKhr = Math.round(totalUsd * exRate);
      finalBalanceUsd = 0.00;
      finalBalanceKhr = 0;
      paidAtDate = new Date();
      finalStatus = 'paid';
    } else if (paidAmountUsd !== undefined) {
      // paidAmountUsd is the payment received now, on top of what was already paid.
      const parsedPaid = Math.max(0, parseFloat(paidAmountUsd) || 0);
      finalPaidUsd = Math.min(totalUsd, previouslyPaidUsd + parsedPaid);
      finalPaidKhr = Math.round(finalPaidUsd * exRate);
      finalBalanceUsd = Math.max(0, Math.round((totalUsd - finalPaidUsd) * 100) / 100);
      finalBalanceKhr = Math.round(finalBalanceUsd * exRate);
      paidAtDate = finalPaidUsd > 0 ? new Date() : null;

      if (finalBalanceUsd === 0) {
        finalStatus = 'paid';
      } else if (finalPaidUsd > 0) {
        finalStatus = 'partial';
      } else {
        finalStatus = 'pending';
      }
    } else if (status === 'pending' || status === 'unpaid') {
      finalPaidUsd = 0.00;
      finalPaidKhr = 0;
      finalBalanceUsd = totalUsd;
      finalBalanceKhr = Math.round(totalUsd * exRate);
      paidAtDate = null;
      finalStatus = 'pending';
    }

    const updated = await sql`
      UPDATE invoices
      SET
        status = ${finalStatus},
        payment_method = ${paymentMethod},
        paid_amount_usd = ${finalPaidUsd},
        paid_amount_khr = ${finalPaidKhr},
        balance_usd = ${finalBalanceUsd},
        balance_khr = ${finalBalanceKhr},
        notes = COALESCE(${notes}, notes),
        paid_at = ${paidAtDate}
      WHERE id = ${invoiceId} AND (property_id = ${landlord.property.id} OR landlord_id = ${landlord.landlordId})
      RETURNING *;
    `;

    return NextResponse.json({
      success: true,
      invoice: updated[0],
      message: `Invoice updated: ${finalStatus.toUpperCase()} (Paid: $${finalPaidUsd.toFixed(2)}, Balance: $${finalBalanceUsd.toFixed(2)})`,
    });
  } catch (error: any) {
    console.error("Error updating invoice payment:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

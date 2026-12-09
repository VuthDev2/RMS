import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { voidLedgerPayment } from "@/lib/billing/ledger";

/**
 * POST /api/payments/[paymentId]/void
 *
 * Reverses a payment without erasing it. The row keeps its amount, date and
 * receipt number, gains `voided_at` and a reason, and the invoice balance is
 * rebuilt from the remaining rows.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ paymentId: string }> }
) {
  try {
    const landlord = await getCurrentLandlord("payments");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { paymentId } = await params;
    const body = await req.json().catch(() => ({}));
    const reason = typeof body?.reason === "string" ? body.reason.slice(0, 500) : null;

    const exists = await sql`
      SELECT p.id FROM payments p
      JOIN properties pr ON pr.id = p.property_id
      WHERE p.id = ${paymentId}
        AND p.property_id = ${landlord.property.id}
      LIMIT 1;
    `;
    if (exists.length === 0) {
      return NextResponse.json({ success: false, error: "Payment not found" }, { status: 404 });
    }

    const result = await voidLedgerPayment(paymentId, landlord.property.id, reason);
    if (!result.invoiceId) {
      return NextResponse.json(
        { success: false, error: "This payment is already voided" },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      invoiceId: result.invoiceId,
      receiptNumber: result.receiptNumber,
      message: `Receipt ${result.receiptNumber} voided.`,
    });
  } catch (error: any) {
    console.error("Error voiding payment:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

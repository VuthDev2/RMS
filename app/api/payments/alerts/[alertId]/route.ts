import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { applyPaymentToInvoice } from "@/lib/payments";

interface PaymentAlertRow {
  id: string;
  property_id: string;
  invoice_id: string | null;
  amount_usd: number | string | null;
  amount_khr: number | string | null;
  status: string;
}

// PATCH /api/payments/alerts/[alertId]
// Body: { invoiceId } to settle an invoice by hand, or { ignore: true }.
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ alertId: string }> }
) {
  try {
    const landlord = await getCurrentLandlord("payments");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { alertId } = await params;
    const body = await req.json();
    const { invoiceId, ignore } = body ?? {};

    const alerts = await sql`
      SELECT a.id, a.property_id, a.invoice_id, a.amount_usd, a.amount_khr, a.status
      FROM payment_alerts a
      JOIN properties p ON p.id = a.property_id
      WHERE a.id = ${alertId} AND p.landlord_id = ${landlord.landlordId}
        AND (${landlord.modules === null} OR p.id = ${landlord.property.id})
      LIMIT 1;
    `;
    const alert = alerts[0] as PaymentAlertRow | undefined;
    if (!alert) {
      return NextResponse.json({ success: false, error: "Payment not found" }, { status: 404 });
    }
    if (alert.status === "matched") {
      return NextResponse.json(
        { success: false, error: "This payment is already matched" },
        { status: 409 }
      );
    }

    if (ignore === true) {
      await sql`
        UPDATE payment_alerts SET status = 'ignored' WHERE id = ${alertId};
      `;
      return NextResponse.json({ success: true, status: "ignored" });
    }

    if (!invoiceId) {
      return NextResponse.json(
        { success: false, error: "invoiceId or ignore is required" },
        { status: 400 }
      );
    }

    const invoices = await sql`
      SELECT id FROM invoices
      WHERE id = ${invoiceId} AND property_id = ${alert.property_id}
      LIMIT 1;
    `;
    if (invoices.length === 0) {
      return NextResponse.json({ success: false, error: "Invoice not found" }, { status: 404 });
    }

    await applyPaymentToInvoice(
      invoiceId,
      Number(alert.amount_usd) || 0,
      Number(alert.amount_khr) || 0,
      "ABA PayWay"
    );

    await sql`
      UPDATE payment_alerts
      SET invoice_id = ${invoiceId}, status = 'matched', matched_at = NOW()
      WHERE id = ${alertId};
    `;

    return NextResponse.json({ success: true, status: "matched", invoiceId });
  } catch (error) {
    console.error("Error matching payment alert:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

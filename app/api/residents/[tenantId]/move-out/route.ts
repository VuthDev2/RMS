import { NextResponse } from "next/server";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { activeTenancyForTenant, settleTenancy } from "@/lib/tenancy/settlement";
import { getErrorMessage } from "@/lib/utils";

/**
 * POST /api/residents/[tenantId]/move-out
 *
 * Ends the tenancy and settles the deposit. Body:
 *   { moveOutDate?, deductions?: [{ label, amountUsd }], reason? }
 *
 * The deposit pays arrears first, then documented deductions, and the rest is
 * refunded. Nothing is deleted — the tenancy, the statement and the room's
 * history stay readable.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const landlord = await getCurrentLandlord("residents");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { tenantId } = await params;
    const body = await req.json().catch(() => ({}));

    const tenancy = await activeTenancyForTenant(tenantId, landlord.property.id);
    if (!tenancy) {
      return NextResponse.json(
        { success: false, error: "This resident has no active tenancy" },
        { status: 404 }
      );
    }

    const deductions = Array.isArray(body?.deductions) ? body.deductions : [];
    for (const deduction of deductions) {
      const amount = Number(deduction?.amountUsd);
      if (!Number.isFinite(amount) || amount < 0) {
        return NextResponse.json(
          { success: false, error: "Invalid deduction amount" },
          { status: 400 }
        );
      }
    }

    const moveOutDate =
      typeof body?.moveOutDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.moveOutDate)
        ? body.moveOutDate
        : undefined;

    const statement = await settleTenancy({
      tenancyId: tenancy.id,
      propertyId: landlord.property.id,
      moveOutDate,
      deductions,
      reason: typeof body?.reason === "string" ? body.reason.slice(0, 500) : null,
      receivedBy: landlord.landlordId,
    });

    if (!statement) {
      return NextResponse.json(
        { success: false, error: "This tenancy is already closed" },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      statement,
      message: `Checked out. Refund $${statement.refundUsd.toFixed(2)}.`,
    });
  } catch (error) {
    const message = getErrorMessage(error);
    if (message.includes("Deductions exceed")) {
      return NextResponse.json({ success: false, error: message }, { status: 400 });
    }
    console.error("Error settling tenancy:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

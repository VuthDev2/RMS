import { NextResponse } from "next/server";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { activeTenancyForTenant, getSettlementPreview } from "@/lib/tenancy/settlement";

/**
 * GET /api/residents/[tenantId]/settlement
 *
 * What the landlord needs before checking someone out: the deposit held, the
 * arrears the deposit would clear, and the refund that would go back.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const landlord = await getCurrentLandlord("residents");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { tenantId } = await params;
    const tenancy = await activeTenancyForTenant(tenantId, landlord.property.id);
    if (!tenancy) {
      return NextResponse.json(
        { success: false, error: "This resident has no active tenancy" },
        { status: 404 }
      );
    }

    // Optional ?moveOutDate=YYYY-MM-DD so the preview's rent credit matches
    // the date the landlord actually picked (not just today).
    const requested = new URL(req.url).searchParams.get("moveOutDate");
    const moveOutDate =
      requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : undefined;

    const settlement = await getSettlementPreview(tenancy.id, landlord.property.id, moveOutDate);
    if (!settlement) {
      return NextResponse.json({ success: false, error: "Tenancy not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, settlement });
  } catch (error) {
    console.error("Error building settlement preview:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

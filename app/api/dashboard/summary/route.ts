import { NextResponse } from "next/server";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { getDashboardSummary } from "@/lib/dashboard/summary";
import { currentBillingMonth, isBillingMonth } from "@/lib/billing";

export async function GET(req: Request) {
  try {
    const landlord = await getCurrentLandlord("reports");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { property, landlordId } = landlord;
    const { searchParams } = new URL(req.url);
    const monthParam = searchParams.get("month");
    const month = isBillingMonth(monthParam) ? monthParam : currentBillingMonth();

    const summary = await getDashboardSummary({
      property,
      landlordId,
      isOwner: landlord.modules === null,
      month,
    });

    return NextResponse.json({ success: true, ...summary });
  } catch (error: any) {
    console.error("Error in dashboard summary API:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

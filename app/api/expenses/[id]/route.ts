import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";

// DELETE /api/expenses/[id]
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const landlord = await getCurrentLandlord("expenses");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const { property } = landlord;

    const deleted = await sql`
      DELETE FROM expenses
      WHERE id = ${id} AND property_id = ${property.id}
      RETURNING id;
    `;

    if (deleted.length === 0) {
      return NextResponse.json({ success: false, error: "Expense not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Expense deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting expense:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

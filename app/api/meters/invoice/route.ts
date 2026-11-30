import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { currentBillingMonth, isBillingMonth } from "@/lib/billing";

// POST /api/meters/invoice
// Create or update an invoice for a room, scoped to the current landlord's property
export async function POST(req: Request) {
  try {
    const landlord = await getCurrentLandlord("meters");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      roomId,
      monthYear: requestedMonth,
      roomRentUsd,
      electricCostKhr,
      waterCostKhr,
      garbageCostKhr,
      totalKhr,
      totalUsd,
      status = "pending",
      khqrMd5,
    } = body;

    if (!roomId) {
      return NextResponse.json({ success: false, error: "roomId is required" }, { status: 400 });
    }

    if (!["pending", "partial", "paid", "unpaid", "overdue", "cancelled"].includes(status)) {
      return NextResponse.json({ success: false, error: "Invalid invoice status" }, { status: 400 });
    }
    const monetaryFields = [roomRentUsd, electricCostKhr, waterCostKhr, garbageCostKhr, totalKhr, totalUsd];
    if (monetaryFields.some((value) => value !== undefined && value !== null && (!Number.isFinite(Number(value)) || Number(value) < 0))) {
      return NextResponse.json({ success: false, error: "Invalid monetary value" }, { status: 400 });
    }

    const monthYear = isBillingMonth(requestedMonth) ? requestedMonth : currentBillingMonth();

    const room = await sql`
      SELECT id FROM rooms
      WHERE id = ${roomId} AND (property_id = ${landlord.property.id} OR landlord_id = ${landlord.landlordId});
    `;
    if (room.length === 0) {
      return NextResponse.json({ success: false, error: "Room not found" }, { status: 404 });
    }

    const invoiceNumber = `INV-${monthYear.replace("-", "")}-${landlord.property.id.slice(0, 8)}-${roomId.slice(0, 8).toUpperCase()}`;

    // Upsert into Neon invoices table with landlord_id and property_id
    const result = await sql`
      INSERT INTO invoices (
        invoice_number,
        room_id,
        property_id,
        landlord_id,
        month_year,
        room_rent_usd,
        electric_cost_khr,
        water_cost_khr,
        garbage_cost_khr,
        total_khr,
        total_usd,
        status,
        khqr_md5
      )
      VALUES (
        ${invoiceNumber},
        ${roomId},
        ${landlord.property.id},
        ${landlord.landlordId},
        ${monthYear},
        ${roomRentUsd},
        ${electricCostKhr},
        ${waterCostKhr},
        ${garbageCostKhr},
        ${totalKhr},
        ${totalUsd},
        ${status},
        ${khqrMd5 || null}
      )
      ON CONFLICT (invoice_number)
      DO UPDATE SET
        room_rent_usd = EXCLUDED.room_rent_usd,
        electric_cost_khr = EXCLUDED.electric_cost_khr,
        water_cost_khr = EXCLUDED.water_cost_khr,
        garbage_cost_khr = EXCLUDED.garbage_cost_khr,
        total_khr = EXCLUDED.total_khr,
        total_usd = EXCLUDED.total_usd,
        status = EXCLUDED.status,
        khqr_md5 = EXCLUDED.khqr_md5,
        property_id = EXCLUDED.property_id,
        landlord_id = EXCLUDED.landlord_id
      RETURNING *;
    `;

    return NextResponse.json({
      success: true,
      invoice: result[0],
    });
  } catch (error: any) {
    console.error("Error creating invoice:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

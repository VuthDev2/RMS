import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";

// PUT /api/rooms/[roomId]
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const landlord = await getCurrentLandlord("rooms");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { roomId } = await params;
    const body = await req.json();
    const { roomNumber, floor, priceUsd, roomType, status } = body;

    if (floor !== undefined) {
      const floorNumber = Number.parseInt(String(floor), 10);
      if (!Number.isInteger(floorNumber) || floorNumber < 0) {
        return NextResponse.json({ success: false, error: "Invalid floor" }, { status: 400 });
      }
    }
    if (priceUsd !== undefined) {
      const rent = Number(priceUsd);
      if (!Number.isFinite(rent) || rent < 0) {
        return NextResponse.json({ success: false, error: "Invalid room rent" }, { status: 400 });
      }
    }
    if (status !== undefined && !["vacant", "occupied", "maintenance"].includes(status)) {
      return NextResponse.json({ success: false, error: "Invalid room status" }, { status: 400 });
    }

    const updated = await sql`
      UPDATE rooms
      SET
        room_number = COALESCE(${roomNumber}, room_number),
        floor = COALESCE(${floor !== undefined ? parseInt(String(floor), 10) : null}, floor),
        price_usd = COALESCE(${priceUsd !== undefined ? parseFloat(String(priceUsd)) : null}, price_usd),
        room_type = COALESCE(${roomType}, room_type),
        status = COALESCE(${status}, status)
      WHERE id = ${roomId} AND (property_id = ${landlord.property.id}
        OR (${landlord.modules === null} AND landlord_id = ${landlord.landlordId}))
      RETURNING *;
    `;

    if (updated.length === 0) {
      return NextResponse.json({ success: false, error: "Room not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      room: updated[0],
      message: "Room updated successfully",
    });
  } catch (error: any) {
    console.error("Error updating room:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

// DELETE /api/rooms/[roomId]
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const landlord = await getCurrentLandlord("rooms");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { roomId } = await params;

    const owned = await sql`
      SELECT id FROM rooms
      WHERE id = ${roomId} AND (property_id = ${landlord.property.id}
        OR (${landlord.modules === null} AND landlord_id = ${landlord.landlordId}))
      LIMIT 1;
    `;
    if (owned.length === 0) {
      return NextResponse.json({ success: false, error: "Room not found" }, { status: 404 });
    }

    // Deleting a room cascades to its invoices and meter readings. An occupied
    // room would also leave the tenant row pointing at nothing, so require the
    // tenant to be moved out first.
    const activeTenants = await sql`
      SELECT id FROM tenants
      WHERE room_id = ${roomId} AND LOWER(COALESCE(status, 'active')) = 'active'
      LIMIT 1;
    `;
    if (activeTenants.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error: "This room still has an active tenant. Move the tenant out before deleting the room.",
        },
        { status: 409 }
      );
    }

    await sql`
      DELETE FROM rooms
      WHERE id = ${roomId} AND (property_id = ${landlord.property.id}
        OR (${landlord.modules === null} AND landlord_id = ${landlord.landlordId}));
    `;

    return NextResponse.json({
      success: true,
      message: "Room deleted successfully",
    });
  } catch (error: any) {
    console.error("Error deleting room:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

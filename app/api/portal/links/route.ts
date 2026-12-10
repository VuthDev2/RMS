import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { portalUrl } from "@/lib/portal/token";

interface PortalPropertyRow {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  province: string | null;
  khan: string | null;
  sangkat: string | null;
}

interface PortalRoomRow {
  id: string;
  room_number: string;
  floor: number | null;
  room_type: string;
  tenant_name: string | null;
}

// GET /api/portal/links?propertyId=... — signed tenant portal links for every
// room of a property (used by the printable QR sheet).
export async function GET(req: Request) {
  try {
    // Any signed-in member of the property may read its portal links: the rooms
    // page and the payments/reminders page both need them.
    const landlord = await getCurrentLandlord();
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const propertyId = new URL(req.url).searchParams.get("propertyId");
    if (!propertyId) {
      return NextResponse.json({ success: false, error: "propertyId is required" }, { status: 400 });
    }

    const owned = await sql`
      SELECT id, name, phone, address, province, khan, sangkat
      FROM properties
      WHERE id = ${propertyId} AND landlord_id = ${landlord.landlordId}
      LIMIT 1;
    `;
    if (owned.length === 0) {
      return NextResponse.json({ success: false, error: "Property not found" }, { status: 404 });
    }

    const rooms = await sql`
      SELECT
        r.id,
        r.room_number,
        r.floor,
        COALESCE(NULLIF(r.room_type, ''), 'Standard') AS room_type,
        t.full_name AS tenant_name
      FROM rooms r
      LEFT JOIN LATERAL (
        SELECT full_name FROM tenants
        WHERE room_id = r.id AND LOWER(status) = 'active'
        LIMIT 1
      ) t ON TRUE
      WHERE r.property_id = ${propertyId}
      ORDER BY r.floor ASC, r.room_number ASC;
    `;

    const origin = new URL(req.url).origin;
    const property = owned[0] as PortalPropertyRow;

    return NextResponse.json({
      success: true,
      property: {
        id: property.id,
        name: property.name,
        phone: property.phone,
        address: [property.address, property.sangkat, property.khan, property.province]
          .filter(Boolean)
          .join(", "),
      },
      links: (rooms as PortalRoomRow[]).map((room) => ({
        roomId: room.id,
        roomNumber: room.room_number,
        floor: room.floor,
        roomType: room.room_type,
        tenantName: room.tenant_name,
        url: portalUrl(origin, propertyId, room.id, room.room_number),
      })),
    });
  } catch (error) {
    console.error("Error building portal links:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

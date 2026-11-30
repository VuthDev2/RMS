import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";

// GET /api/residents
export async function GET() {
  try {
    const landlord = await getCurrentLandlord("residents");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { property, landlordId } = landlord;

    const tenants = await sql`
      SELECT 
        t.id,
        t.full_name,
        t.phone,
        t.telegram,
        t.national_id,
        t.emergency_contact,
        COALESCE(t.nationality, 'Cambodian') as nationality,
        COALESCE(t.status, 'Active') as status,
        t.deposit_usd,
        t.start_date,
        t.lease_end,
        t.id_card_url,
        t.room_id,
        r.room_number,
        r.floor,
        r.price_usd as rent_amount,
        COALESCE(inv.status, 'pending') as payment_status
      FROM tenants t
      LEFT JOIN rooms r ON r.id = t.room_id
      LEFT JOIN LATERAL (
        SELECT status FROM invoices 
        WHERE room_id = t.room_id 
        ORDER BY created_at DESC LIMIT 1
      ) inv ON true
      WHERE t.property_id = ${property.id} OR t.landlord_id = ${landlordId}
      ORDER BY r.room_number ASC, t.full_name ASC;
    `;

    return NextResponse.json({
      success: true,
      tenants,
    });
  } catch (error: any) {
    console.error("Error fetching tenants:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

// POST /api/residents - Register a new tenant
export async function POST(req: Request) {
  try {
    const landlord = await getCurrentLandlord("residents");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { property, landlordId } = landlord;
    const body = await req.json();

    const {
      fullName,
      phone,
      telegram = '',
      roomId,
      nationalId = '',
      emergencyContact = '',
      nationality = 'Cambodian',
      startDate = new Date().toISOString().split('T')[0],
      leaseEnd = null,
      depositUsd = 0,
    } = body;

    if (!fullName || !phone) {
      return NextResponse.json({ success: false, error: "Name and phone are required" }, { status: 400 });
    }
    const deposit = Number(depositUsd);
    if (!Number.isFinite(deposit) || deposit < 0) {
      return NextResponse.json({ success: false, error: "Invalid deposit amount" }, { status: 400 });
    }

    // A tenant may only be assigned to a room that belongs to this landlord.
    if (roomId) {
      const room = await sql`
        SELECT id FROM rooms
        WHERE id = ${roomId} AND (property_id = ${property.id} OR landlord_id = ${landlordId});
      `;
      if (room.length === 0) {
        return NextResponse.json({ success: false, error: "Room not found" }, { status: 404 });
      }
    }

    // Insert tenant
    const inserted = await sql`
      INSERT INTO tenants (
        property_id,
        landlord_id,
        room_id,
        full_name,
        phone,
        telegram,
        national_id,
        emergency_contact,
        nationality,
        start_date,
        lease_end,
        deposit_usd,
        status
      )
      VALUES (
        ${property.id},
        ${landlordId},
        ${roomId || null},
        ${fullName},
        ${phone},
        ${telegram},
        ${nationalId},
        ${emergencyContact},
        ${nationality},
        ${startDate},
        ${leaseEnd},
        ${deposit},
        'Active'
      )
      RETURNING *;
    `;

    // If assigned to a room, update room status to 'occupied'
    if (roomId) {
      await sql`
        UPDATE rooms 
        SET status = 'occupied' 
        WHERE id = ${roomId} AND (property_id = ${property.id} OR landlord_id = ${landlordId});
      `;
    }

    return NextResponse.json({
      success: true,
      tenant: inserted[0],
      message: `Tenant ${fullName} registered successfully!`,
    }, { status: 201 });
  } catch (error: any) {
    console.error("Error registering tenant:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

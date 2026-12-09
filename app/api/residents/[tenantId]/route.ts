import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { activeTenancyForTenant, settleTenancy } from "@/lib/tenancy/settlement";

// PUT /api/residents/[tenantId]
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const landlord = await getCurrentLandlord("residents");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { tenantId } = await params;
    const body = await req.json();

    const {
      fullName,
      phone,
      telegram,
      roomId,
      nationalId,
      emergencyContact,
      nationality,
      status,
      depositUsd,
      leaseEnd,
    } = body;

    if (roomId !== undefined && roomId !== null) {
      const room = await sql`
        SELECT id FROM rooms
        WHERE id = ${roomId} AND (property_id = ${landlord.property.id}
          OR (${landlord.modules === null} AND landlord_id = ${landlord.landlordId}));
      `;
      if (room.length === 0) {
        return NextResponse.json({ success: false, error: "Room not found" }, { status: 404 });
      }
    }

    if (depositUsd !== undefined) {
      const deposit = Number(depositUsd);
      if (!Number.isFinite(deposit) || deposit < 0) {
        return NextResponse.json({ success: false, error: "Invalid deposit amount" }, { status: 400 });
      }
    }
    if (status !== undefined) {
      const allowedStatuses = new Set(["Active", "Inactive", "Moved Out"]);
      if (!allowedStatuses.has(status)) {
        return NextResponse.json({ success: false, error: "Invalid tenant status" }, { status: 400 });
      }
    }

    const updated = await sql`
      UPDATE tenants
      SET
        full_name = COALESCE(${fullName}, full_name),
        phone = COALESCE(${phone}, phone),
        telegram = COALESCE(${telegram}, telegram),
        room_id = COALESCE(${roomId}, room_id),
        national_id = COALESCE(${nationalId}, national_id),
        emergency_contact = COALESCE(${emergencyContact}, emergency_contact),
        nationality = COALESCE(${nationality}, nationality),
        status = COALESCE(${status}, status),
        deposit_usd = COALESCE(${depositUsd !== undefined ? parseFloat(depositUsd) : null}, deposit_usd),
        lease_end = COALESCE(${leaseEnd}, lease_end)
      WHERE id = ${tenantId} AND (property_id = ${landlord.property.id}
        OR (${landlord.modules === null} AND landlord_id = ${landlord.landlordId}))
      RETURNING *;
    `;

    if (updated.length === 0) {
      return NextResponse.json({ success: false, error: "Tenant not found" }, { status: 404 });
    }

    // Keep the live tenancy in step with the tenant record: a room change moves
    // the contract, and the rent follows the new room's price.
    if (roomId !== undefined && roomId !== null) {
      const tenancy = await activeTenancyForTenant(tenantId, landlord.property.id);
      if (tenancy && tenancy.roomId !== roomId) {
        const room = await sql`SELECT price_usd FROM rooms WHERE id = ${roomId} LIMIT 1;`;
        await sql`
          UPDATE tenancies
          SET room_id = ${roomId}, rent_usd = ${Number(room[0]?.price_usd) || 0}, updated_at = now()
          WHERE id = ${tenancy.id};
        `;
      }
    }

    return NextResponse.json({
      success: true,
      tenant: updated[0],
      message: "Tenant details updated successfully",
    });
  } catch (error: any) {
    console.error("Error updating tenant:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/residents/[tenantId] - Move out tenant
 *
 * Kept for existing callers. It no longer deletes the person: it ends the
 * tenancy and settles the deposit, so the room's history and the money record
 * survive. Use POST .../move-out to record deductions.
 */
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const landlord = await getCurrentLandlord("residents");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { tenantId } = await params;

    const existing = await sql`
      SELECT id FROM tenants
      WHERE id = ${tenantId} AND (property_id = ${landlord.property.id}
        OR (${landlord.modules === null} AND landlord_id = ${landlord.landlordId}));
    `;
    if (existing.length === 0) {
      return NextResponse.json({ success: false, error: "Tenant not found" }, { status: 404 });
    }

    const tenancy = await activeTenancyForTenant(tenantId, landlord.property.id);
    if (!tenancy) {
      // No tenancy on record (legacy row): just free the room and mark the person.
      await sql`
        UPDATE rooms SET status = 'vacant'
        WHERE id = (SELECT room_id FROM tenants WHERE id = ${tenantId});
      `;
      await sql`UPDATE tenants SET status = 'Moved Out' WHERE id = ${tenantId};`;
      return NextResponse.json({
        success: true,
        message: "Tenant moved out and room marked as vacant successfully",
      });
    }

    const statement = await settleTenancy({
      tenancyId: tenancy.id,
      propertyId: landlord.property.id,
      reason: "Moved out",
      receivedBy: landlord.landlordId,
    });

    return NextResponse.json({
      success: true,
      statement,
      message: "Tenant moved out and room marked as vacant successfully",
    });
  } catch (error: any) {
    console.error("Error moving out tenant:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

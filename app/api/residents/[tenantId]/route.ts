import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { activeTenancyForTenant, adjustDepositLedger, settleTenancy } from "@/lib/tenancy/settlement";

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
      // Checkout is a money event (deposit settlement), not a status flip.
      // Routing it through PUT would bypass the settlement entirely and
      // strand the deposit — force the move-out endpoint instead.
      if (status === "Moved Out") {
        return NextResponse.json(
          { success: false, error: "Use the move-out settlement to check out a tenant — this keeps the deposit auditable." },
          { status: 400 },
        );
      }
      const allowedStatuses = new Set(["Active", "Inactive"]);
      if (!allowedStatuses.has(status)) {
        return NextResponse.json({ success: false, error: "Invalid tenant status" }, { status: 400 });
      }
    }

    // Load the current row first: transfer and deposit guards below need the
    // room/deposit the tenant has *now*, not what the client claims.
    const current = await sql`
      SELECT id, room_id, deposit_usd, status FROM tenants
      WHERE id = ${tenantId} AND (property_id = ${landlord.property.id}
        OR (${landlord.modules === null} AND landlord_id = ${landlord.landlordId}));
    `;
    if (current.length === 0) {
      return NextResponse.json({ success: false, error: "Tenant not found" }, { status: 404 });
    }
    const currentRoomId = (current[0].room_id ?? null) as string | null;
    const currentDepositUsd = Number(current[0].deposit_usd) || 0;

    // A transfer may only land in a room with nobody living there: no active
    // tenant row and no active tenancy (the DB's partial unique index on
    // tenancies is the backstop, this is the landlord-friendly error).
    if (roomId !== undefined && roomId !== null && roomId !== currentRoomId) {
      const [destTenant, destTenancy] = await Promise.all([
        sql`
          SELECT id FROM tenants
          WHERE room_id = ${roomId} AND LOWER(COALESCE(status, 'active')) = 'active' AND id <> ${tenantId}
          LIMIT 1;
        `,
        sql`
          SELECT id FROM tenancies WHERE room_id = ${roomId} AND status = 'active' LIMIT 1;
        `,
      ]);
      // An active tenancy on the destination that belongs to THIS tenant
      // (stale room_id on the tenant row) is not a conflict.
      const ownTenancy = destTenancy.length > 0
        ? await activeTenancyForTenant(tenantId, landlord.property.id)
        : null;
      const destTenancyTaken = destTenancy.length > 0 && ownTenancy?.roomId !== roomId;
      if (destTenant.length > 0 || destTenancyTaken) {
        return NextResponse.json(
          { success: false, error: "That room already has a tenant. Move them out or pick a vacant room." },
          { status: 409 },
        );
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
      // Stored room statuses follow the move too (display derives occupancy,
      // but reports and exports read the column).
      if (currentRoomId && currentRoomId !== roomId) {
        await sql`
          UPDATE rooms SET status = 'vacant' WHERE id = ${currentRoomId} AND status = 'occupied';
        `;
      }
      if (currentRoomId !== roomId) {
        await sql`
          UPDATE rooms SET status = 'occupied' WHERE id = ${roomId} AND status <> 'maintenance';
        `;
      }
    }

    // A deposit edit must move the ledger, not just the tenant column —
    // exact-cents target, one reconciling entry (top-up or reduction).
    let depositAdjustmentResult: { heldBeforeUsd: number; heldAfterUsd: number; deltaUsd: number } | null = null;
    if (depositUsd !== undefined && Number(depositUsd) !== currentDepositUsd) {
      const tenancy = await activeTenancyForTenant(tenantId, landlord.property.id);
      if (tenancy) {
        depositAdjustmentResult = await adjustDepositLedger(
          tenancy.id,
          landlord.property.id,
          Number(depositUsd),
          "Deposit updated via tenant edit",
        );
      }
    }

    return NextResponse.json({
      success: true,
      tenant: updated[0],
      depositAdjustment: depositAdjustmentResult,
      message: "Tenant details updated successfully",
    });
  } catch (error) {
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
  } catch (error) {
    console.error("Error moving out tenant:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

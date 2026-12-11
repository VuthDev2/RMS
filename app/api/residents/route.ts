import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { depositGuidance, leaseMonthsBetween, leaseStatusFor } from "@/lib/tenancy/lease";
import { todayIn } from "@/lib/automation";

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
      WHERE t.property_id = ${property.id}
        OR (${landlord.modules === null} AND t.landlord_id = ${landlordId})
      ORDER BY r.room_number ASC, t.full_name ASC;
    `;

    const today = todayIn();
    const tenantsWithLease = tenants.map((t: Record<string, unknown>) => {
      const lease = leaseStatusFor(t.lease_end as string | null, today);
      return { ...t, lease_status: lease.status, lease_days_to_end: lease.daysToEnd,
        deposit_guidance: depositGuidance({ monthlyRentUsd: Number(t.rent_amount) || 0, depositUsd: Number(t.deposit_usd) || 0, leaseMonths: leaseMonthsBetween(String(t.start_date ?? today), t.lease_end as string | null) }) };
    });
    return NextResponse.json({
      success: true,
      tenants: tenantsWithLease,
    });
  } catch (error) {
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

    // A tenant may only be assigned to a room that belongs to this landlord,
    // and only if that room is not already under an active tenancy.
    let roomRentUsd = 0;
    if (roomId) {
      const room = await sql`
        SELECT id, price_usd FROM rooms
        WHERE id = ${roomId} AND (property_id = ${property.id}
          OR (${landlord.modules === null} AND landlord_id = ${landlordId}));
      `;
      if (room.length === 0) {
        return NextResponse.json({ success: false, error: "Room not found" }, { status: 404 });
      }
      roomRentUsd = Number(room[0].price_usd) || 0;

      const occupied = await sql`
        SELECT id FROM tenancies WHERE room_id = ${roomId} AND status = 'active' LIMIT 1;
      `;
      if (occupied.length > 0) {
        return NextResponse.json(
          { success: false, error: "That room already has an active tenancy" },
          { status: 409 }
        );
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

    // Move-in creates the contract, its primary occupant and the deposit held.
    if (roomId) {
      const tenancy = await sql`
        INSERT INTO tenancies (
          property_id, room_id, tenant_id, start_date, status, rent_usd, deposit_usd
        )
        VALUES (
          ${property.id}, ${roomId}, ${inserted[0].id}, ${startDate}, 'active',
          ${roomRentUsd}, ${deposit}
        )
        RETURNING id;
      `;

      await sql`
        INSERT INTO tenancy_tenants (tenancy_id, tenant_id, role)
        VALUES (${tenancy[0].id}, ${inserted[0].id}, 'primary');
      `;

      if (deposit > 0) {
        const depositRow = await sql`
          INSERT INTO deposits (tenancy_id, property_id, amount_usd)
          VALUES (${tenancy[0].id}, ${property.id}, ${deposit})
          RETURNING id;
        `;
        await sql`
          INSERT INTO deposit_entries (deposit_id, type, description, amount_usd)
          VALUES (${depositRow[0].id}, 'received', 'Deposit received at move-in', ${deposit});
        `;
      }

      await sql`
        UPDATE rooms 
        SET status = 'occupied' 
        WHERE id = ${roomId} AND (property_id = ${property.id}
          OR (${landlord.modules === null} AND landlord_id = ${landlordId}));
      `;
    }

    return NextResponse.json({
      success: true,
      tenant: inserted[0],
      depositGuidance: depositGuidance({ monthlyRentUsd: roomRentUsd, depositUsd: deposit, leaseMonths: leaseMonthsBetween(startDate, leaseEnd) }),
      leaseStatus: leaseStatusFor(leaseEnd, todayIn()),
      message: `Tenant ${fullName} registered successfully!`,
    }, { status: 201 });
  } catch (error) {
    console.error("Error registering tenant:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

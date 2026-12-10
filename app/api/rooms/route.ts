import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { currentBillingMonth, isBillingMonth } from "@/lib/billing";
import { effectiveInvoiceStatus, effectiveRoomStatus } from "@/lib/billing/invoice-status";

interface RoomRegistryRow {
  id: string;
  room_number: string;
  floor: number | null;
  price_usd: number | string;
  room_type: string;
  status: string | null;
  tenant_id: string | null;
  invoice_status: string | null;
  invoice_balance_usd: number | string | null;
}

// GET /api/rooms?month=YYYY-MM
export async function GET(req: Request) {
  try {
    const landlord = await getCurrentLandlord("rooms");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { property } = landlord;
    const monthParam = new URL(req.url).searchParams.get("month");
    const month = isBillingMonth(monthParam) ? monthParam : currentBillingMonth();

    const rooms = await sql`
      SELECT 
        r.id,
        r.room_number,
        r.floor,
        r.price_usd,
        r.status,
        COALESCE(r.room_type, 'Fan') as room_type,
        r.created_at,
        t.id as tenant_id,
        t.full_name as tenant_name,
        t.phone as tenant_phone,
        t.telegram as tenant_telegram,
        t.start_date as tenant_start_date,
        t.lease_end as tenant_lease_end,
        COALESCE(t.deposit_usd, 0) as tenant_deposit_usd,
        inv.id as invoice_id,
        inv.invoice_number,
        COALESCE(inv.status, 'unpaid') as invoice_status,
        COALESCE(inv.total_usd, r.price_usd) as invoice_total_usd,
        COALESCE(inv.balance_usd, CASE WHEN LOWER(COALESCE(inv.status, '')) = 'paid' THEN 0 ELSE r.price_usd END) as invoice_balance_usd,
        COALESCE(inv.total_khr, 0) as invoice_total_khr,
        inv.paid_at as invoice_paid_at,
        COALESCE(m.electric_new, 0) as electric_current,
        COALESCE(m.electric_new - m.electric_old, 0) as electric_used,
        COALESCE(m.water_new, 0) as water_current,
        COALESCE(m.water_new - m.water_old, 0) as water_used
      FROM rooms r
      LEFT JOIN tenants t ON t.room_id = r.id AND LOWER(t.status) = 'active'
      LEFT JOIN invoices inv ON inv.room_id = r.id AND inv.month_year = ${month}
      LEFT JOIN meter_readings m ON m.room_id = r.id AND m.month_year = ${month}
      WHERE r.property_id = ${property.id}
      ORDER BY r.floor ASC, r.room_number ASC;
    `;

    // Derive statuses instead of trusting stored fields: a room is occupied
    // because an active tenant is assigned, and an open invoice from a past
    // month is overdue.
    const derivedRooms = (rooms as RoomRegistryRow[]).map((room) => ({
      ...room,
      status: effectiveRoomStatus({
        storedStatus: room.status,
        hasActiveTenant: !!room.tenant_id,
      }),
      invoice_status: effectiveInvoiceStatus({
        status: room.invoice_status,
        monthYear: month,
        balanceUsd: room.invoice_balance_usd,
        currentMonth: month,
      }),
    }));

    return NextResponse.json({
      success: true,
      month,
      rooms: derivedRooms,
      property: {
        id: property.id,
        name: property.name,
        ownerName: landlord.user?.name || "",
        phone: property.phone || "",
        address: property.address || "",
        district: [property.sangkat, property.khan, property.province].filter(Boolean).join(", "),
        exchangeRate: property.exchange_rate || 4100,
        abaAccountName: property.aba_account_name || "",
        abaAccountNumber: property.aba_account_number || "",
        electricRateKhr: property.electric_rate_khr || 1000,
        waterRateKhr: property.water_rate_khr || 2000,
        garbageFeeKhr: property.garbage_fee_khr || 5000,
      },
    });
  } catch (error) {
    console.error("Error fetching rooms:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

// POST /api/rooms - Add a new room to this property
export async function POST(req: Request) {
  try {
    const landlord = await getCurrentLandlord("rooms");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { property, landlordId } = landlord;
    const body = await req.json();

    const { roomNumber, floor = 1, priceUsd, roomType = 'Standard', status = 'vacant' } = body;
    // Fall back to the property's default rent when the form leaves it empty.
    const rentUsd =
      priceUsd === undefined || priceUsd === null || priceUsd === ''
        ? Number(property.default_rent_usd) || 65
        : Number(priceUsd);

    if (!roomNumber) {
      return NextResponse.json({ success: false, error: "Room number is required" }, { status: 400 });
    }
    const floorNumber = Number.parseInt(String(floor), 10);
    if (!Number.isFinite(rentUsd) || rentUsd < 0) {
      return NextResponse.json({ success: false, error: "Invalid room rent" }, { status: 400 });
    }
    if (!Number.isInteger(floorNumber) || floorNumber < 0) {
      return NextResponse.json({ success: false, error: "Invalid floor" }, { status: 400 });
    }
    if (!["vacant", "occupied", "maintenance"].includes(status)) {
      return NextResponse.json({ success: false, error: "Invalid room status" }, { status: 400 });
    }

    const inserted = await sql`
      INSERT INTO rooms (
        property_id,
        landlord_id,
        room_number,
        floor,
        price_usd,
        room_type,
        status
      )
      VALUES (
        ${property.id},
        ${landlordId},
        ${roomNumber},
        ${floorNumber},
        ${Number.isFinite(rentUsd) ? rentUsd : 65},
        ${roomType},
        ${status}
      )
      ON CONFLICT (property_id, room_number) DO NOTHING
      RETURNING *;
    `;

    if (inserted.length === 0) {
      return NextResponse.json(
        { success: false, error: `Room ${roomNumber} already exists` },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      room: inserted[0],
      message: `Room ${roomNumber} created successfully!`,
    }, { status: 201 });
  } catch (error) {
    console.error("Error creating room:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

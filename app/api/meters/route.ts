import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { currentBillingMonth, isBillingMonth } from "@/lib/billing";

// GET /api/meters?month=YYYY-MM
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const monthParam = searchParams.get("month");
    const month = isBillingMonth(monthParam) ? monthParam : currentBillingMonth();

    const landlord = await getCurrentLandlord("meters");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { property, landlordId } = landlord;

    // 1. Fetch rooms for this landlord's property
    const rows = await sql`
      SELECT 
        r.id as room_id,
        r.room_number,
        r.floor,
        r.price_usd as room_price_usd,
        r.status as room_status,
        t.id as tenant_id,
        t.full_name as tenant_name,
        t.phone as tenant_phone,
        t.telegram as tenant_telegram,
        COALESCE(m.electric_old, 0) as electric_old,
        COALESCE(m.electric_new, 0) as electric_new,
        COALESCE(m.water_old, 0) as water_old,
        COALESCE(m.water_new, 0) as water_new,
        m.id as reading_id
      FROM rooms r
      LEFT JOIN tenants t ON t.room_id = r.id AND LOWER(t.status) = 'active'
      LEFT JOIN meter_readings m ON m.room_id = r.id AND m.month_year = ${month}
      WHERE r.property_id = ${property.id}
        OR (${landlord.modules === null} AND r.landlord_id = ${landlordId})
      ORDER BY r.room_number ASC;
    `;

    // 2. Fetch invoices for this month scoped to this landlord
    const invoices = await sql`
      SELECT id, room_id, invoice_number, total_khr, total_usd, status, payment_method
      FROM invoices
      WHERE month_year = ${month}
        AND (property_id = ${property.id}
          OR (${landlord.modules === null} AND landlord_id = ${landlordId}));
    `;

    const invoiceMap = new Map();
    for (const inv of invoices) {
      invoiceMap.set(inv.room_id, inv);
    }

    const formattedRooms = rows.map((row) => {
      const eOld = Number(row.electric_old);
      const eNew = Number(row.electric_new);
      const wOld = Number(row.water_old);
      const wNew = Number(row.water_new);
      const eUsage = Math.max(0, eNew - eOld);
      const wUsage = Math.max(0, wNew - wOld);

      const existingInv = invoiceMap.get(row.room_id);

      return {
        id: row.room_id,
        readingId: row.reading_id,
        roomNumber: row.room_number,
        tenantName: row.tenant_name || (row.room_status === "vacant" ? "បន្ទប់ទំនេរ" : "អ្នកជួល"),
        tenantPhone: row.tenant_phone || "",
        tenantTelegram: row.tenant_telegram || "",
        roomPriceUsd: Number(row.room_price_usd),
        electricOld: eOld,
        electricNew: eNew,
        electricUsage: eUsage,
        waterOld: wOld,
        waterNew: wNew,
        waterUsage: wUsage,
        status: existingInv
          ? existingInv.status === "paid"
            ? "paid"
            : "invoiced"
          : eNew > 0 || wNew > 0
          ? "recorded"
          : "pending",
        invoice: existingInv || null,
      };
    });

    return NextResponse.json({
      success: true,
      month,
      property: {
        id: property.id,
        name: property.name,
        abaAccountName: property.aba_account_name,
        abaAccountNumber: property.aba_account_number,
        phone: property.phone,
      },
      rates: {
        electricRateKhr: property.electric_rate_khr,
        waterRateKhr: property.water_rate_khr,
        electricTariffMode: property.electric_tariff_mode || "flat",
        waterTariffMode: property.water_tariff_mode || "flat",
        garbageFeeKhr: property.garbage_fee_khr,
        exchangeRate: property.exchange_rate,
      },
      rooms: formattedRooms,
    });
  } catch (error) {
    console.error("Error fetching meters:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

// POST /api/meters (Save batch meter readings)
export async function POST(req: Request) {
  try {
    const landlord = await getCurrentLandlord("meters");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const month = isBillingMonth(body?.month) ? body.month : currentBillingMonth();
    const { readings } = body;

    if (!Array.isArray(readings)) {
      return NextResponse.json(
        { success: false, error: "readings must be an array" },
        { status: 400 }
      );
    }

    // Only readings for rooms owned by this landlord may be written.
    const roomIds = [...new Set(readings.map((r: { roomId?: unknown }) => String(r?.roomId)))].filter(Boolean);
    const invalidRoomId = roomIds.find(
      (id: string) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    );
    if (invalidRoomId) {
      return NextResponse.json(
        { success: false, error: "Invalid room id" },
        { status: 400 }
      );
    }
    if (roomIds.length > 0) {
      const ownedRooms = await sql`
        SELECT id FROM rooms
        WHERE id = ANY(${roomIds}::uuid[])
          AND (property_id = ${landlord.property.id}
            OR (${landlord.modules === null} AND landlord_id = ${landlord.landlordId}));
      `;
      const ownedIds = new Set(ownedRooms.map((row) => row.id));
      if (ownedIds.size !== roomIds.length) {
        return NextResponse.json(
          { success: false, error: "One or more rooms do not belong to this property" },
          { status: 403 }
        );
      }
    }

    for (const r of readings) {
      const values = [r.electricOld, r.electricNew, r.waterOld, r.waterNew].map(Number);
      if (
        values.some((value) => !Number.isFinite(value) || value < 0) ||
        values[1] < values[0] ||
        values[3] < values[2]
      ) {
        return NextResponse.json(
          { success: false, error: "Meter readings must be non-negative and new readings cannot decrease" },
          { status: 400 }
        );
      }
      await sql`
        INSERT INTO meter_readings (room_id, month_year, electric_old, electric_new, water_old, water_new)
        VALUES (${r.roomId}, ${month}, ${r.electricOld}, ${r.electricNew}, ${r.waterOld}, ${r.waterNew})
        ON CONFLICT (room_id, month_year) 
        DO UPDATE SET 
          electric_old = EXCLUDED.electric_old,
          electric_new = EXCLUDED.electric_new,
          water_old = EXCLUDED.water_old,
          water_new = EXCLUDED.water_new,
          recorded_at = now();
      `;
    }

    return NextResponse.json({ success: true, message: "Readings saved successfully to Neon Postgres!" });
  } catch (error) {
    console.error("Error saving meter readings:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { effectiveRoomStatus } from "@/lib/billing/invoice-status";

interface PropertyRoomRow {
  id: string;
  property_id: string;
  room_number: string;
  floor: number | null;
  price_usd: number | string;
  room_type: string;
  stored_status: string | null;
  tenant_id: string | null;
  tenant_name: string | null;
  tenant_phone: string | null;
}

interface FixedFeeInput {
  label?: unknown;
  amountUsd?: unknown;
}

// GET /api/properties
// Returns every property owned by the signed-in landlord, with occupancy/
// revenue stats, plus the flat room registry used by the asset page.
export async function GET() {
  try {
    const landlord = await getCurrentLandlord("settings");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    // Occupancy is derived from active tenants, not from the stored status
    // field, so the two can never disagree.
    const properties = await sql`
      SELECT
        p.*,
        COUNT(r.id)::int AS total_rooms,
        (COUNT(r.id) FILTER (WHERE act.tenant_id IS NOT NULL))::int AS occupied_rooms,
        COALESCE(SUM(r.price_usd) FILTER (WHERE act.tenant_id IS NOT NULL), 0)::float AS monthly_revenue_usd
      FROM properties p
      LEFT JOIN rooms r ON r.property_id = p.id
      LEFT JOIN LATERAL (
        SELECT t.id AS tenant_id
        FROM tenants t
        WHERE t.room_id = r.id AND LOWER(t.status) = 'active'
        LIMIT 1
      ) act ON TRUE
      WHERE p.landlord_id = ${landlord.landlordId}
        AND (${landlord.modules === null} OR p.id = ${landlord.property.id})
      GROUP BY p.id
      ORDER BY p.created_at ASC;
    `;

    const rooms = await sql`
      SELECT
        r.id,
        r.property_id,
        r.room_number,
        r.floor,
        r.price_usd,
        COALESCE(NULLIF(r.room_type, ''), 'Standard') AS room_type,
        LOWER(COALESCE(r.status, 'vacant')) AS stored_status,
        t.id AS tenant_id,
        t.full_name AS tenant_name,
        t.phone AS tenant_phone
      FROM rooms r
      JOIN properties p ON p.id = r.property_id
      LEFT JOIN LATERAL (
        SELECT id, full_name, phone
        FROM tenants
        WHERE room_id = r.id AND LOWER(status) = 'active'
        ORDER BY created_at DESC
        LIMIT 1
      ) t ON TRUE
      WHERE p.landlord_id = ${landlord.landlordId}
        AND (${landlord.modules === null} OR p.id = ${landlord.property.id})
      ORDER BY p.created_at ASC, r.floor ASC, r.room_number ASC;
    `;

    const derivedRooms = (rooms as PropertyRoomRow[]).map((room) => ({
      ...room,
      status: effectiveRoomStatus({
        storedStatus: room.stored_status,
        hasActiveTenant: !!room.tenant_id,
      }),
    }));

    return NextResponse.json({
      success: true,
      currentProperty: landlord.property,
      properties,
      rooms: derivedRooms,
    });
  } catch (error) {
    console.error("Error fetching property:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

// POST /api/properties — create an additional property for this landlord
export async function POST(req: Request) {
  try {
    const landlord = await getCurrentLandlord("settings");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    if (landlord.modules !== null) {
      return NextResponse.json({ success: false, error: "Only the owner can create properties" }, { status: 403 });
    }

    const body = await req.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      return NextResponse.json({ success: false, error: "Property name is required" }, { status: 400 });
    }

    const { address, province, khan, sangkat, phone } = body;
    const propertyType = typeof body.propertyType === "string" && body.propertyType ? body.propertyType : "dormitory";

    const created = await sql`
      INSERT INTO properties (
        landlord_id,
        name,
        property_type,
        address,
        province,
        khan,
        sangkat,
        phone,
        aba_account_name
      )
      VALUES (
        ${landlord.landlordId},
        ${name},
        ${propertyType},
        ${address || null},
        ${province || null},
        ${khan || null},
        ${sangkat || null},
        ${phone || null},
        ${landlord.user.name}
      )
      RETURNING *;
    `;

    return NextResponse.json({ success: true, property: created[0] }, { status: 201 });
  } catch (error) {
    console.error("Error creating property:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

// PUT /api/properties
// Update active property settings (ABA details, utility rates, name)
export async function PUT(req: Request) {
  try {
    const landlord = await getCurrentLandlord("settings");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      name,
      abaAccountName,
      abaAccountNumber,
      phone,
      electricRateKhr,
      waterRateKhr,
      garbageFeeKhr,
      exchangeRate,
      province,
      khan,
      sangkat,
      address,
      defaultRentUsd,
      billingDay,
      fixedFees,
      firstBillIncludeUtilities,
      telegramChatId,
      graceDays,
      lateFeeType,
      lateFeeValue,
      lateFeeCapUsd,
      electricTariffMode,
      waterTariffMode,
    } = body;

    // Recurring fixed fees (WiFi, parking, …) are stored as a small JSON list.
    const normalizedFees = Array.isArray(fixedFees)
      ? (fixedFees as FixedFeeInput[])
          .map((fee) => ({
            label: String(fee?.label ?? "").trim().slice(0, 60),
            amountUsd: Number(fee?.amountUsd),
          }))
          .filter((fee) => fee.label && Number.isFinite(fee.amountUsd) && fee.amountUsd >= 0)
      : null;

    const normalizedBillingDay =
      billingDay === undefined || billingDay === null || billingDay === ""
        ? null
        : Math.min(28, Math.max(1, parseInt(String(billingDay), 10) || 1));

    // Late-fee policy. 'none' disables the whole feature rather than charging 0.
    const normalizedLateFeeType = ["none", "flat", "percent"].includes(String(lateFeeType))
      ? String(lateFeeType)
      : null;
    const normalizedGraceDays =
      graceDays === undefined || graceDays === null || graceDays === ""
        ? null
        : Math.min(365, Math.max(0, parseInt(String(graceDays), 10) || 0));
    const normalizedLateFeeValue =
      lateFeeValue === undefined || lateFeeValue === null || lateFeeValue === ""
        ? null
        : Math.max(0, Number(lateFeeValue) || 0);
    const normalizedLateFeeCap =
      lateFeeCapUsd === undefined || lateFeeCapUsd === null || lateFeeCapUsd === ""
        ? null
        : Math.max(0, Number(lateFeeCapUsd) || 0);

    const normalizedElectricTariffMode = ["flat", "edc_tiered"].includes(String(electricTariffMode)) ? String(electricTariffMode) : null;
    const normalizedWaterTariffMode = ["flat", "ppwsa_tiered"].includes(String(waterTariffMode)) ? String(waterTariffMode) : null;

    const updated = await sql`
      UPDATE properties
      SET 
        name = COALESCE(${name}, name),
        aba_account_name = COALESCE(${abaAccountName}, aba_account_name),
        aba_account_number = COALESCE(${abaAccountNumber}, aba_account_number),
        phone = COALESCE(${phone}, phone),
        electric_rate_khr = COALESCE(${electricRateKhr}, electric_rate_khr),
        water_rate_khr = COALESCE(${waterRateKhr}, water_rate_khr),
        electric_tariff_mode = COALESCE(${normalizedElectricTariffMode}, electric_tariff_mode),
        water_tariff_mode = COALESCE(${normalizedWaterTariffMode}, water_tariff_mode),
        garbage_fee_khr = COALESCE(${garbageFeeKhr}, garbage_fee_khr),
        exchange_rate = COALESCE(${exchangeRate}, exchange_rate),
        default_rent_usd = COALESCE(${defaultRentUsd}, default_rent_usd),
        billing_day = COALESCE(${normalizedBillingDay}, billing_day),
        grace_days = COALESCE(${normalizedGraceDays}, grace_days),
        late_fee_type = COALESCE(${normalizedLateFeeType}, late_fee_type),
        late_fee_value = COALESCE(${normalizedLateFeeValue}, late_fee_value),
        late_fee_cap_usd = COALESCE(${normalizedLateFeeCap}, late_fee_cap_usd),
        fixed_fees = COALESCE(${normalizedFees ? JSON.stringify(normalizedFees) : null}::jsonb, fixed_fees),
        first_bill_include_utilities = COALESCE(${typeof firstBillIncludeUtilities === "boolean" ? firstBillIncludeUtilities : null}, first_bill_include_utilities),
        telegram_chat_id = COALESCE(${telegramChatId ? String(telegramChatId).trim().slice(0, 64) : null}, telegram_chat_id),
        province = COALESCE(${province}, province),
        khan = COALESCE(${khan}, khan),
        sangkat = COALESCE(${sangkat}, sangkat),
        address = COALESCE(${address}, address)
      WHERE id = ${landlord.property.id} AND landlord_id = ${landlord.landlordId}
      RETURNING *;
    `;

    return NextResponse.json({
      success: true,
      property: updated[0],
      message: "Property and utility rates updated successfully!",
    });
  } catch (error) {
    console.error("Error updating property:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

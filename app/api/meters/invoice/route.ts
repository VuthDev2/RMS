import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { currentBillingMonth, isBillingMonth } from "@/lib/billing";
import { billingDueDate, invoiceNumberFor } from "@/lib/billing/invoice";
import { replaceGeneratedInvoiceLines } from "@/lib/billing/lines";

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
      SELECT r.id, r.room_number, t.id as tenant_id, t.full_name as tenant_name, t.phone as tenant_phone
      FROM rooms r
      LEFT JOIN tenants t ON t.room_id = r.id AND LOWER(t.status) = 'active'
      WHERE r.id = ${roomId} AND (r.property_id = ${landlord.property.id}
        OR (${landlord.modules === null} AND r.landlord_id = ${landlord.landlordId}));
    `;
    if (room.length === 0) {
      return NextResponse.json({ success: false, error: "Room not found" }, { status: 404 });
    }

    const invoiceNumber = invoiceNumberFor(landlord.property.id, roomId, monthYear);
    const dueDate = billingDueDate(monthYear, landlord.property.billing_day);
    const exRate = landlord.property.exchange_rate || 4100;

    // Same invoice identity as the bulk generator, so a room can only ever have
    // one bill per month. `status` is deliberately not written on conflict: the
    // ledger decides paid/partial/pending.
    const result = await sql`
      INSERT INTO invoices (
        invoice_number,
        room_id,
        property_id,
        landlord_id,
        tenant_id,
        tenant_name,
        tenant_phone,
        month_year,
        room_rent_usd,
        electric_cost_khr,
        water_cost_khr,
        garbage_cost_khr,
        total_khr,
        total_usd,
        status,
        khqr_md5,
        due_date
      )
      VALUES (
        ${invoiceNumber},
        ${roomId},
        ${landlord.property.id},
        ${landlord.landlordId},
        ${room[0].tenant_id},
        ${room[0].tenant_name},
        ${room[0].tenant_phone},
        ${monthYear},
        ${roomRentUsd},
        ${electricCostKhr},
        ${waterCostKhr},
        ${garbageCostKhr},
        ${totalKhr},
        ${totalUsd},
        ${status},
        ${khqrMd5 || null},
        ${dueDate}
      )
      ON CONFLICT (room_id, month_year)
      DO UPDATE SET
        room_rent_usd = EXCLUDED.room_rent_usd,
        electric_cost_khr = EXCLUDED.electric_cost_khr,
        water_cost_khr = EXCLUDED.water_cost_khr,
        garbage_cost_khr = EXCLUDED.garbage_cost_khr,
        total_usd = EXCLUDED.total_usd + invoices.late_fee_usd,
        total_khr = EXCLUDED.total_khr + ROUND(invoices.late_fee_usd * ${exRate}),
        tenant_id = EXCLUDED.tenant_id,
        tenant_name = EXCLUDED.tenant_name,
        tenant_phone = EXCLUDED.tenant_phone,
        due_date = COALESCE(invoices.due_date, EXCLUDED.due_date),
        khqr_md5 = EXCLUDED.khqr_md5,
        property_id = EXCLUDED.property_id,
        landlord_id = EXCLUDED.landlord_id
      RETURNING *;
    `;

    await replaceGeneratedInvoiceLines(
      result[0].id as string,
      landlord.property.id,
      exRate,
      [
        { kind: "rent", description: "Monthly rent", amountUsd: Number(roomRentUsd) || 0, amountKhr: Math.round((Number(roomRentUsd) || 0) * exRate) },
        { kind: "electric", description: "Electricity", amountUsd: Math.round(((Number(electricCostKhr) || 0) / exRate) * 100) / 100, amountKhr: Number(electricCostKhr) || 0 },
        { kind: "water", description: "Water", amountUsd: Math.round(((Number(waterCostKhr) || 0) / exRate) * 100) / 100, amountKhr: Number(waterCostKhr) || 0 },
        { kind: "garbage", description: "Garbage", amountUsd: Math.round(((Number(garbageCostKhr) || 0) / exRate) * 100) / 100, amountKhr: Number(garbageCostKhr) || 0 },
        ...(Array.isArray(landlord.property.fixed_fees)
          ? landlord.property.fixed_fees
              .map((fee: { label?: unknown; amountUsd?: unknown }, index: number) => {
                const amountUsd = Math.round((Number(fee?.amountUsd) || 0) * 100) / 100;
                return amountUsd > 0
                  ? {
                      kind: "fixed_fee" as const,
                      description: String(fee?.label || "Fixed fee").trim().slice(0, 500),
                      amountUsd,
                      amountKhr: Math.round(amountUsd * exRate),
                      sourceKey: `fixed_fee:${index}`,
                    }
                  : null;
              })
              .filter((line): line is NonNullable<typeof line> => line !== null)
          : []),
      ]
    );

    const refreshed = await sql`SELECT * FROM invoices WHERE id = ${result[0].id}`;

    return NextResponse.json({
      success: true,
      invoice: refreshed[0] ?? result[0],
    });
  } catch (error) {
    console.error("Error creating invoice:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";

const CATEGORIES = ["plumbing", "electrical", "ac", "lock_key", "general"] as const;

// PATCH /api/technicians/[id] — update a handyman's details.
// Only the fields present in the body are written; everything else is kept.
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const landlord = await getCurrentLandlord("maintenance");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { property } = landlord;

    const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);

    const name = has("name") ? String(body.name || "").trim() : null;
    const phone = has("phone") ? String(body.phone || "").trim() : null;
    const telegram = has("telegram")
      ? body.telegram
        ? String(body.telegram).trim().replace(/^@/, "")
        : null
      : null;
    const category = has("category") && CATEGORIES.includes(body.category) ? body.category : null;
    const experience =
      has("experienceYears") && body.experienceYears !== "" && body.experienceYears !== null
        ? Number.parseInt(String(body.experienceYears), 10)
        : null;
    const rate =
      has("standardRateUsd") && body.standardRateUsd !== "" && body.standardRateUsd !== null
        ? Number.parseFloat(String(body.standardRateUsd))
        : null;
    const notes = has("notes") ? (body.notes ? String(body.notes).trim() : null) : null;

    if (has("name") && !name) {
      return NextResponse.json({ success: false, error: "name cannot be empty" }, { status: 400 });
    }
    if (has("phone") && !phone) {
      return NextResponse.json({ success: false, error: "phone cannot be empty" }, { status: 400 });
    }
    if (experience !== null && (!Number.isFinite(experience) || experience < 0)) {
      return NextResponse.json({ success: false, error: "experienceYears must be non-negative" }, { status: 400 });
    }
    if (rate !== null && (!Number.isFinite(rate) || rate < 0)) {
      return NextResponse.json({ success: false, error: "standardRateUsd must be non-negative" }, { status: 400 });
    }

    const updated = await sql`
      UPDATE technicians SET
        name = COALESCE(${name}, name),
        phone = COALESCE(${phone}, phone),
        telegram = CASE WHEN ${has("telegram")} THEN ${telegram} ELSE telegram END,
        category = COALESCE(${category}, category),
        experience_years = CASE WHEN ${has("experienceYears")} THEN ${experience} ELSE experience_years END,
        standard_rate_usd = CASE WHEN ${has("standardRateUsd")} THEN ${rate} ELSE standard_rate_usd END,
        notes = CASE WHEN ${has("notes")} THEN ${notes} ELSE notes END
      WHERE id = ${id} AND property_id = ${property.id}
      RETURNING id, name, phone, telegram, category, experience_years, standard_rate_usd, notes, created_at;
    `;

    if (updated.length === 0) {
      return NextResponse.json({ success: false, error: "Technician not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, technician: updated[0] });
  } catch (error: any) {
    console.error("Error updating technician:", error);
    return NextResponse.json({ success: false, error: "Failed to update technician" }, { status: 500 });
  }
}

// DELETE /api/technicians/[id] — remove a handyman from the directory.
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const landlord = await getCurrentLandlord("maintenance");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const deleted = await sql`
      DELETE FROM technicians
      WHERE id = ${id} AND property_id = ${landlord.property.id}
      RETURNING id;
    `;

    if (deleted.length === 0) {
      return NextResponse.json({ success: false, error: "Technician not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error deleting technician:", error);
    return NextResponse.json({ success: false, error: "Failed to delete technician" }, { status: 500 });
  }
}

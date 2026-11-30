import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";

const CATEGORIES = ["plumbing", "electrical", "ac", "lock_key", "general"] as const;

// GET /api/technicians — the handyman directory for the current property.
export async function GET() {
  try {
    const landlord = await getCurrentLandlord("maintenance");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const technicians = await sql`
      SELECT id, name, phone, telegram, category, experience_years, standard_rate_usd, notes, created_at
      FROM technicians
      WHERE property_id = ${landlord.property.id} AND is_active
      ORDER BY created_at ASC;
    `;

    return NextResponse.json({ success: true, technicians });
  } catch (error: any) {
    console.error("Error loading technicians:", error);
    return NextResponse.json({ success: false, error: "Failed to load technicians" }, { status: 500 });
  }
}

// POST /api/technicians — add a handyman to the directory.
export async function POST(req: Request) {
  try {
    const landlord = await getCurrentLandlord("maintenance");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const name = String(body.name || "").trim();
    const phone = String(body.phone || "").trim();
    const category = CATEGORIES.includes(body.category) ? body.category : "general";
    const telegram = body.telegram ? String(body.telegram).trim().replace(/^@/, "") : null;
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!name || !phone) {
      return NextResponse.json({ success: false, error: "name and phone are required" }, { status: 400 });
    }

    const experienceRaw = body.experienceYears;
    const experienceYears =
      experienceRaw === undefined || experienceRaw === null || experienceRaw === ""
        ? null
        : Number.parseInt(String(experienceRaw), 10);
    const rateRaw = body.standardRateUsd;
    const standardRateUsd =
      rateRaw === undefined || rateRaw === null || rateRaw === ""
        ? null
        : Number.parseFloat(String(rateRaw));
    if (experienceYears !== null && (!Number.isFinite(experienceYears) || experienceYears < 0)) {
      return NextResponse.json({ success: false, error: "experienceYears must be non-negative" }, { status: 400 });
    }
    if (standardRateUsd !== null && (!Number.isFinite(standardRateUsd) || standardRateUsd < 0)) {
      return NextResponse.json({ success: false, error: "standardRateUsd must be non-negative" }, { status: 400 });
    }

    const created = await sql`
      INSERT INTO technicians (
        property_id, landlord_id, name, phone, telegram, category, experience_years, standard_rate_usd, notes
      )
      VALUES (
        ${landlord.property.id},
        ${landlord.landlordId},
        ${name},
        ${phone},
        ${telegram},
        ${category},
        ${Number.isFinite(experienceYears as number) ? experienceYears : null},
        ${Number.isFinite(standardRateUsd as number) ? standardRateUsd : null},
        ${notes}
      )
      RETURNING id, name, phone, telegram, category, experience_years, standard_rate_usd, notes, created_at;
    `;

    return NextResponse.json({ success: true, technician: created[0] });
  } catch (error: any) {
    console.error("Error creating technician:", error);
    return NextResponse.json({ success: false, error: "Failed to save technician" }, { status: 500 });
  }
}

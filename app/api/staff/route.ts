import { NextResponse } from "next/server";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { sql } from "@/lib/neon/db";
import { getErrorMessage } from "@/lib/utils";

export async function GET() {
  const landlord = await getCurrentLandlord("settings");
  if (!landlord) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const roles = await sql`
      SELECT id, name, modules, created_at
      FROM staff_roles
      WHERE property_id = ${landlord.property.id}
      ORDER BY created_at ASC;
    `;
    const members = await sql`
      SELECT m.id, m.full_name, m.email, m.phone, m.role_id, m.is_active, m.created_at, m.invite_token, r.name AS role_name
      FROM staff_members m
      LEFT JOIN staff_roles r ON r.id = m.role_id
      WHERE m.property_id = ${landlord.property.id}
      ORDER BY m.created_at ASC;
    `;

    return NextResponse.json({
      success: true,
      roles,
      members,
      isOwner: landlord.modules === null,
      propertyId: landlord.property.id,
    });
  } catch (error) {
    console.error("Error loading staff:", error);
    return NextResponse.json({ success: false, error: "Failed to load staff" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const landlord = await getCurrentLandlord("settings");
  if (!landlord) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  if (landlord.modules !== null) {
    return NextResponse.json({ success: false, error: "Only the owner can manage staff" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = body.phone ? String(body.phone).trim() : null;
    const roleId = body.roleId ? String(body.roleId) : null;

    if (!fullName || !email) {
      return NextResponse.json({ success: false, error: "fullName and email are required" }, { status: 400 });
    }

    const created = await sql`
      INSERT INTO staff_members (property_id, landlord_id, full_name, email, phone, role_id)
      VALUES (${landlord.property.id}, ${landlord.landlordId}, ${fullName}, ${email}, ${phone}, ${roleId})
      RETURNING id, full_name, email, phone, role_id, is_active, created_at, invite_token;
    `;

    return NextResponse.json({ success: true, member: created[0] }, { status: 201 });
  } catch (error) {
    if (getErrorMessage(error).includes("staff_members_property_email_idx")) {
      return NextResponse.json({ success: false, error: "That email is already on the team" }, { status: 409 });
    }
    console.error("Error creating staff member:", error);
    return NextResponse.json({ success: false, error: "Failed to add staff member" }, { status: 500 });
  }
}

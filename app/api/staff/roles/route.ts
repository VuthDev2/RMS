import { NextResponse } from "next/server";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { sql } from "@/lib/neon/db";

const VALID_MODULES = ["rooms", "residents", "meters", "maintenance", "payments", "expenses", "reports", "settings"];

export async function POST(req: Request) {
  const landlord = await getCurrentLandlord("settings");
  if (!landlord) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  if (landlord.modules !== null) {
    return NextResponse.json({ success: false, error: "Only the owner can manage roles" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const modules = Array.isArray(body.modules)
      ? body.modules.filter((m: unknown) => VALID_MODULES.includes(String(m)))
      : [];

    if (!name) {
      return NextResponse.json({ success: false, error: "Role name is required" }, { status: 400 });
    }
    if (modules.length === 0) {
      return NextResponse.json({ success: false, error: "Select at least one module" }, { status: 400 });
    }

    const created = await sql`
      INSERT INTO staff_roles (property_id, name, modules)
      VALUES (${landlord.property.id}, ${name.slice(0, 60)}, ${JSON.stringify(modules)}::jsonb)
      RETURNING id, name, modules, created_at;
    `;

    return NextResponse.json({ success: true, role: created[0] }, { status: 201 });
  } catch (error: any) {
    console.error("Error creating role:", error);
    return NextResponse.json({ success: false, error: "Failed to create role" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const landlord = await getCurrentLandlord("settings");
  if (!landlord) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  if (landlord.modules !== null) {
    return NextResponse.json({ success: false, error: "Only the owner can manage roles" }, { status: 403 });
  }

  try {
    const roleId = new URL(req.url).searchParams.get("roleId");
    if (!roleId) {
      return NextResponse.json({ success: false, error: "roleId is required" }, { status: 400 });
    }
    await sql`
      DELETE FROM staff_roles
      WHERE id = ${roleId} AND property_id = ${landlord.property.id};
    `;
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error deleting role:", error);
    return NextResponse.json({ success: false, error: "Failed to delete role" }, { status: 500 });
  }
}

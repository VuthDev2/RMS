import { NextResponse } from "next/server";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { sql } from "@/lib/neon/db";

async function loadOwner() {
  const landlord = await getCurrentLandlord("settings");
  if (!landlord) return { error: NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 }) };
  if (landlord.modules !== null) {
    return { error: NextResponse.json({ success: false, error: "Only the owner can manage staff" }, { status: 403 }) };
  }
  return { landlord };
}

export async function PATCH(req: Request, { params }: { params: Promise<{ memberId: string }> }) {
  const { error, landlord } = await loadOwner();
  if (error) return error;

  try {
    const { memberId } = await params;
    const body = await req.json();

    const updated = await sql`
      UPDATE staff_members
      SET role_id = COALESCE(${body.roleId ? String(body.roleId) : null}, role_id),
          is_active = COALESCE(${typeof body.isActive === "boolean" ? body.isActive : null}, is_active),
          full_name = COALESCE(${body.fullName ? String(body.fullName).trim().slice(0, 120) : null}, full_name),
          phone = COALESCE(${body.phone ? String(body.phone).trim().slice(0, 40) : null}, phone)
      WHERE id = ${memberId} AND property_id = ${landlord!.property.id}
      RETURNING id, full_name, email, phone, role_id, is_active;
    `;

    if (updated.length === 0) {
      return NextResponse.json({ success: false, error: "Staff member not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, member: updated[0] });
  } catch (err: any) {
    console.error("Error updating staff member:", err);
    return NextResponse.json({ success: false, error: "Failed to update staff member" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ memberId: string }> }) {
  const { error, landlord } = await loadOwner();
  if (error) return error;

  try {
    const { memberId } = await params;
    const deleted = await sql`
      DELETE FROM staff_members
      WHERE id = ${memberId} AND property_id = ${landlord!.property.id}
      RETURNING id;
    `;
    if (deleted.length === 0) {
      return NextResponse.json({ success: false, error: "Staff member not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Error removing staff member:", err);
    return NextResponse.json({ success: false, error: "Failed to remove staff member" }, { status: 500 });
  }
}

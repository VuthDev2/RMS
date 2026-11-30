import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/landlord";
import { sql } from "@/lib/neon/db";

/**
 * GET /api/session/scope
 *
 * Returns what the signed-in user may reach. `modules: null` means the owner
 * (full access); an array is a staff member's granted modules. This route never
 * provisions a property, so the dashboard shell can call it safely.
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const owned = await sql`
      SELECT p.name FROM properties p
      WHERE p.landlord_id = ${user.id}
      ORDER BY p.created_at ASC
      LIMIT 1;
    `;
    if (owned.length > 0) {
      return NextResponse.json({
        success: true,
        isOwner: true,
        modules: null,
        roleName: null,
        propertyName: owned[0].name,
      });
    }

    const staff = await sql`
      SELECT m.is_active, p.name AS property_name, r.name AS role_name,
             COALESCE(r.modules, '[]'::jsonb) AS modules
      FROM staff_members m
      JOIN properties p ON p.id = m.property_id
      LEFT JOIN staff_roles r ON r.id = m.role_id
      WHERE lower(m.email) = lower(${user.email})
      ORDER BY m.created_at ASC
      LIMIT 1;
    `;

    if (staff.length === 0) {
      return NextResponse.json({ success: true, isOwner: true, modules: null, roleName: null, propertyName: null });
    }

    return NextResponse.json({
      success: true,
      isOwner: false,
      active: staff[0].is_active === true,
      modules: Array.isArray(staff[0].modules) ? staff[0].modules : [],
      roleName: staff[0].role_name,
      propertyName: staff[0].property_name,
    });
  } catch (error) {
    console.error("Error resolving session scope:", error);
    return NextResponse.json({ success: false, error: "Failed to resolve scope" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/neon/db";
import { verifyPortalToken } from "@/lib/portal/token";

// `door_lock` is the portal's legacy name for the same category the dashboard
// and technician directory call `lock_key`; both are accepted and stored as the
// canonical `lock_key` so tickets stay assignable.
const CATEGORIES = new Set(["plumbing", "electrical", "ac", "door_lock", "lock_key", "general"]);
const PRIORITIES = new Set(["low", "medium", "high"]);
const maintenanceBodySchema = z.object({
  propertyId: z.string().trim().min(1).max(200),
  roomId: z.string().trim().min(1).max(200),
  token: z.string().trim().min(1).max(200),
  category: z.string().trim().optional(),
  priority: z.string().trim().optional(),
  description: z.string().trim().min(5).max(2000),
});

// POST /api/portal/maintenance — tenant reports an issue from the public portal.
// Authorised by the room token in the body, not by a landlord session.
export async function POST(req: Request) {
  try {
    const parsedBody = maintenanceBodySchema.safeParse(await req.json());
    if (!parsedBody.success) {
      return NextResponse.json(
        { success: false, error: "Invalid maintenance request" },
        { status: 400 }
      );
    }
    const { propertyId, roomId, token, category, priority, description } = parsedBody.data;

    if (!verifyPortalToken(propertyId, roomId, token)) {
      return NextResponse.json({ success: false, error: "Invalid access link" }, { status: 403 });
    }

    const text = description;

    const rooms = await sql`
      SELECT id FROM rooms WHERE id = ${roomId} AND property_id = ${propertyId} LIMIT 1;
    `;
    if (rooms.length === 0) {
      return NextResponse.json({ success: false, error: "Room not found" }, { status: 404 });
    }

    const tenants = await sql`
      SELECT id FROM tenants
      WHERE room_id = ${roomId} AND LOWER(status) = 'active'
      ORDER BY created_at DESC LIMIT 1;
    `;

    const issueCategory =
      typeof category === "string" && CATEGORIES.has(category)
        ? category === "door_lock"
          ? "lock_key"
          : category
        : "general";
    const issuePriority =
      typeof priority === "string" && PRIORITIES.has(priority) ? priority : "medium";

    const inserted = await sql`
      INSERT INTO maintenance_requests (
        property_id,
        room_id,
        tenant_id,
        issue_category,
        description,
        priority,
        status,
        estimated_cost,
        reported_at
      )
      VALUES (
        ${propertyId},
        ${roomId},
        ${tenants[0]?.id ?? null},
        ${issueCategory},
        ${text.slice(0, 2000)},
        ${issuePriority},
        'pending',
        0,
        NOW()
      )
      RETURNING id, issue_category, description, priority, status, reported_at;
    `;

    return NextResponse.json({ success: true, request: inserted[0] }, { status: 201 });
  } catch (error: any) {
    console.error("Error creating portal maintenance request:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

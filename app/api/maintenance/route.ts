import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";

// GET /api/maintenance
export async function GET(req: Request) {
  try {
    const landlord = await getCurrentLandlord("maintenance");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { property } = landlord;
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const roomParam = searchParams.get("room");

    let requests;
    if (roomParam) {
      const cleanRoom = roomParam.replace(/^(room|បន្ទប់)\s*/i, '').trim();
      requests = await sql`
        SELECT 
          m.id,
          m.property_id,
          m.room_id,
          r.room_number,
          m.tenant_id,
          t.full_name as tenant_name,
          t.phone as tenant_phone,
          m.issue_category,
          m.description,
          m.priority,
          m.status,
          m.estimated_cost,
          m.actual_cost,
          m.technician_name,
          m.technician_phone,
          m.scheduled_time,
          m.reported_at,
          m.completed_at
        FROM maintenance_requests m
        LEFT JOIN rooms r ON r.id = m.room_id
        LEFT JOIN tenants t ON t.id = m.tenant_id
        WHERE m.property_id = ${property.id} 
          AND (r.room_number = ${cleanRoom} OR r.room_number = ${'Room ' + cleanRoom} OR r.id::text = ${roomParam})
        ORDER BY m.reported_at DESC;
      `;
    } else if (status && status !== 'all') {
      requests = await sql`
        SELECT 
          m.id,
          m.property_id,
          m.room_id,
          r.room_number,
          m.tenant_id,
          t.full_name as tenant_name,
          t.phone as tenant_phone,
          m.issue_category,
          m.description,
          m.priority,
          m.status,
          m.estimated_cost,
          m.actual_cost,
          m.technician_name,
          m.technician_phone,
          m.scheduled_time,
          m.reported_at,
          m.completed_at
        FROM maintenance_requests m
        LEFT JOIN rooms r ON r.id = m.room_id
        LEFT JOIN tenants t ON t.id = m.tenant_id
        WHERE m.property_id = ${property.id} AND m.status = ${status}
        ORDER BY 
          CASE m.priority 
            WHEN 'urgent' THEN 1 
            WHEN 'high' THEN 2 
            WHEN 'medium' THEN 3 
            ELSE 4 
          END,
          m.reported_at DESC;
      `;
    } else {
      requests = await sql`
        SELECT 
          m.id,
          m.property_id,
          m.room_id,
          r.room_number,
          m.tenant_id,
          t.full_name as tenant_name,
          t.phone as tenant_phone,
          m.issue_category,
          m.description,
          m.priority,
          m.status,
          m.estimated_cost,
          m.actual_cost,
          m.technician_name,
          m.technician_phone,
          m.scheduled_time,
          m.reported_at,
          m.completed_at
        FROM maintenance_requests m
        LEFT JOIN rooms r ON r.id = m.room_id
        LEFT JOIN tenants t ON t.id = m.tenant_id
        WHERE m.property_id = ${property.id}
        ORDER BY 
          CASE m.priority 
            WHEN 'urgent' THEN 1 
            WHEN 'high' THEN 2 
            WHEN 'medium' THEN 3 
            ELSE 4 
          END,
          m.reported_at DESC;
      `;
    }

    const totalRequests = requests.length;
    const pendingCount = requests.filter(r => r.status === 'pending').length;
    const inProgressCount = requests.filter(r => r.status === 'in_progress').length;
    const completedCount = requests.filter(r => r.status === 'completed').length;
    const totalCostUsd = requests.reduce((sum, r) => sum + parseFloat(r.actual_cost || 0), 0);

    return NextResponse.json({
      success: true,
      requests,
      summary: {
        total: totalRequests,
        pending: pendingCount,
        inProgress: inProgressCount,
        completed: completedCount,
        totalCostUsd: Math.round(totalCostUsd * 100) / 100,
        totalCostKhr: Math.round(totalCostUsd * (property.exchange_rate || 4100)),
      }
    });
  } catch (error: any) {
    console.error("Error fetching maintenance requests:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

// POST /api/maintenance - Create new maintenance request
export async function POST(req: Request) {
  try {
    const landlord = await getCurrentLandlord("maintenance");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { property } = landlord;
    const body = await req.json();

    const {
      roomId,
      tenantId = null,
      issueCategory = 'plumbing',
      description,
      priority = 'medium',
      estimatedCost = 0,
    } = body;

    if (!roomId || !description) {
      return NextResponse.json(
        { success: false, error: "Room and description are required" },
        { status: 400 }
      );
    }
    const parsedEstimatedCost = Number.parseFloat(String(estimatedCost));
    if (!Number.isFinite(parsedEstimatedCost) || parsedEstimatedCost < 0) {
      return NextResponse.json({ success: false, error: "Invalid estimated cost" }, { status: 400 });
    }

    let resolvedRoomId = roomId;
    let resolvedTenantId = tenantId;

    // Resolve room_number to actual room id if needed
    const cleanRoom = String(roomId).replace(/^(room|បន្ទប់)\s*/i, '').trim();
    const roomMatch = await sql`
      SELECT id FROM rooms 
      WHERE property_id = ${property.id} 
        AND (id::text = ${roomId} OR room_number = ${cleanRoom} OR room_number = ${'Room ' + cleanRoom})
      LIMIT 1;
    `;
    if (roomMatch.length > 0) {
      resolvedRoomId = roomMatch[0].id;
    } else {
      return NextResponse.json({ success: false, error: "Room not found" }, { status: 404 });
    }

    // Resolve tenantId if not provided
    if (!resolvedTenantId && resolvedRoomId) {
      const tenantMatch = await sql`
        SELECT id FROM tenants 
        WHERE room_id = ${resolvedRoomId} AND LOWER(status) = 'active'
        LIMIT 1;
      `;
      if (tenantMatch.length > 0) {
        resolvedTenantId = tenantMatch[0].id;
      }
    }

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
        ${property.id},
        ${resolvedRoomId},
        ${resolvedTenantId},
        ${issueCategory},
        ${description},
        ${priority},
        'pending',
        ${parsedEstimatedCost},
        now()
      )
      RETURNING *;
    `;

    return NextResponse.json({
      success: true,
      request: inserted[0],
      message: "Maintenance request created successfully",
    }, { status: 201 });
  } catch (error: any) {
    console.error("Error creating maintenance request:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

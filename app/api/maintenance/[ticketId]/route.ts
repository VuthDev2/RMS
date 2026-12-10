import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";

type Params = { params: Promise<{ ticketId: string }> };

// PATCH /api/maintenance/[ticketId] - Update status, actual cost, or complete repair
export async function PATCH(req: Request, { params }: Params) {
  try {
    const landlord = await getCurrentLandlord("maintenance");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { ticketId } = await params;
    const { property } = landlord;
    const body = await req.json();

    const {
      status, // 'pending', 'in_progress', 'completed', 'cancelled'
      priority,
      actualCost,
      estimatedCost,
      technicianName,
      technicianPhone,
      scheduledTime,
      logAsExpense = true,
    } = body;

    const allowedStatuses = new Set(["pending", "in_progress", "completed", "cancelled"]);
    const allowedPriorities = new Set(["low", "medium", "high", "urgent"]);
    if (status !== undefined && !allowedStatuses.has(status)) {
      return NextResponse.json({ success: false, error: "Invalid maintenance status" }, { status: 400 });
    }
    if (priority !== undefined && !allowedPriorities.has(priority)) {
      return NextResponse.json({ success: false, error: "Invalid maintenance priority" }, { status: 400 });
    }

    const existing = await sql`
      SELECT * FROM maintenance_requests 
      WHERE id = ${ticketId} AND property_id = ${property.id};
    `;

    if (existing.length === 0) {
      return NextResponse.json({ success: false, error: "Maintenance request not found" }, { status: 404 });
    }

    const currentTicket = existing[0];
    const previousActualCost = Number.parseFloat(String(currentTicket.actual_cost ?? 0)) || 0;
    const isNowCompleted = status === 'completed' && currentTicket.status !== 'completed';
    const willBeCompleted = status !== undefined ? status === 'completed' : currentTicket.status === 'completed';
    const parsedActualCost =
      actualCost !== undefined ? Number.parseFloat(String(actualCost)) : previousActualCost;
    const costChanged = Math.abs(parsedActualCost - previousActualCost) > 0.004;
    if (!Number.isFinite(parsedActualCost) || parsedActualCost < 0) {
      return NextResponse.json({ success: false, error: "Invalid actual cost" }, { status: 400 });
    }

    // Validate before the UPDATE: a NaN would reach NUMERIC and fail the query.
    let parsedEstimatedCost: number | null = null;
    if (estimatedCost !== undefined) {
      parsedEstimatedCost = Number.parseFloat(String(estimatedCost ?? 0));
      if (!Number.isFinite(parsedEstimatedCost) || parsedEstimatedCost < 0) {
        return NextResponse.json({ success: false, error: "Invalid estimated cost" }, { status: 400 });
      }
    }

    const updated = await sql`
      UPDATE maintenance_requests
      SET 
        status = COALESCE(${status}, status),
        priority = COALESCE(${priority}, priority),
        actual_cost = ${parsedActualCost},
        estimated_cost = CASE WHEN ${parsedEstimatedCost !== null} THEN ${parsedEstimatedCost} ELSE estimated_cost END,
        technician_name = COALESCE(${technicianName ?? null}, technician_name),
        technician_phone = COALESCE(${technicianPhone ?? null}, technician_phone),
        scheduled_time = COALESCE(${scheduledTime ?? null}, scheduled_time),
        completed_at = CASE WHEN ${status} = 'completed' THEN now() ELSE completed_at END
      WHERE id = ${ticketId} AND property_id = ${property.id}
      RETURNING *;
    `;

    // Post the expense when the ticket is completed, and keep it in sync with
    // the ticket's actual cost on later edits so reports and ticket history
    // do not drift apart.
    if (willBeCompleted && logAsExpense && (isNowCompleted || costChanged)) {
      const khrAmount = Math.round(parsedActualCost * (property.exchange_rate || 4100));
      const desc = `ចំណាយជួសជុល: ${currentTicket.description.slice(0, 100)}`;

      const linked = await sql`
        SELECT id FROM expenses
        WHERE maintenance_request_id = ${ticketId}
        LIMIT 1;
      `;

      let expenseId: string | null = linked.length > 0 ? linked[0].id : null;

      // Tickets completed before expenses were linked: find their expense by
      // the fields it was posted with, but only when it was already completed
      // (a fresh completion must not adopt an unrelated expense).
      if (expenseId === null && !isNowCompleted) {
        const legacy = await sql`
          SELECT id FROM expenses
          WHERE property_id = ${property.id}
            AND category = 'maintenance'
            AND maintenance_request_id IS NULL
            AND room_id IS NOT DISTINCT FROM ${currentTicket.room_id}
            AND description = ${desc}
            AND amount_usd = ${previousActualCost}
          ORDER BY created_at DESC
          LIMIT 1;
        `;
        if (legacy.length > 0) expenseId = legacy[0].id;
      }

      if (expenseId !== null) {
        await sql`
          UPDATE expenses
          SET amount_usd = ${parsedActualCost},
              amount_khr = ${khrAmount},
              room_id = ${currentTicket.room_id},
              description = ${desc},
              maintenance_request_id = ${ticketId}
          WHERE id = ${expenseId};
        `;
      } else if (parsedActualCost > 0) {
        await sql`
          INSERT INTO expenses (
            property_id,
            room_id,
            category,
            description,
            amount_usd,
            amount_khr,
            expense_date,
            payment_method,
            maintenance_request_id
          )
          VALUES (
            ${property.id},
            ${currentTicket.room_id},
            'maintenance',
            ${desc},
            ${parsedActualCost},
            ${khrAmount},
            CURRENT_DATE,
            'cash',
            ${ticketId}
          );
        `;
      }
    }

    return NextResponse.json({
      success: true,
      ticket: updated[0],
      message: "Maintenance request updated successfully",
    });
  } catch (error) {
    console.error("Error updating maintenance request:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

// DELETE /api/maintenance/[ticketId]
export async function DELETE(req: Request, { params }: Params) {
  try {
    const landlord = await getCurrentLandlord("maintenance");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { ticketId } = await params;
    const { property } = landlord;

    const deleted = await sql`
      DELETE FROM maintenance_requests
      WHERE id = ${ticketId} AND property_id = ${property.id}
      RETURNING id;
    `;

    if (deleted.length === 0) {
      return NextResponse.json({ success: false, error: "Maintenance request not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Maintenance request deleted successfully" });
  } catch (error) {
    console.error("Error deleting maintenance request:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

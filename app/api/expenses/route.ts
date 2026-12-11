import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { currentBillingMonth, isBillingMonth } from "@/lib/billing";

// GET /api/expenses?month=YYYY-MM
export async function GET(req: Request) {
  try {
    const landlord = await getCurrentLandlord("expenses");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { property } = landlord;
    const { searchParams } = new URL(req.url);
    const monthParam = searchParams.get("month");
    const month = isBillingMonth(monthParam) ? monthParam : currentBillingMonth();
    const startDate = `${month}-01`;

    const expenses = await sql`
      SELECT 
        e.id,
        e.property_id,
        e.room_id,
        r.room_number,
        e.category,
        e.description,
        e.amount_usd,
        e.amount_khr,
        e.expense_date,
        e.payment_method,
        e.receipt_path,
        e.created_at
      FROM expenses e
      LEFT JOIN rooms r ON r.id = e.room_id
      WHERE e.property_id = ${property.id}
        AND e.expense_date >= ${startDate}::date 
        AND e.expense_date < (${startDate}::date + INTERVAL '1 month')
      ORDER BY e.expense_date DESC, e.created_at DESC;
    `;

    // Calculate totals
    const totalUsd = expenses.reduce((sum, e) => sum + parseFloat(e.amount_usd || 0), 0);
    const totalKhr = expenses.reduce((sum, e) => sum + parseInt(e.amount_khr || 0, 10), 0);

    // Calculate category breakdown
    const categoryTotals: Record<string, { usd: number; khr: number; count: number }> = {};
    for (const exp of expenses) {
      const cat = exp.category || 'other';
      if (!categoryTotals[cat]) {
        categoryTotals[cat] = { usd: 0, khr: 0, count: 0 };
      }
      categoryTotals[cat].usd += parseFloat(exp.amount_usd || 0);
      categoryTotals[cat].khr += parseInt(exp.amount_khr || 0, 10);
      categoryTotals[cat].count += 1;
    }

    // Fetch total collected revenue for this month to compute Net Cash Flow.
    // Use the ledger-derived paid amounts so partial payments count, matching
    // the dashboard summary (fully-paid-only totals undercount cash in).
    const revenueRows = await sql`
      SELECT 
        COALESCE(SUM(paid_amount_usd), 0) as paid_usd,
        COALESCE(SUM(paid_amount_khr), 0) as paid_khr
      FROM invoices
      WHERE property_id = ${property.id} 
        AND month_year = ${month};
    `;

    const collectedRevenueUsd = parseFloat(revenueRows[0]?.paid_usd || 0);
    const collectedRevenueKhr = parseInt(revenueRows[0]?.paid_khr || 0, 10);
    const netCashFlowUsd = collectedRevenueUsd - totalUsd;
    const netCashFlowKhr = collectedRevenueKhr - totalKhr;

    return NextResponse.json({
      success: true,
      month,
      expenses,
      summary: {
        totalUsd: Math.round(totalUsd * 100) / 100,
        totalKhr,
        collectedRevenueUsd,
        collectedRevenueKhr,
        netCashFlowUsd: Math.round(netCashFlowUsd * 100) / 100,
        netCashFlowKhr,
        categoryTotals,
        count: expenses.length,
      }
    });
  } catch (error) {
    console.error("Error fetching expenses:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

// POST /api/expenses - Add an expense
export async function POST(req: Request) {
  try {
    const landlord = await getCurrentLandlord("expenses");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { property, landlordId } = landlord;
    const body = await req.json();

    const {
      roomId = null,
      category = 'other',
      description,
      amountUsd = 0,
      amountKhr = null,
      expenseDate = new Date().toISOString().slice(0, 10),
      paymentMethod = 'cash',
      receiptPath = null,
    } = body;

    if (!description || parseFloat(amountUsd) <= 0) {
      return NextResponse.json(
        { success: false, error: "Description and positive amount are required" },
        { status: 400 }
      );
    }

    if (roomId) {
      const room = await sql`
        SELECT id FROM rooms
        WHERE id = ${roomId} AND (property_id = ${property.id}
          OR (${landlord.modules === null} AND landlord_id = ${landlordId}));
      `;
      if (room.length === 0) {
        return NextResponse.json({ success: false, error: "Room not found" }, { status: 404 });
      }
    }

    const parsedUsd = parseFloat(amountUsd);
    const exchangeRate = property.exchange_rate || 4100;
    const parsedKhr = amountKhr ? parseInt(amountKhr, 10) : Math.round(parsedUsd * exchangeRate);

    const inserted = await sql`
      INSERT INTO expenses (
        property_id,
        room_id,
        category,
        description,
        amount_usd,
        amount_khr,
        expense_date,
        payment_method,
        receipt_path
      )
      VALUES (
        ${property.id},
        ${roomId},
        ${category},
        ${description},
        ${parsedUsd},
        ${parsedKhr},
        ${expenseDate}::date,
        ${paymentMethod},
        ${receiptPath}
      )
      RETURNING *;
    `;

    return NextResponse.json({
      success: true,
      expense: inserted[0],
      message: "Expense recorded successfully",
    }, { status: 201 });
  } catch (error) {
    console.error("Error creating expense:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

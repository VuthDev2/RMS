import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { todayIn } from "@/lib/automation";
import { depositGuidance, leaseStatusFor, renewalError } from "@/lib/tenancy/lease";
import { activeTenancyForTenant, adjustDepositLedger } from "@/lib/tenancy/settlement";

/**
 * POST /api/residents/[tenantId]/renew
 *
 * Renew a sitting tenant's lease IN PLACE: the same tenancy continues (so
 * invoice history, deposit ledger and arrears stay attached to one
 * contract), the lease end moves out, and optionally the rent snapshot and
 * the held deposit move to new agreed values — past invoices are untouched,
 * the new rent applies from the next bill onward.
 *
 * Body: { leaseEnd: YYYY-MM-DD, rentUsd?, depositUsd? }
 * `depositUsd` is a TARGET held balance: this endpoint writes the one
 * ledger entry that reconciles to it (see adjustDepositLedger).
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const landlord = await getCurrentLandlord("residents");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { tenantId } = await params;
    const body = await req.json().catch(() => ({}));

    const leaseEnd = typeof body?.leaseEnd === "string" ? body.leaseEnd.slice(0, 10) : null;
    const error = renewalError(leaseEnd, todayIn());
    if (error) {
      return NextResponse.json({ success: false, error }, { status: 400 });
    }

    const rentProvided = body?.rentUsd !== undefined && body?.rentUsd !== null && body?.rentUsd !== "";
    const depositProvided = body?.depositUsd !== undefined && body?.depositUsd !== null && body?.depositUsd !== "";
    const rentUsd = rentProvided ? Number(body.rentUsd) : null;
    const depositUsd = depositProvided ? Number(body.depositUsd) : null;
    if (rentProvided && (!Number.isFinite(rentUsd) || (rentUsd as number) < 0)) {
      return NextResponse.json({ success: false, error: "Invalid rent amount" }, { status: 400 });
    }
    if (depositProvided && (!Number.isFinite(depositUsd) || (depositUsd as number) < 0)) {
      return NextResponse.json({ success: false, error: "Invalid deposit amount" }, { status: 400 });
    }

    const tenancy = await activeTenancyForTenant(tenantId, landlord.property.id);
    if (!tenancy) {
      return NextResponse.json(
        { success: false, error: "This resident has no active tenancy to renew" },
        { status: 404 },
      );
    }

    await sql`
      UPDATE tenants
      SET lease_end = ${leaseEnd}::date
      WHERE id = ${tenantId} AND (property_id = ${landlord.property.id}
        OR (${landlord.modules === null} AND landlord_id = ${landlord.landlordId}));
    `;

    await sql`
      UPDATE tenancies
      SET end_date = ${leaseEnd}::date,
          rent_usd = COALESCE(${rentProvided ? rentUsd : null}, rent_usd),
          updated_at = now()
      WHERE id = ${tenancy.id};
    `;

    let depositResult: Awaited<ReturnType<typeof adjustDepositLedger>> | null = null;
    if (depositProvided) {
      depositResult = await adjustDepositLedger(
        tenancy.id,
        landlord.property.id,
        depositUsd as number,
        "Deposit updated at lease renewal",
      );
    }

    const fresh = await sql`
      SELECT rent_usd, deposit_usd, start_date FROM tenancies WHERE id = ${tenancy.id} LIMIT 1;
    `;
    const today = todayIn();

    return NextResponse.json({
      success: true,
      leaseEnd,
      leaseStatus: leaseStatusFor(leaseEnd, today),
      rentUsd: fresh[0] ? Number(fresh[0].rent_usd) || 0 : rentUsd,
      depositAdjustment: depositResult,
      depositGuidance: depositGuidance({
        monthlyRentUsd: fresh[0] ? Number(fresh[0].rent_usd) || 0 : 0,
        depositUsd: depositResult ? depositResult.heldAfterUsd : Number(fresh[0]?.deposit_usd) || 0,
        leaseMonths: null,
      }),
      message: `Lease renewed to ${leaseEnd}.`,
    });
  } catch (error) {
    console.error("Error renewing lease:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

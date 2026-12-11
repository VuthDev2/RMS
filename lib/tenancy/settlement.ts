import { sql } from "@/lib/neon/db";
import { recordLedgerPayment, roundMoney } from "@/lib/billing/ledger";
import { availableAfterArrears, depositAdjustment, planDepositApplication } from "@/lib/tenancy/deposit";
import { todayIn } from "@/lib/automation";
import { moveOutRentCredit } from "@/lib/billing/prorate";

/**
 * Move-out settlement.
 *
 * A deposit is the tenant's money held by the landlord. At move-out it is
 * consumed in a fixed order, and every step is written down:
 *
 *   1. arrears      — the deposit pays the tenancy's open invoices first
 *   2. deductions   — documented damage or unpaid extras, each with a reason
 *   3. refund       — whatever is left goes back to the tenant
 *
 * Nothing is deleted: the tenancy ends, the room frees up, and the statement
 * stays readable years later.
 */

export interface OpenInvoice {
  id: string;
  invoiceNumber: string;
  monthYear: string;
  balanceUsd: number;
}

export interface SettlementPreview {
  tenancyId: string;
  roomNumber: string;
  tenantName: string;
  startDate: string;
  depositHeldUsd: number;
  outstandingUsd: number;
  openInvoices: OpenInvoice[];
  /** What would go back to the tenant if nothing were deducted. */
  suggestedRefundUsd: number;
  /** Rent credit for unused days when a mid-month move-out follows a paid month. */
  rentCredit?: { creditUsd: number; unusedDays: number; daysInMonth: number; applies: boolean };
}

export interface Deduction {
  label: string;
  amountUsd: number;
}

/** Raw SQL row; money columns arrive as numeric strings from Postgres. */
interface OpenInvoiceRow {
  id: string;
  invoice_number: string;
  month_year: string;
  balance_usd: number | string | null;
}

export { availableAfterArrears, depositAdjustment, planDepositApplication };

export interface SettlementStatement extends SettlementPreview {
  moveOutDate: string;
  appliedToArrearsUsd: number;
  deductions: Deduction[];
  deductionsTotalUsd: number;
  refundUsd: number;
  /** Arrears the deposit could not cover; the tenant still owes this. */
  remainingArrearsUsd: number;
  depositEntries: Array<{ type: string; description: string | null; amountUsd: number }>;
}

async function loadTenancy(tenancyId: string, propertyId: string) {
  const rows = await sql`
    SELECT
      x.id,
      x.property_id,
      x.room_id,
      x.tenant_id,
      x.start_date,
      x.rent_usd,
      x.status,
      r.room_number,
      COALESCE(t.full_name, 'No tenant') AS tenant_name
    FROM tenancies x
    JOIN rooms r ON r.id = x.room_id
    LEFT JOIN tenants t ON t.id = x.tenant_id
    WHERE x.id = ${tenancyId} AND x.property_id = ${propertyId}
    LIMIT 1;
  `;
  return rows[0] ?? null;
}

/** Deposit still held: everything received, minus everything already used. */
export async function depositHeldFor(tenancyId: string): Promise<number> {
  const rows = await sql`
    SELECT
      COALESCE(SUM(CASE WHEN e.type = 'received' THEN e.amount_usd ELSE 0 END), 0) AS received,
      COALESCE(SUM(CASE WHEN e.type <> 'received' AND e.type <> 'rent_credit' THEN e.amount_usd ELSE 0 END), 0) AS used
    FROM deposits d
    LEFT JOIN deposit_entries e ON e.deposit_id = d.id
    WHERE d.tenancy_id = ${tenancyId};
  `;
  const received = Number(rows[0]?.received) || 0;
  const used = Number(rows[0]?.used) || 0;
  return roundMoney(Math.max(0, received - used));
}

async function openInvoicesFor(tenancyId: string): Promise<OpenInvoice[]> {
  const rows = await sql`
    SELECT
      id,
      invoice_number,
      month_year,
      COALESCE(balance_usd, total_usd) AS balance_usd
    FROM invoices
    WHERE tenancy_id = ${tenancyId}
      AND COALESCE(balance_usd, CASE WHEN LOWER(status) = 'paid' THEN 0 ELSE total_usd END) > 0.005
    ORDER BY month_year ASC;
  `;
  return (rows as OpenInvoiceRow[]).map((row) => ({
    id: row.id,
    invoiceNumber: row.invoice_number,
    monthYear: row.month_year,
    balanceUsd: roundMoney(Number(row.balance_usd) || 0),
  }));
}

export async function getSettlementPreview(
  tenancyId: string,
  propertyId: string,
  moveOutDate?: string
): Promise<SettlementPreview | null> {
  const tenancy = await loadTenancy(tenancyId, propertyId);
  if (!tenancy) return null;

  const [depositHeldUsd, openInvoices] = await Promise.all([
    depositHeldFor(tenancyId),
    openInvoicesFor(tenancyId),
  ]);
  const outstandingUsd = roundMoney(
    openInvoices.reduce((sum, invoice) => sum + invoice.balanceUsd, 0)
  );
  const outDate = moveOutDate || todayIn();
  const rentCredit = moveOutRentCredit(Number(tenancy.rent_usd) || 0, outDate.slice(0, 7), outDate);
  // Prepaid-rent credit is only cash back when the move-out month is not an
  // open invoice. If it is still owed, the full-month invoice stands and the
  // deposit is applied to it — paying a credit on top would refund rent
  // that was never paid.
  const currentMonthOpen = openInvoices.some((i) => i.monthYear === outDate.slice(0, 7));
  const creditPayableUsd = currentMonthOpen ? 0 : rentCredit.creditUsd;

  return {
    tenancyId,
    roomNumber: tenancy.room_number,
    tenantName: tenancy.tenant_name,
    startDate: String(tenancy.start_date).slice(0, 10),
    depositHeldUsd,
    outstandingUsd,
    openInvoices,
    suggestedRefundUsd: roundMoney(Math.max(0, depositHeldUsd - outstandingUsd) + creditPayableUsd),
    rentCredit: { ...rentCredit, creditUsd: creditPayableUsd, applies: creditPayableUsd > 0 },
  };
}

export interface SettleInput {
  tenancyId: string;
  propertyId: string;
  moveOutDate?: string;
  deductions?: Deduction[];
  reason?: string | null;
  receivedBy?: string | null;
}

/**
 * End a tenancy and settle the deposit.
 *
 * Returns the statement that was written, so the caller can print it.
 */
export async function settleTenancy(input: SettleInput): Promise<SettlementStatement | null> {
  const tenancy = await loadTenancy(input.tenancyId, input.propertyId);
  if (!tenancy) return null;
  if (tenancy.status !== "active") return null;

  const moveOutDate = input.moveOutDate || todayIn();
  const deductions = (input.deductions ?? [])
    .map((d) => ({ label: String(d.label ?? "").slice(0, 120), amountUsd: roundMoney(Number(d.amountUsd) || 0) }))
    .filter((d) => d.amountUsd > 0);
  const deductionsTotalUsd = roundMoney(
    deductions.reduce((sum, d) => sum + d.amountUsd, 0)
  );

  const [depositHeldUsd, openInvoices] = await Promise.all([
    depositHeldFor(input.tenancyId),
    openInvoicesFor(input.tenancyId),
  ]);
  const outstandingUsd = roundMoney(
    openInvoices.reduce((sum, invoice) => sum + invoice.balanceUsd, 0)
  );

  // 1. The deposit pays arrears first, oldest invoice first. Plan it before
  //    writing anything, so an over-large deduction is rejected without having
  //    already posted deposit payments.
  const plan = planDepositApplication(
    depositHeldUsd,
    openInvoices.map((invoice) => invoice.balanceUsd)
  );
  if (deductionsTotalUsd > plan.remainingUsd + 0.005) {
    throw new Error(
      `Deductions exceed the deposit left after arrears ($${plan.remainingUsd.toFixed(2)} available)`
    );
  }

  for (let index = 0; index < openInvoices.length; index++) {
    const amount = plan.allocations[index];
    if (amount <= 0) continue;
    await recordLedgerPayment({
      invoiceId: openInvoices[index].id,
      propertyId: input.propertyId,
      amountUsd: amount,
      amountKhr: 0,
      currency: "USD",
      method: "Security deposit",
      notes: `Deposit applied at move-out (${moveOutDate})`,
      source: "manual",
    });
  }
  const appliedToArrearsUsd = plan.appliedUsd;

  // 2. Deductions, then 3. the refund, both out of what the arrears left.
  // Mid-month move-out after a paid month: unused-days rent is credited back
  // on top of the deposit remainder. It was prepaid rent, not deposit money,
  // so it is recorded as its own entry below and NOT folded into the deposit
  // refund entry (Money realism: depositHeldUsd must reconcile with entries).
  const rentCredit = moveOutRentCredit(Number(tenancy.rent_usd) || 0, moveOutDate.slice(0, 7), moveOutDate);
  // Only payable when the move-out month was actually paid (see preview).
  const currentMonthOpen = openInvoices.some((i) => i.monthYear === moveOutDate.slice(0, 7));
  const rentCreditUsd = currentMonthOpen ? 0 : rentCredit.creditUsd;
  const refundUsd = roundMoney(plan.remainingUsd - deductionsTotalUsd);
  const remainingArrearsUsd = roundMoney(Math.max(0, outstandingUsd - appliedToArrearsUsd));

  const deposits = await sql`
    SELECT id FROM deposits WHERE tenancy_id = ${input.tenancyId} ORDER BY created_at ASC LIMIT 1;
  `;

  const entries: Array<{ type: string; description: string | null; amountUsd: number }> = [];
  if (deposits.length > 0) {
    const depositId = deposits[0].id as string;

    if (appliedToArrearsUsd > 0) {
      entries.push({
        type: "applied_to_balance",
        description: "Deposit applied to outstanding invoices",
        amountUsd: appliedToArrearsUsd,
      });
    }
    for (const deduction of deductions) {
      entries.push({
        type: "deduction",
        description: deduction.label || "Deduction",
        amountUsd: deduction.amountUsd,
      });
    }
    if (rentCreditUsd > 0) {
      entries.push({
        type: "rent_credit",
        description: `Unused-days rent credit (${rentCredit.unusedDays}/${rentCredit.daysInMonth} days after move-out)`,
        amountUsd: rentCreditUsd,
      });
    }
    if (refundUsd > 0) {
      entries.push({
        type: "refund",
        description: "Deposit refunded to the tenant",
        amountUsd: refundUsd,
      });
    }

    for (const entry of entries) {
      await sql`
        INSERT INTO deposit_entries (deposit_id, type, description, amount_usd)
        VALUES (${depositId}, ${entry.type}, ${entry.description}, ${entry.amountUsd});
      `;
    }

    await sql`
      UPDATE deposits SET status = 'settled', settled_at = now() WHERE id = ${depositId};
    `;
  }

  // 4. End the tenancy, free the room, mark the people moved out.
  await sql`
    UPDATE tenancies
    SET status = 'ended',
        end_date = ${moveOutDate}::date,
        move_out_reason = ${input.reason ?? null},
        updated_at = now()
    WHERE id = ${input.tenancyId} AND property_id = ${input.propertyId};
  `;

  await sql`
    UPDATE rooms SET status = 'vacant' WHERE id = ${tenancy.room_id};
  `;

  await sql`
    UPDATE tenants SET status = 'Moved Out'
    WHERE id IN (SELECT tenant_id FROM tenancy_tenants WHERE tenancy_id = ${input.tenancyId});
  `;

  return {
    tenancyId: input.tenancyId,
    roomNumber: tenancy.room_number,
    tenantName: tenancy.tenant_name,
    startDate: String(tenancy.start_date).slice(0, 10),
    moveOutDate,
    depositHeldUsd,
    outstandingUsd,
    openInvoices,
    suggestedRefundUsd: roundMoney(Math.max(0, depositHeldUsd - outstandingUsd) + rentCreditUsd),
    rentCredit: { ...rentCredit, creditUsd: rentCreditUsd, applies: rentCreditUsd > 0 },
    appliedToArrearsUsd,
    deductions,
    deductionsTotalUsd,
    refundUsd,
    remainingArrearsUsd,
    depositEntries: entries,
  };
}

/**
 * Move a live tenancy's held deposit to a new target amount by writing the
 * ONE ledger entry that reconciles it (top-up = `received`, reduction =
 * `adjustment`). Used by tenant edits and lease renewal so the tenant row,
 * the tenancy snapshot and the deposit ledger can never silently diverge.
 * Returns the held balance before/after for the caller's response.
 */
export async function adjustDepositLedger(
  tenancyId: string,
  propertyId: string,
  targetUsd: number,
  reason?: string | null,
): Promise<{ heldBeforeUsd: number; heldAfterUsd: number; deltaUsd: number }> {
  const heldBeforeUsd = await depositHeldFor(tenancyId);
  const adj = depositAdjustment(heldBeforeUsd, targetUsd);
  if (!adj.entryType) {
    return { heldBeforeUsd, heldAfterUsd: heldBeforeUsd, deltaUsd: 0 };
  }

  const existing = await sql`
    SELECT id FROM deposits WHERE tenancy_id = ${tenancyId} ORDER BY created_at ASC LIMIT 1;
  `;
  let depositId: string;
  if (existing.length > 0) {
    depositId = existing[0].id as string;
  } else {
    // No deposit row yet (e.g. zero-deposit move-in now topped up): create
    // one. A reduction with no row is impossible (held would be 0), so the
    // opening amount is only ever a `received` top-up.
    const created = await sql`
      INSERT INTO deposits (tenancy_id, property_id, amount_usd, status)
      VALUES (${tenancyId}, ${propertyId}, ${adj.entryType === "received" ? adj.entryAmountUsd : 0}, 'held')
      RETURNING id;
    `;
    depositId = created[0].id as string;
  }

  await sql`
    INSERT INTO deposit_entries (deposit_id, type, description, amount_usd)
    VALUES (
      ${depositId},
      ${adj.entryType},
      ${reason ?? (adj.entryType === "received" ? "Deposit top-up" : "Deposit reduced")},
      ${adj.entryAmountUsd}
    );
  `;
  await sql`
    UPDATE tenancies SET deposit_usd = ${roundMoney(Math.max(0, Number(targetUsd) || 0))}, updated_at = now()
    WHERE id = ${tenancyId};
  `;
  const heldAfterUsd = await depositHeldFor(tenancyId);
  return { heldBeforeUsd, heldAfterUsd, deltaUsd: adj.deltaUsd };
}

/** The live tenancy for a tenant, if any. */
export async function activeTenancyForTenant(
  tenantId: string,
  propertyId: string
): Promise<{ id: string; roomId: string } | null> {
  const rows = await sql`
    SELECT x.id, x.room_id
    FROM tenancies x
    JOIN tenancy_tenants tt ON tt.tenancy_id = x.id
    WHERE tt.tenant_id = ${tenantId}
      AND x.property_id = ${propertyId}
      AND x.status = 'active'
    LIMIT 1;
  `;
  if (rows.length === 0) return null;
  return { id: rows[0].id as string, roomId: rows[0].room_id as string };
}

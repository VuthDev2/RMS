import { currentBillingMonth } from "./billing";

export type EffectiveInvoiceStatus = "paid" | "partial" | "unpaid" | "overdue";

/**
 * Single source of truth for what a landlord/tenant should see on an invoice.
 *
 * Stored statuses are only `paid`, `partial` and `unpaid`. "Overdue" is
 * derived: an invoice with an open balance whose billing month has already
 * passed. A row stored as `paid` that still carries a balance is really
 * part-paid.
 */
export function effectiveInvoiceStatus(input: {
  status?: string | null;
  monthYear?: string | null;
  balanceUsd?: number | string | null;
  totalUsd?: number | string | null;
  currentMonth?: string;
}): EffectiveInvoiceStatus {
  const raw = String(input.status || "unpaid").toLowerCase();
  const balance =
    input.balanceUsd === null || input.balanceUsd === undefined
      ? Number(input.totalUsd ?? 0)
      : Number(input.balanceUsd);

  if (raw === "paid") {
    return balance > 0.005 ? "partial" : "paid";
  }
  if (raw === "partial") return "partial";

  const month = input.monthYear || "";
  const today = input.currentMonth || currentBillingMonth();
  if (month && month < today) return "overdue";

  return "unpaid";
}

/** Rooms are occupied because a tenant is assigned, not because a field says so. */
export function effectiveRoomStatus(input: {
  storedStatus?: string | null;
  hasActiveTenant: boolean;
}): "occupied" | "vacant" | "maintenance" {
  if (String(input.storedStatus || "").toLowerCase() === "maintenance") return "maintenance";
  return input.hasActiveTenant ? "occupied" : "vacant";
}

import { todayIn } from "@/lib/automation";
import { currentBillingMonth } from "./index";

export type EffectiveInvoiceStatus = "paid" | "partial" | "unpaid" | "overdue";

/**
 * Single source of truth for what a landlord/tenant should see on an invoice.
 *
 * Stored statuses are only `paid`, `partial` and `unpaid`. "Overdue" is
 * derived from the invoice's due date (billing day + any grace period), and
 * falls back to the billing month for rows that predate due dates. A row stored
 * as `paid` that still carries a balance is really part-paid.
 */
export function effectiveInvoiceStatus(input: {
  status?: string | null;
  monthYear?: string | null;
  balanceUsd?: number | string | null;
  totalUsd?: number | string | null;
  currentMonth?: string;
  /** `YYYY-MM-DD`. When present it decides overdue, not the month. */
  dueDate?: string | null;
  /** `YYYY-MM-DD`, defaults to today. */
  today?: string;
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

  // The landlord's calendar date; a UTC date would keep a bill "not yet due"
  // for the first seven hours of its due day in Cambodia.
  const today = input.today || todayIn();
  const dueDate = input.dueDate ? String(input.dueDate).slice(0, 10) : "";
  if (dueDate) {
    return dueDate < today ? "overdue" : "unpaid";
  }

  const month = input.monthYear || "";
  const currentMonth = input.currentMonth || currentBillingMonth();
  if (month && month < currentMonth) return "overdue";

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

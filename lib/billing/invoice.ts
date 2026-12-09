/**
 * Invoice identity: one numbering scheme, one due date rule.
 *
 * Every invoice is generated through these helpers so a room can never end up
 * with two bills for the same month under different numbers. The database
 * enforces the same rule with `UNIQUE (room_id, month_year)`.
 */

/** `INV-<YYYYMM>-<property8>-<room8>`. Derived from ids, never from the room label. */
export function invoiceNumberFor(propertyId: string, roomId: string, month: string): string {
  const compactMonth = month.replace("-", "");
  return `INV-${compactMonth}-${propertyId.slice(0, 8)}-${roomId.slice(0, 8).toUpperCase()}`;
}

/**
 * The day an invoice is due, from the property's billing day.
 *
 * Billing days are constrained to 1–28 so every month has the date.
 */
export function billingDueDate(month: string, billingDay: number | null | undefined): string {
  const day = Math.min(28, Math.max(1, Number(billingDay) || 1));
  return `${month}-${String(day).padStart(2, "0")}`;
}

/**
 * The date a late fee may first be charged: the due date plus the grace period.
 * Returned as `YYYY-MM-DD` so it compares cleanly with a date column.
 */
export function lateFeeEligibleFrom(dueDate: string, graceDays: number): string {
  const date = new Date(`${dueDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + Math.max(0, Number(graceDays) || 0));
  return date.toISOString().slice(0, 10);
}

/** Billing month helpers. Billing months are stored as `YYYY-MM`. */

export function currentBillingMonth(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function shiftBillingMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  if (!year || !monthNumber) return month;
  // Pure arithmetic keeps the result timezone-independent.
  const totalMonths = year * 12 + (monthNumber - 1) + delta;
  const shiftedYear = Math.floor(totalMonths / 12);
  const shiftedMonth = (totalMonths % 12) + 1;
  return `${shiftedYear}-${String(shiftedMonth).padStart(2, "0")}`;
}

/** Most recent billing months, newest first. */
export function recentBillingMonths(count: number, date: Date = new Date()): string[] {
  const current = currentBillingMonth(date);
  return Array.from({ length: count }, (_, index) => shiftBillingMonth(current, -index));
}

export function isBillingMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** Billing month helpers. Billing months are stored as `YYYY-MM`. */

const BILLING_TIME_ZONE = "Asia/Phnom_Penh";

/**
 * The billing month of an instant in the landlord's timezone.
 *
 * The server runs in UTC while Cambodia is UTC+7, so a bill raised just after
 * midnight on the 1st would otherwise land in the previous month.
 */
export function billingMonthIn(date: Date, timeZone = BILLING_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  return `${year}-${month}`;
}

export function currentBillingMonth(date?: Date): string {
  // An explicit date is a caller's own instant (tests, backfills): keep it
  // timezone-independent. "Now" must follow the landlord's calendar.
  if (date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  }
  return billingMonthIn(new Date());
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
export function recentBillingMonths(count: number, date?: Date): string[] {
  const current = currentBillingMonth(date);
  return Array.from({ length: count }, (_, index) => shiftBillingMonth(current, -index));
}

export function isBillingMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

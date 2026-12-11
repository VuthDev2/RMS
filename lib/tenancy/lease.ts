/**
 * Lease-term realism helpers (pure).
 *
 * Cambodian practice (no single fast-eviction statute, so contracts carry the
 * weight): deposits of about 1 month on a 6-month term and 2 months on a
 * 12-month term, refundable less documented deductions; draft residential
 * lease regulation caps advance + deposit at 3 months' rent. These helpers
 * turn that into advisory signals — they never silently change money.
 */

export type LeaseStatus = "open" | "expiring_soon" | "expired" | "month_to_month";

/** Classify a lease end date against today (`YYYY-MM-DD`, landlord calendar). */
export function leaseStatusFor(leaseEnd: string | Date | null | undefined, today: string): {
  status: LeaseStatus;
  daysToEnd: number | null;
} {
  if (!leaseEnd) return { status: "month_to_month", daysToEnd: null };
  const end = leaseEnd instanceof Date ? leaseEnd.toISOString().slice(0, 10) : String(leaseEnd).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) return { status: "month_to_month", daysToEnd: null };
  const msPerDay = 86_400_000;
  const days = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / msPerDay);
  if (days < 0) return { status: "expired", daysToEnd: days };
  if (days <= 30) return { status: "expiring_soon", daysToEnd: days };
  return { status: "open", daysToEnd: days };
}

/** Months between two `YYYY-MM-DD` dates, for sizing a deposit to the term. */
export function leaseMonthsBetween(start: string, end: string | Date | null | undefined): number | null {
  if (!end) return null;
  const endStr = end instanceof Date ? end.toISOString().slice(0, 10) : String(end).slice(0, 10);
  const startMs = Date.parse(`${String(start).slice(0, 10)}T00:00:00Z`);
  const endMs = Date.parse(`${endStr}T00:00:00Z`);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return null;
  return Math.max(1, Math.round((endMs - startMs) / (30 * 86_400_000)));
}

/**
 * Validate a lease renewal end date (pure). Returns an error message, or
 * null when the date is acceptable. A renewal must land at least ~a month
 * in the future — anything shorter is a data-entry slip, not a lease term
 * in Cambodian practice (6/12-month terms are the norm).
 */
export function renewalError(leaseEnd: string | Date | null | undefined, today: string): string | null {
  if (!leaseEnd) return "A new lease end date is required to renew.";
  const end = leaseEnd instanceof Date ? leaseEnd.toISOString().slice(0, 10) : String(leaseEnd).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) return "Invalid lease end date.";
  const msPerDay = 86_400_000;
  const days = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / msPerDay);
  if (!Number.isFinite(days) || days < 28) {
    return "The new lease end must be at least one month from today. Pick a 6- or 12-month term.";
  }
  return null;
}

export interface DepositGuidance {
  monthsHeld: number;
  /** Informal market norm for the term length (1 ≈ ≤6 mo, 2 ≈ 12 mo). */
  typicalMonths: number;
  /** Draft-regulation ceiling: advance + deposit capped at 3 months. */
  capMonths: number;
  level: "none" | "ok" | "high" | "above_cap";
  message: string;
}

export function depositGuidance(input: {
  monthlyRentUsd: number;
  depositUsd: number;
  leaseMonths?: number | null;
}): DepositGuidance {
  const rent = Math.max(0, Number(input.monthlyRentUsd) || 0);
  const deposit = Math.max(0, Number(input.depositUsd) || 0);
  const monthsHeld = rent > 0 ? Math.round((deposit / rent) * 10) / 10 : 0;
  const term = input.leaseMonths ?? null;
  const typicalMonths = term === null ? 2 : term <= 6 ? 1 : 2;
  const capMonths = 3;

  if (deposit <= 0) {
    return { monthsHeld, typicalMonths, capMonths, level: "none", message: "No deposit recorded. Cambodian practice is 1 month on a 6-month term, 2 months on 12 months." };
  }
  if (monthsHeld > capMonths) {
    return { monthsHeld, typicalMonths, capMonths, level: "above_cap", message: `Deposit is ${monthsHeld} months' rent — above the 3-month advance+deposit ceiling in draft residential lease regulation. Reduce it or document the legal basis in the lease.` };
  }
  if (monthsHeld > typicalMonths) {
    return { monthsHeld, typicalMonths, capMonths, level: "high", message: `Deposit is ${monthsHeld} months' rent; typical for this term is about ${typicalMonths} month(s). Fine if written into the Khmer lease with the deduction rules.` };
  }
  return { monthsHeld, typicalMonths, capMonths, level: "ok", message: `Deposit of ${monthsHeld} month(s)' rent matches Cambodian practice for this term.` };
}

/**
 * Prorated rent for a tenant who moves in mid-month.
 *
 * Rent is charged for the days the tenant actually occupies the room, from the
 * move-in date through the end of the billing month, against the month's own
 * length. A move-in on the 1st (or earlier) is a full month, so this only
 * changes the first bill.
 *
 * Pure: no database or clock access, so the rule is unit-testable.
 */

export interface ProratedRent {
  /** Rent to bill for this month, rounded to cents. */
  rentUsd: number;
  /** True when the month's rent was reduced for a partial month. */
  prorated: boolean;
  /** Days charged (equal to the month length for a full month). */
  billableDays: number;
  daysInMonth: number;
}

/** Number of days in a `YYYY-MM` billing month. */
export function daysInBillingMonth(month: string): number {
  const [year, monthNumber] = month.split("-").map(Number);
  if (!year || !monthNumber || monthNumber < 1 || monthNumber > 12) return 0;
  return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
}

/** `YYYY-MM-DD` from a DATE column, a timestamp or a Date. */
function toIsoDate(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

/**
 * Rent for `month` given the tenancy's move-in date.
 *
 * Move-in before the month, or a date outside the month, leaves the full rent
 * alone: only a move-in inside the billed month is prorated.
 */
export function prorateMonthlyRent(
  rentUsd: number,
  month: string,
  moveInDate: string | Date | null | undefined
): ProratedRent {
  const daysInMonth = daysInBillingMonth(month);
  const base = Number.isFinite(rentUsd) && rentUsd > 0 ? rentUsd : 0;
  const full = (): ProratedRent => ({
    rentUsd: base,
    prorated: false,
    billableDays: daysInMonth,
    daysInMonth,
  });

  if (daysInMonth === 0) return full();
  const start = toIsoDate(moveInDate);
  if (!start || start.slice(0, 7) !== month) return full();

  const moveInDay = Number(start.slice(8, 10));
  if (!Number.isFinite(moveInDay) || moveInDay <= 1) return full();

  // Move-in day is charged: the tenant has the room that night.
  const billableDays = Math.max(0, daysInMonth - moveInDay + 1);
  if (billableDays >= daysInMonth) return full();

  const prorated = Math.round(((base * billableDays) / daysInMonth) * 100) / 100;
  return { rentUsd: prorated, prorated: true, billableDays, daysInMonth };
}

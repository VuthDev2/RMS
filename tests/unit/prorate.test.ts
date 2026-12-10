import { describe, expect, it } from "vitest";
import { daysInBillingMonth, prorateMonthlyRent } from "@/lib/billing/prorate";

describe("prorated rent", () => {
  it("knows each month's length", () => {
    expect(daysInBillingMonth("2026-01")).toBe(31);
    expect(daysInBillingMonth("2026-02")).toBe(28);
    expect(daysInBillingMonth("2028-02")).toBe(29);
    expect(daysInBillingMonth("2026-04")).toBe(30);
  });

  it("charges a full month when the tenant moved in on or before the 1st", () => {
    expect(prorateMonthlyRent(65, "2026-11", "2026-11-01")).toMatchObject({
      rentUsd: 65,
      prorated: false,
      billableDays: 30,
    });
    // Moved in earlier: the whole month is theirs.
    expect(prorateMonthlyRent(65, "2026-11", "2026-09-20").rentUsd).toBe(65);
    // No tenancy date to go on: never silently reduce the bill.
    expect(prorateMonthlyRent(65, "2026-11", null).rentUsd).toBe(65);
  });

  it("charges from the move-in day through the end of the month", () => {
    // 20 Nov in a 30-day month: 11 days (20th–30th), inclusive of move-in day.
    expect(prorateMonthlyRent(65, "2026-11", "2026-11-20")).toEqual({
      rentUsd: Math.round(((65 * 11) / 30) * 100) / 100,
      prorated: true,
      billableDays: 11,
      daysInMonth: 30,
    });
    // 1 Feb in a 28-day month: 28 days.
    expect(prorateMonthlyRent(65, "2026-02", "2026-02-02").billableDays).toBe(27);
  });

  it("rounds to cents and handles a month-end move-in", () => {
    expect(prorateMonthlyRent(100, "2026-01", "2026-01-31").rentUsd).toBe(3.23);
    expect(prorateMonthlyRent(333.33, "2026-11", "2026-11-15")).toEqual({
      rentUsd: 177.78,
      prorated: true,
      billableDays: 16,
      daysInMonth: 30,
    });
  });

  it("accepts a timestamp and leaves other months alone", () => {
    expect(prorateMonthlyRent(65, "2026-11", "2026-11-16T10:00:00Z").billableDays).toBe(15);
    // A later move-in is not billed for an earlier month's rent reduction.
    expect(prorateMonthlyRent(65, "2026-11", "2026-12-20").prorated).toBe(false);
    expect(prorateMonthlyRent(65, "2026-11", new Date("2026-11-21T00:00:00Z")).billableDays).toBe(10);
  });
});

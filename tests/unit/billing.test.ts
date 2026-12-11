import { describe, expect, it } from "vitest";
import { billingMonthIn, currentBillingMonth, isBillingMonth, shiftBillingMonth } from "@/lib/billing";
import { billingDueDate, invoiceNumberFor, lateFeeEligibleFrom } from "@/lib/billing/invoice";
import { effectiveInvoiceStatus } from "@/lib/billing/invoice-status";
import { roundInvoiceLineInput } from "@/lib/billing/line-normalization";

describe("billing month helpers", () => {
  it("formats and validates billing months", () => {
    expect(currentBillingMonth(new Date(2026, 10, 29))).toBe("2026-11");
    expect(isBillingMonth("2026-11")).toBe(true);
    expect(isBillingMonth("2026-13")).toBe(false);
  });

  it("uses the Phnom Penh calendar, not the server's UTC date", () => {
    // 20:00 UTC on 30 Nov is already 03:00 on 1 Dec in Cambodia.
    const instant = new Date("2025-11-30T20:00:00Z");
    expect(billingMonthIn(instant)).toBe("2025-12");
    expect(billingMonthIn(instant, "UTC")).toBe("2025-11");
  });

  it("shifts across year boundaries", () => {
    expect(shiftBillingMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftBillingMonth("2026-12", 1)).toBe("2027-01");
  });
});

describe("invoice identity", () => {
  it("derives one number per room and month from ids, not room labels", () => {
    const a = invoiceNumberFor("11111111-aaaa", "22222222-bbbb", "2026-11");
    expect(a).toBe("INV-202611-11111111-22222222");
    // Two rooms whose labels both reduce to "1" still get distinct numbers.
    expect(invoiceNumberFor("11111111-aaaa", "33333333-cccc", "2026-11")).not.toBe(a);
  });

  it("puts the due date on the property's billing day", () => {
    expect(billingDueDate("2026-11", 1)).toBe("2026-11-01");
    expect(billingDueDate("2026-11", 5)).toBe("2026-11-05");
    expect(billingDueDate("2026-11", 31)).toBe("2026-11-28");
    expect(billingDueDate("2026-11", null)).toBe("2026-11-01");
  });

  it("adds the grace period to the due date", () => {
    expect(lateFeeEligibleFrom("2026-11-01", 0)).toBe("2026-11-01");
    expect(lateFeeEligibleFrom("2026-11-01", 5)).toBe("2026-11-06");
    expect(lateFeeEligibleFrom("2026-11-28", 5)).toBe("2026-12-03");
  });
});

describe("invoice line adjustments", () => {
  it("normalizes credits and write-offs as negative amounts", () => {
    expect(roundInvoiceLineInput({
      kind: "credit",
      amountUsd: 12.345,
      description: "Goodwill credit",
    }, 4100)).toMatchObject({
      kind: "credit",
      amountUsd: -12.35,
      amountKhr: -50635,
    });

    expect(roundInvoiceLineInput({
      kind: "write_off",
      amountUsd: 5,
      amountKhr: 20000,
      description: "Uncollectible",
    }, 4100).amountKhr).toBe(-20000);
  });

  it("allows positive or negative manual adjustments", () => {
    expect(roundInvoiceLineInput({
      kind: "adjustment",
      amountUsd: -3,
      description: "Correction",
    }, 4100).amountUsd).toBe(-3);
  });

  it("rejects zero adjustments", () => {
    expect(() => roundInvoiceLineInput({
      kind: "adjustment",
      amountUsd: 0,
      description: "Empty",
    }, 4100)).toThrow("non-zero");
  });
});

describe("effective invoice status", () => {
  it("uses the due date, not the month rollover", () => {
    // Same billing month, but the due date has passed: this is overdue.
    expect(
      effectiveInvoiceStatus({
        status: "pending",
        monthYear: "2026-11",
        balanceUsd: 50,
        dueDate: "2026-11-01",
        today: "2026-11-20",
      })
    ).toBe("overdue");

    expect(
      effectiveInvoiceStatus({
        status: "pending",
        monthYear: "2026-11",
        balanceUsd: 50,
        dueDate: "2026-11-25",
        today: "2026-11-20",
      })
    ).toBe("unpaid");
  });

  it("keeps a part-paid invoice partial even when overdue", () => {
    expect(
      effectiveInvoiceStatus({
        status: "partial",
        monthYear: "2026-11",
        balanceUsd: 10,
        dueDate: "2026-11-01",
        today: "2026-12-20",
      })
    ).toBe("partial");
  });

  it("falls back to the month when no due date exists", () => {
    expect(
      effectiveInvoiceStatus({ status: "pending", monthYear: "2026-10", currentMonth: "2026-11" })
    ).toBe("overdue");
  });
});

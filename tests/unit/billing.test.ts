import { describe, expect, it } from "vitest";
import { currentBillingMonth, isBillingMonth, shiftBillingMonth } from "@/lib/billing";

describe("billing month helpers", () => {
  it("formats and validates billing months", () => {
    expect(currentBillingMonth(new Date(2026, 10, 29))).toBe("2026-11");
    expect(isBillingMonth("2026-11")).toBe(true);
    expect(isBillingMonth("2026-13")).toBe(false);
  });

  it("shifts across year boundaries", () => {
    expect(shiftBillingMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftBillingMonth("2026-12", 1)).toBe("2027-01");
  });
});

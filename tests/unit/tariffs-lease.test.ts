import { describe, expect, it } from "vitest";
import { electricCostKhrEdc, normalizeTariffMode, utilityCostKhr, waterCostKhrPpwsa } from "@/lib/billing/tariffs";
import { depositGuidance, leaseMonthsBetween, leaseStatusFor } from "@/lib/tenancy/lease";
import { moveOutRentCredit } from "@/lib/billing/prorate";

describe("official utility tariffs", () => {
  it("prices EDC blocks exactly (100 kWh = 53,500 KHR)", () => {
    expect(electricCostKhrEdc(0)).toBe(0);
    expect(electricCostKhrEdc(10)).toBe(3_800);
    expect(electricCostKhrEdc(50)).toBe(23_000);
    expect(electricCostKhrEdc(100)).toBe(53_500);
    expect(electricCostKhrEdc(200)).toBe(114_500);
    expect(electricCostKhrEdc(210)).toBe(121_800);
  });

  it("prices PPWSA blocks exactly", () => {
    expect(waterCostKhrPpwsa(7)).toBe(2_800);
    expect(waterCostKhrPpwsa(15)).toBe(8_560);
    expect(waterCostKhrPpwsa(25)).toBe(18_160);
    expect(waterCostKhrPpwsa(60)).toBe(68_410);
  });

  it("defaults to the flat building rate and rejects unknown modes", () => {
    expect(normalizeTariffMode("edc_tiered")).toBe("edc_tiered");
    expect(normalizeTariffMode("bogus")).toBe("flat");
    expect(normalizeTariffMode(null)).toBe("flat");
    expect(utilityCostKhr({ usage: 100, mode: "flat", flatRateKhr: 1000, kind: "electric" })).toBe(100_000);
    expect(utilityCostKhr({ usage: 100, mode: "edc_tiered", flatRateKhr: 1000, kind: "electric" })).toBe(53_500);
    // A water mode never prices electricity (and vice versa).
    expect(utilityCostKhr({ usage: 100, mode: "ppwsa_tiered", flatRateKhr: 1000, kind: "electric" })).toBe(100_000);
  });
});

describe("lease realism helpers", () => {
  it("classifies expiry against today", () => {
    expect(leaseStatusFor("2026-12-20", "2026-12-10")).toEqual({ status: "expiring_soon", daysToEnd: 10 });
    expect(leaseStatusFor("2026-11-01", "2026-12-10").status).toBe("expired");
    expect(leaseStatusFor("2027-06-01", "2026-12-10").status).toBe("open");
    expect(leaseStatusFor(null, "2026-12-10").status).toBe("month_to_month");
  });

  it("sizes deposits to term and flags the 3-month cap", () => {
    expect(depositGuidance({ monthlyRentUsd: 100, depositUsd: 200, leaseMonths: 12 }).level).toBe("ok");
    expect(depositGuidance({ monthlyRentUsd: 100, depositUsd: 100, leaseMonths: 6 }).monthsHeld).toBe(1);
    expect(depositGuidance({ monthlyRentUsd: 100, depositUsd: 250, leaseMonths: 6 }).level).toBe("high");
    expect(depositGuidance({ monthlyRentUsd: 100, depositUsd: 400, leaseMonths: 12 }).level).toBe("above_cap");
    expect(depositGuidance({ monthlyRentUsd: 100, depositUsd: 0, leaseMonths: 12 }).level).toBe("none");
    expect(leaseMonthsBetween("2026-01-01", "2027-01-01")).toBe(12);
    expect(leaseMonthsBetween("2026-01-01", null)).toBeNull();
  });
});

describe("move-out rent credit", () => {
  it("credits unused days after the move-out day", () => {
    // $90 rent, 30-day month, leaves on the 15th: 15 unused days = $45.
    expect(moveOutRentCredit(90, "2026-11", "2026-11-15")).toEqual({
      creditUsd: 45, unusedDays: 15, daysInMonth: 30, applies: true,
    });
    expect(moveOutRentCredit(90, "2026-11", "2026-11-30").applies).toBe(false);
    expect(moveOutRentCredit(90, "2026-11", "2026-12-15").applies).toBe(false);
    expect(moveOutRentCredit(0, "2026-11", "2026-11-15").creditUsd).toBe(0);
  });
});

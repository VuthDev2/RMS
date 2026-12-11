import { describe, expect, it } from "vitest";
import {
  availableAfterArrears,
  depositAdjustment,
} from "@/lib/tenancy/deposit";
import { renewalError } from "@/lib/tenancy/lease";

describe("availableAfterArrears — the deduction ceiling", () => {
  it("is the deposit minus arrears, floored at zero", () => {
    expect(availableAfterArrears(200, 50)).toBe(150);
    expect(availableAfterArrears(50, 200)).toBe(0);
    expect(availableAfterArrears(0, 0)).toBe(0);
  });

  it("keeps cent arithmetic exact", () => {
    expect(availableAfterArrears(100.1, 0.2)).toBe(99.9);
  });
});

describe("depositAdjustment — reconciling a mid-tenancy deposit change", () => {
  it("tops up with a `received` entry", () => {
    expect(depositAdjustment(65, 130)).toEqual({
      deltaUsd: 65,
      entryType: "received",
      entryAmountUsd: 65,
    });
  });

  it("reduces with an `adjustment` entry (counts as used, lowers held)", () => {
    expect(depositAdjustment(130, 65)).toEqual({
      deltaUsd: -65,
      entryType: "adjustment",
      entryAmountUsd: 65,
    });
  });

  it("is a no-op when the target already matches the held balance", () => {
    expect(depositAdjustment(100, 100)).toEqual({
      deltaUsd: 0,
      entryType: null,
      entryAmountUsd: 0,
    });
  });

  it("can reduce to zero but never below it", () => {
    // Held 80, target 0: withdraw exactly what is there, no negative held.
    expect(depositAdjustment(80, 0)).toEqual({
      deltaUsd: -80,
      entryType: "adjustment",
      entryAmountUsd: 80,
    });
    // Negative targets are clamped to zero at the helper boundary.
    expect(depositAdjustment(50, -10).deltaUsd).toBe(-50);
  });

  it("reconciles legacy drift: held below the tenant column still targets correctly", () => {
    // Tenant column says 130 but the ledger only ever received 100 held.
    // Editing to 130 must top up by 30 (held-relative), not by 0.
    expect(depositAdjustment(100, 130).entryAmountUsd).toBe(30);
  });
});

describe("renewalError — lease renewal validation", () => {
  const today = "2026-12-10";

  it("accepts a 6- and 12-month renewal", () => {
    expect(renewalError("2027-06-10", today)).toBeNull();
    expect(renewalError("2027-12-10", today)).toBeNull();
  });

  it("rejects past, missing and malformed dates", () => {
    expect(renewalError("2026-12-01", today)).not.toBeNull();
    expect(renewalError(null, today)).not.toBeNull();
    expect(renewalError(undefined, today)).not.toBeNull();
    expect(renewalError("10/06/2027", today)).not.toBeNull();
  });

  it("rejects terms shorter than about a month", () => {
    expect(renewalError("2026-12-20", today)).not.toBeNull();
    expect(renewalError("2027-01-05", today)).not.toBeNull(); // 26 days
    expect(renewalError("2027-01-07", today)).toBeNull(); // 28 days, boundary
  });
});

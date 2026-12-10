import { describe, expect, it } from "vitest";
import { planDepositApplication } from "@/lib/tenancy/deposit";

describe("deposit application at move-out", () => {
  it("pays the oldest invoice first and stops when the deposit runs out", () => {
    const plan = planDepositApplication(100, [90, 50]);
    expect(plan.allocations).toEqual([90, 10]);
    expect(plan.appliedUsd).toBe(100);
    expect(plan.remainingUsd).toBe(0);
  });

  it("leaves the remainder when the deposit covers every invoice", () => {
    const plan = planDepositApplication(500, [100, 200]);
    expect(plan.allocations).toEqual([100, 200]);
    expect(plan.appliedUsd).toBe(300);
    expect(plan.remainingUsd).toBe(200);
  });

  it("keeps cent arithmetic exact with partial allocations", () => {
    const plan = planDepositApplication(0.3, [0.1, 0.2, 0.1]);
    expect(plan.allocations).toEqual([0.1, 0.2, 0]);
    expect(plan.remainingUsd).toBe(0);
  });

  it("handles no deposit and no invoices", () => {
    expect(planDepositApplication(0, [50])).toEqual({
      allocations: [0],
      appliedUsd: 0,
      remainingUsd: 0,
    });
    expect(planDepositApplication(80, [])).toEqual({
      allocations: [],
      appliedUsd: 0,
      remainingUsd: 80,
    });
  });

  it("leaves too little for deductions once arrears are paid", () => {
    // Deposit 100, arrears 90: only 10 is left, so a 50 deduction is invalid.
    const plan = planDepositApplication(100, [90]);
    expect(plan.remainingUsd).toBe(10);
    expect(50 > plan.remainingUsd + 0.005).toBe(true);
  });
});

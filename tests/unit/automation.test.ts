import { afterEach, describe, expect, it } from "vitest";
import { isAuthorizedCron, todayIn } from "@/lib/automation";

describe("cron date handling", () => {
  it("returns a calendar date for the landlord's timezone", () => {
    expect(todayIn("UTC")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(todayIn("Asia/Phnom_Penh")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("is never behind UTC for Phnom Penh (UTC+7)", () => {
    expect(todayIn("Asia/Phnom_Penh") >= todayIn("UTC")).toBe(true);
  });
});

describe("cron authorization", () => {
  const original = process.env.CRON_SECRET;

  afterEach(() => {
    if (original === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = original;
  });

  it("refuses every request when no secret is configured", () => {
    delete process.env.CRON_SECRET;
    const req = new Request("https://example.test/api/cron/billing", {
      headers: { authorization: "Bearer anything" },
    });
    expect(isAuthorizedCron(req)).toBe(false);
  });

  it("accepts only the exact bearer token", () => {
    process.env.CRON_SECRET = "s3cret-value";
    const good = new Request("https://example.test/api/cron/billing", {
      headers: { authorization: "Bearer s3cret-value" },
    });
    const wrong = new Request("https://example.test/api/cron/billing", {
      headers: { authorization: "Bearer s3cret-valuf" },
    });
    const missing = new Request("https://example.test/api/cron/billing");

    expect(isAuthorizedCron(good)).toBe(true);
    expect(isAuthorizedCron(wrong)).toBe(false);
    expect(isAuthorizedCron(missing)).toBe(false);
  });
});

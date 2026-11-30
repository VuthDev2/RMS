import { describe, expect, it } from "vitest";
import { parsePaywayMessage } from "@/lib/payments/payway-parser";

describe("parsePaywayMessage", () => {
  it("parses USD PayWay notifications", () => {
    expect(parsePaywayMessage("ABA PayWay: received $120.50 TRX: 8842013")).toEqual({
      amount: 120.5,
      currency: "USD",
      transactionRef: "8842013",
    });
  });

  it("parses Khmer KHR notifications", () => {
    expect(parsePaywayMessage("អ្នកបានទទួល 492,000 ៛ លេខប្រតិបត្តិការ 8842013")).toEqual({
      amount: 492000,
      currency: "KHR",
      transactionRef: "8842013",
    });
  });

  it("rejects chatter and invalid amounts", () => {
    expect(parsePaywayMessage("Payment received")).toBeNull();
    expect(parsePaywayMessage("Paid $0.00")).toBeNull();
  });
});

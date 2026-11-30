import { describe, expect, it } from "vitest";
import { secureEqual } from "@/lib/security/secure-compare";

describe("secureEqual", () => {
  it("accepts matching secrets", () => {
    expect(secureEqual("shared-secret", "shared-secret")).toBe(true);
  });

  it("rejects missing or different secrets", () => {
    expect(secureEqual(null, "shared-secret")).toBe(false);
    expect(secureEqual("wrong-secret", "shared-secret")).toBe(false);
  });
});

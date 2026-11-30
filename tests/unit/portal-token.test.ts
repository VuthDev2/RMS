import { afterEach, describe, expect, it } from "vitest";
import { portalToken, verifyPortalToken } from "@/lib/portal/token";

const originalSecret = process.env.PORTAL_TOKEN_SECRET;

afterEach(() => {
  if (originalSecret === undefined) {
    delete process.env.PORTAL_TOKEN_SECRET;
  } else {
    process.env.PORTAL_TOKEN_SECRET = originalSecret;
  }
});

describe("portal tokens", () => {
  it("fails closed without a configured secret", () => {
    delete process.env.PORTAL_TOKEN_SECRET;
    expect(() => portalToken("property", "room")).toThrow("PORTAL_TOKEN_SECRET");
  });

  it("verifies the token for the matching property and room", () => {
    process.env.PORTAL_TOKEN_SECRET = "test-secret-with-enough-length";
    const token = portalToken("property", "room");
    expect(verifyPortalToken("property", "room", token)).toBe(true);
    expect(verifyPortalToken("property", "other", token)).toBe(false);
  });
});

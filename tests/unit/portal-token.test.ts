import { afterEach, describe, expect, it } from "vitest";
import { portalToken, verifyPortalToken } from "@/lib/portal/token";

// getSecret() accepts any of these, so "not configured" means all of them are absent.
const SECRET_ENV_VARS = [
  "PORTAL_TOKEN_SECRET",
  "NEON_AUTH_COOKIE_SECRET",
  "DATABASE_URL",
] as const;

const originalEnv = SECRET_ENV_VARS.map((name) => [name, process.env[name]] as const);

afterEach(() => {
  for (const [name, value] of originalEnv) {
    if (value === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = value;
    }
  }
});

describe("portal tokens", () => {
  it("fails closed without a configured secret", () => {
    for (const name of SECRET_ENV_VARS) {
      delete process.env[name];
    }
    expect(() => portalToken("property", "room")).toThrow("PORTAL_TOKEN_SECRET");
  });

  it("verifies the token for the matching property and room", () => {
    process.env.PORTAL_TOKEN_SECRET = "test-secret-with-enough-length";
    const token = portalToken("property", "room");
    expect(verifyPortalToken("property", "room", token)).toBe(true);
    expect(verifyPortalToken("property", "other", token)).toBe(false);
  });
});

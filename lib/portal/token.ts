import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed access links for the public tenant portal.
 *
 * A portal URL looks like `/portal/101?p=<propertyId>&t=<token>`, where the
 * token is an HMAC of `propertyId:roomId`. Only the landlord's app can mint
 * these (it holds the server secret), so a tenant cannot enumerate other rooms
 * by editing the URL.
 */

function getSecret(): string {
  // A dedicated secret is preferred, but deployments that only configured auth
  // (or just the database) must still be able to mint and verify portal links.
  const secret =
    process.env.PORTAL_TOKEN_SECRET ||
    process.env.NEON_AUTH_COOKIE_SECRET ||
    process.env.DATABASE_URL;
  if (!secret) {
    throw new Error("PORTAL_TOKEN_SECRET is not configured");
  }
  return secret;
}

export function portalToken(propertyId: string, roomId: string): string {
  return createHmac("sha256", getSecret())
    .update(`${propertyId}:${roomId}`)
    .digest("base64url")
    .slice(0, 24);
}

export function verifyPortalToken(
  propertyId: string | null | undefined,
  roomId: string | null | undefined,
  token: string | null | undefined
): boolean {
  if (!propertyId || !roomId || !token) return false;
  try {
    const expected = Buffer.from(portalToken(propertyId, roomId));
    const provided = Buffer.from(token);
    if (expected.length !== provided.length) return false;
    return timingSafeEqual(expected, provided);
  } catch {
    return false;
  }
}

/** Build the tenant-facing URL for a room. */
export function portalPath(propertyId: string, roomId: string, roomNumber: string): string {
  return `/portal/${encodeURIComponent(roomNumber)}?p=${propertyId}&t=${portalToken(propertyId, roomId)}`;
}

/** Absolute URL, for QR codes and share messages. */
export function portalUrl(
  origin: string,
  propertyId: string,
  roomId: string,
  roomNumber: string
): string {
  return `${origin.replace(/\/$/, "")}${portalPath(propertyId, roomId, roomNumber)}`;
}

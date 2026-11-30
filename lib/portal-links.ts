"use client";

/**
 * Client-side cache for signed tenant-portal URLs.
 *
 * The portal only opens with a signed `?p=&t=` link (see lib/portal-token.ts),
 * and the HMAC can only be minted on the server, so pages ask
 * `/api/portal/links` once per property and reuse the result.
 */

type LinkMap = Record<string, string>;

const cache = new Map<string, LinkMap>();
const inflight = new Map<string, Promise<LinkMap>>();

export async function loadPortalLinks(propertyId?: string | null): Promise<LinkMap> {
  if (!propertyId) return {};

  const cached = cache.get(propertyId);
  if (cached) return cached;

  const pending = inflight.get(propertyId);
  if (pending) return pending;

  const request = fetch(`/api/portal/links?propertyId=${encodeURIComponent(propertyId)}`)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      const map: LinkMap = {};
      if (data?.success && Array.isArray(data.links)) {
        for (const link of data.links) {
          if (link?.roomId && link?.url) map[link.roomId] = link.url;
        }
      }
      cache.set(propertyId, map);
      return map;
    })
    .catch(() => ({} as LinkMap))
    .finally(() => inflight.delete(propertyId));

  inflight.set(propertyId, request);
  return request;
}

/** Absolute signed URL for one room, or null when the property is unknown. */
export async function getPortalLink(
  propertyId: string | null | undefined,
  roomId: string | null | undefined
): Promise<string | null> {
  if (!propertyId || !roomId) return null;
  const map = await loadPortalLinks(propertyId);
  return map[roomId] || null;
}

/** The link if it is already cached — for rendering without an await. */
export function peekPortalLink(
  propertyId: string | null | undefined,
  roomId: string | null | undefined
): string | undefined {
  if (!propertyId || !roomId) return undefined;
  return cache.get(propertyId)?.[roomId];
}

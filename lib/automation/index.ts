/** Shared helpers for the scheduled jobs. */

/**
 * Today's date in the landlord's timezone, as `YYYY-MM-DD`.
 *
 * The server runs in UTC; Cambodia is UTC+7, so a job at 01:00 UTC must use
 * the Phnom Penh calendar date or it would bill the wrong day at month edges.
 */
export function todayIn(timeZone = "Asia/Phnom_Penh"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Constant-time-ish check for `Authorization: Bearer <secret>`. */
export function isAuthorizedCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  // Without a configured secret the endpoints stay closed rather than open.
  if (!secret) return false;
  const header = req.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;
  if (header.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    mismatch |= header.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return mismatch === 0;
}

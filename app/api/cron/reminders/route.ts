import { NextResponse } from "next/server";
import { sendDailyReminderDigests } from "@/lib/automation/reminders";
import { isAuthorizedCron } from "@/lib/automation";

/**
 * GET /api/cron/reminders
 *
 * Sends one arrears digest per property per day to the landlord's Telegram
 * chat. Idempotent: the first run of the day claims the digest, later runs are
 * no-ops. A failed send releases the claim so the next run retries.
 *
 * Authenticated with `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await sendDailyReminderDigests();
    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    console.error("Error sending reminder digests:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

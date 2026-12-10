import { sql } from "@/lib/neon/db";
import { todayIn } from "@/lib/automation";
import { getErrorMessage } from "@/lib/utils";

/**
 * Daily arrears digest to the landlord's Telegram chat.
 *
 * The chat id on the property is the one the PayWay bot already posts into, so
 * the landlord sees the reminder next to the payment alerts. The job is
 * idempotent per property per day: it claims a `reminder_log` row first, and
 * releases it again if Telegram rejects the message so tomorrow's run retries.
 */

export interface DigestResult {
  properties: number;
  sent: number;
  skipped: number;
  failed: number;
  reason?: string;
}

async function sendTelegramMessage(chatId: string, text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Telegram rejected the message (${res.status}): ${body.slice(0, 200)}`);
  }
}

export async function sendDailyReminderDigests(): Promise<DigestResult> {
  if (!process.env.TELEGRAM_BOT_TOKEN) {
    return {
      properties: 0,
      sent: 0,
      skipped: 0,
      failed: 0,
      reason: "TELEGRAM_BOT_TOKEN is not configured",
    };
  }

  const today = todayIn();

  const properties = await sql`
    SELECT id, name, telegram_chat_id, exchange_rate
    FROM properties
    WHERE telegram_chat_id IS NOT NULL AND telegram_chat_id <> '';
  `;

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const property of properties) {
    const open = await sql`
      SELECT
        r.room_number,
        COALESCE(inv.tenant_name, 'Tenant') AS tenant_name,
        inv.month_year,
        COALESCE(inv.due_date, (inv.month_year || '-01')::date) AS due_date,
        COALESCE(inv.balance_usd, CASE WHEN LOWER(inv.status) = 'paid' THEN 0 ELSE inv.total_usd END) AS balance_usd
      FROM invoices inv
      JOIN rooms r ON r.id = inv.room_id
      WHERE inv.property_id = ${property.id}
        AND COALESCE(inv.balance_usd, CASE WHEN LOWER(inv.status) = 'paid' THEN 0 ELSE inv.total_usd END) > 0.005
        AND COALESCE(inv.due_date, (inv.month_year || '-01')::date) <= ${today}::date
      ORDER BY due_date ASC, r.room_number ASC;
    `;

    if (open.length === 0) {
      skipped++;
      continue;
    }

    const totalUsd = open.reduce((sum, row) => sum + Number(row.balance_usd || 0), 0);

    // Claim today's digest. A second run returns no row and sends nothing.
    const claimed = await sql`
      INSERT INTO reminder_log (property_id, kind, sent_on, invoice_count, amount_usd)
      VALUES (${property.id}, 'daily_digest', ${today}::date, ${open.length}, ${totalUsd})
      ON CONFLICT (property_id, kind, sent_on) DO NOTHING
      RETURNING id;
    `;
    if (claimed.length === 0) {
      skipped++;
      continue;
    }

    const lines = open
      .slice(0, 15)
      .map(
        (row) =>
          `• <b>${row.room_number}</b> ${row.tenant_name} — $${Number(row.balance_usd).toFixed(2)} (${row.month_year})`
      );
    if (open.length > 15) {
      lines.push(`… +${open.length - 15} more`);
    }

    const text = [
      `🔔 <b>${property.name}</b> — ${open.length} unpaid invoice${open.length === 1 ? "" : "s"}`,
      `Total outstanding: <b>$${totalUsd.toFixed(2)}</b>`,
      "",
      ...lines,
      "",
      `<i>${today}</i>`,
    ].join("\n");

    try {
      await sendTelegramMessage(String(property.telegram_chat_id), text);
      sent++;
    } catch (error) {
      failed++;
      // Release the claim so the next run tries again.
      await sql`DELETE FROM reminder_log WHERE id = ${claimed[0].id};`;
      await sql`
        INSERT INTO reminder_log (property_id, kind, sent_on, invoice_count, amount_usd, ok, error)
        VALUES (${property.id}, 'failed_send', ${today}::date, ${open.length}, ${totalUsd}, false, ${getErrorMessage(error).slice(0, 500) || String(error).slice(0, 500)})
        ON CONFLICT DO NOTHING;
      `;
    }
  }

  return { properties: properties.length, sent, skipped, failed };
}

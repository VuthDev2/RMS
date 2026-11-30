import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { parsePaywayMessage } from "@/lib/payments/payway-parser";
import { recordPayment } from "@/lib/payments";
import { secureEqual } from "@/lib/security/secure-compare";

/**
 * POST /api/payments/telegram
 *
 * Telegram Bot API webhook. Add the bot to the group where the ABA PayWay bot
 * posts payment alerts; the group id is stored on the property, so any message
 * containing an amount is matched to that property's invoices.
 *
 * Configure with:
 *   setWebhook?url=https://<host>/api/payments/telegram
 *             &secret_token=<TELEGRAM_WEBHOOK_SECRET>
 */
export async function POST(req: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { success: false, error: "Telegram webhook is not configured" },
      { status: 503 }
    );
  }

  if (!secureEqual(req.headers.get("x-telegram-bot-api-secret-token"), secret)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const update = await req.json();
    const message = update?.channel_post ?? update?.message ?? update?.edited_message;
    const chatId = message?.chat?.id;
    const text: string = typeof message?.text === "string" ? message.text : "";

    if (!chatId || !text) {
      // Stickers, joins, edits without text — acknowledged and ignored.
      return NextResponse.json({ success: true, ignored: true });
    }

    const properties = await sql`
      SELECT id FROM properties WHERE telegram_chat_id = ${String(chatId)} LIMIT 1;
    `;
    if (properties.length === 0) {
      return NextResponse.json({ success: true, ignored: true, reason: "Unbound chat" });
    }

    const parsed = parsePaywayMessage(text);
    if (!parsed) {
      return NextResponse.json({ success: true, ignored: true, reason: "No amount in message" });
    }

    const result = await recordPayment({
      propertyId: properties[0].id,
      amount: parsed.amount,
      currency: parsed.currency,
      transactionRef: parsed.transactionRef,
      rawText: text,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    console.error("Error handling Telegram payment update:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

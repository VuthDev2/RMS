import { NextResponse } from "next/server";
import { z } from "zod";
import { recordPayment } from "@/lib/payments";
import { secureEqual } from "@/lib/security/secure-compare";

const webhookBodySchema = z.object({
  propertyId: z.string().trim().min(1).max(200),
  amount: z.union([z.number(), z.string().regex(/^\d+(?:\.\d{1,2})?$/)]),
  currency: z.enum(["USD", "KHR"]).optional(),
  transactionRef: z.string().trim().max(120).optional().nullable(),
  text: z.string().max(2000).optional().nullable(),
});

/**
 * POST /api/payments/webhook
 *
 * Normalised ABA PayWay / Telegram bridge endpoint. The bridge posts one JSON
 * body per payment notification:
 *
 *   { "propertyId": "uuid", "amount": 120.5, "currency": "USD",
 *     "transactionRef": "TRX8842013", "text": "<original alert text>" }
 *
 * Authenticated with the `x-payway-secret` header. Without
 * PAYWAY_WEBHOOK_SECRET configured the endpoint refuses every request rather
 * than accepting unsigned payments.
 */
export async function POST(req: Request) {
  const secret = process.env.PAYWAY_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { success: false, error: "Payment webhook is not configured" },
      { status: 503 }
    );
  }

  if (!secureEqual(req.headers.get("x-payway-secret"), secret)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const parsedBody = webhookBodySchema.safeParse(await req.json());
    if (!parsedBody.success) {
      return NextResponse.json(
        { success: false, error: "Invalid payment webhook payload" },
        { status: 400 }
      );
    }
    const { propertyId, amount, currency, transactionRef, text } = parsedBody.data;

    const normalizedCurrency = String(currency || "USD").toUpperCase() === "KHR" ? "KHR" : "USD";
    const result = await recordPayment({
      propertyId,
      amount: Number(amount),
      currency: normalizedCurrency,
      transactionRef: transactionRef ? String(transactionRef).slice(0, 120) : null,
      rawText: text ? String(text).slice(0, 2000) : null,
    });

    return NextResponse.json({ success: true, ...result }, { status: result.duplicate ? 200 : 201 });
  } catch (error: any) {
    console.error("Error handling payment webhook:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export interface ParsedPaywayMessage {
  amount: number;
  currency: "USD" | "KHR";
  transactionRef: string | null;
}

function toNumber(raw: string): number {
  return Number(raw.replace(/,/g, ""));
}

/**
 * Extract the paid amount and transaction reference from an ABA PayWay
 * notification, e.g.
 *
 *   "ABA PayWay: You have received $120.00 from SOK DARA. TRX: 8842013"
 *   "អ្នកបានទទួល 492,000 ៛ ... លេខប្រតិបត្តិការ 8842013"
 *
 * Returns null when no amount can be found so the message is simply ignored
 * (the group also carries chatter, stickers and bot replies).
 */
export function parsePaywayMessage(text: string): ParsedPaywayMessage | null {
  if (!text) return null;

  const usdMatch =
    text.match(/(?:USD|\$)\s*([\d,]+(?:\.\d{1,2})?)/i) ||
    text.match(/([\d,]+(?:\.\d{1,2})?)\s*(?:USD|\$)/i);
  const khrMatch =
    text.match(/([\d,]+(?:\.\d{1,2})?)\s*(?:KHR|៛|រៀល)/i) ||
    text.match(/(?:KHR|៛)\s*([\d,]+(?:\.\d{1,2})?)/i);

  let amount = 0;
  let currency: "USD" | "KHR" = "USD";

  if (usdMatch) {
    amount = toNumber(usdMatch[1]);
    currency = "USD";
  } else if (khrMatch) {
    amount = toNumber(khrMatch[1]);
    currency = "KHR";
  }

  if (!Number.isFinite(amount) || amount <= 0) return null;

  const refMatch = text.match(
    /(?:TRX|TXN|TRANSACTION\s*(?:ID|NO\.?)?|REF(?:ERENCE)?|ប្រតិបត្តិការ)[\s:.#-]*([A-Za-z0-9._-]{4,})/i
  );

  return {
    amount,
    currency,
    transactionRef: refMatch ? refMatch[1] : null,
  };
}

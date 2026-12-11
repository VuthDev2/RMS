export interface InvoiceLineAdjustmentInput {
  kind: "credit" | "adjustment" | "write_off";
  amountUsd: number;
  amountKhr?: number;
  description: string;
  createdBy?: string | null;
}

function roundMoney(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function roundInvoiceLineInput(input: InvoiceLineAdjustmentInput, exchangeRate: number) {
  const rawUsd = Number(input.amountUsd);
  if (!Number.isFinite(rawUsd) || rawUsd === 0) {
    throw new Error("Invoice line amount must be a non-zero number");
  }

  const signedUsd =
    input.kind === "credit" || input.kind === "write_off"
      ? -Math.abs(roundMoney(rawUsd))
      : roundMoney(rawUsd);
  const signedKhr =
    input.amountKhr === undefined
      ? Math.round(signedUsd * exchangeRate)
      : input.kind === "credit" || input.kind === "write_off"
        ? -Math.abs(Math.round(Number(input.amountKhr) || 0))
        : Math.round(Number(input.amountKhr) || 0);

  if (signedUsd === 0 && signedKhr === 0) {
    throw new Error("Invoice line amount must be greater than zero");
  }

  return {
    kind: input.kind,
    description: input.description.trim().slice(0, 500),
    amountUsd: signedUsd,
    amountKhr: signedKhr,
  };
}

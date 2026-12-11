/** Deposit arithmetic that must stay pure: kept apart from the DB-backed settlement. */

function roundMoney(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/**
 * Decide how a deposit is consumed at move-out, without touching the database.
 *
 * The deposit covers arrears first (oldest invoice first), and deductions can
 * only come out of what is left afterwards. Treating them as independent would
 * let the two together consume more than the deposit held and write a statement
 * that cannot be reconciled.
 */
/**
 * What is left for deductions once arrears are paid from the deposit.
 * This is the ceiling the server enforces (400 if exceeded) — the UI must
 * validate against it too, not against the full deposit.
 */
export function availableAfterArrears(depositHeldUsd: number, outstandingUsd: number): number {
  const held = roundMoney(Math.max(0, Number(depositHeldUsd) || 0));
  const owed = roundMoney(Math.max(0, Number(outstandingUsd) || 0));
  return roundMoney(Math.max(0, held - owed));
}

export interface DepositAdjustment {
  /** Signed amount to move the held balance to the new target. */
  deltaUsd: number;
  /** `received` tops the deposit up; `adjustment` (counts as used) reduces it. */
  entryType: "received" | "adjustment" | null;
  /** Always positive when entryType is set (= |deltaUsd|). */
  entryAmountUsd: number;
}

/**
 * Plan a mid-tenancy deposit change (top-up on renewal, or a correction)
 * so the ledger always reconciles: the tenant row's `deposit_usd` is the
 * landlord's target, and this returns the ONE entry that makes the held
 * balance (`received` minus everything used) equal that target.
 *
 * Reducing to any target >= 0 is always safe: the reduction can never exceed
 * what is currently held. Raising works the same way in reverse.
 */
export function depositAdjustment(heldUsd: number, targetUsd: number): DepositAdjustment {
  const held = roundMoney(Math.max(0, Number(heldUsd) || 0));
  const target = roundMoney(Math.max(0, Number(targetUsd) || 0));
  const deltaUsd = roundMoney(target - held);
  if (deltaUsd === 0) return { deltaUsd: 0, entryType: null, entryAmountUsd: 0 };
  return deltaUsd > 0
    ? { deltaUsd, entryType: "received", entryAmountUsd: deltaUsd }
    : { deltaUsd, entryType: "adjustment", entryAmountUsd: roundMoney(-deltaUsd) };
}

export function planDepositApplication(
  depositHeldUsd: number,
  openInvoiceBalances: number[]
): { allocations: number[]; appliedUsd: number; remainingUsd: number } {
  let available = roundMoney(Math.max(0, Number(depositHeldUsd) || 0));
  const allocations = openInvoiceBalances.map((balance) => {
    const owed = roundMoney(Math.max(0, Number(balance) || 0));
    const amount = roundMoney(Math.min(available, owed));
    available = roundMoney(available - amount);
    return amount;
  });
  const appliedUsd = roundMoney(allocations.reduce((sum, amount) => sum + amount, 0));
  return { allocations, appliedUsd, remainingUsd: available };
}

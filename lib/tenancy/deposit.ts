/** Pure deposit arithmetic, kept apart from the database-backed settlement. */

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

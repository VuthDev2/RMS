/**
 * Official Cambodian utility tariffs — the pass-through alternative to a
 * building flat rate.
 *
 * Most Phnom Penh room landlords bill tenants a flat markup rate (commonly
 * ~1,000 KHR/kWh, about $0.25) even though EDC's residential tariff tops out
 * at 730 KHR/kWh. That is legitimate when disclosed, but some buildings pass
 * the official tariff through unchanged. This module prices both official
 * schedules so a property can choose, per utility:
 *
 *   - `flat`       the property's own rate (default; behaviour unchanged)
 *   - `edc_tiered` EDC residential blocks for electricity
 *   - `ppwsa_tiered` PPWSA domestic blocks for water
 *
 * Pure: no database or clock access, so the schedules are unit-testable.
 */

/** EDC residential blocks (KHR/kWh), Electricity Authority of Cambodia 2024/2025. */
export const EDC_RESIDENTIAL_TIERS: Array<{ upToKwh: number; rateKhr: number }> = [
  { upToKwh: 10, rateKhr: 380 },
  { upToKwh: 50, rateKhr: 480 },
  { upToKwh: 200, rateKhr: 610 },
  { upToKwh: Number.POSITIVE_INFINITY, rateKhr: 730 },
];

/** PPWSA domestic blocks (KHR/m³), Phnom Penh Water Supply Authority. */
export const PPWSA_DOMESTIC_TIERS: Array<{ upToM3: number; rateKhr: number }> = [
  { upToM3: 7, rateKhr: 400 },
  { upToM3: 15, rateKhr: 720 },
  { upToM3: 25, rateKhr: 960 },
  { upToM3: 50, rateKhr: 1250 },
  { upToM3: 100, rateKhr: 1900 },
  { upToM3: Number.POSITIVE_INFINITY, rateKhr: 2200 },
];

export type TariffMode = "flat" | "edc_tiered" | "ppwsa_tiered";

export function normalizeTariffMode(value: unknown): TariffMode {
  return value === "edc_tiered" || value === "ppwsa_tiered" ? value : "flat";
}

/** Price a quantity through increasing blocks; each block only prices its own slice. */
function tieredCost(quantity: number, tiers: Array<{ upToKwh?: number; upToM3?: number; rateKhr: number }>, boundKey: "upToKwh" | "upToM3"): number {
  const qty = Math.max(0, Number(quantity) || 0);
  let remaining = qty;
  let previousBound = 0;
  let cost = 0;
  for (const tier of tiers) {
    if (remaining <= 0) break;
    const bound = tier[boundKey] ?? Number.POSITIVE_INFINITY;
    const inBlock = Math.min(remaining, bound - previousBound);
    cost += inBlock * tier.rateKhr;
    remaining -= inBlock;
    previousBound = bound;
  }
  return Math.round(cost);
}

/** EDC residential cost in KHR for a month's consumption (100 kWh → 53,500 KHR). */
export function electricCostKhrEdc(kwh: number): number {
  return tieredCost(kwh, EDC_RESIDENTIAL_TIERS, "upToKwh");
}

/** PPWSA domestic cost in KHR for a month's consumption. */
export function waterCostKhrPpwsa(m3: number): number {
  return tieredCost(m3, PPWSA_DOMESTIC_TIERS, "upToM3");
}

/**
 * Cost for one utility under a property's chosen mode. `flatRateKhr` is the
 * per-unit building rate used when the mode is `flat` (the default).
 */
export function utilityCostKhr(input: {
  usage: number;
  mode: TariffMode;
  flatRateKhr: number;
  kind: "electric" | "water";
}): number {
  const usage = Math.max(0, Number(input.usage) || 0);
  if (input.kind === "electric" && input.mode === "edc_tiered") return electricCostKhrEdc(usage);
  if (input.kind === "water" && input.mode === "ppwsa_tiered") return waterCostKhrPpwsa(usage);
  return Math.round(usage * (Math.max(0, Number(input.flatRateKhr) || 0)));
}

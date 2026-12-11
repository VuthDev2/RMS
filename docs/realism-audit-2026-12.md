# Rental System Realism Audit — December 2026

Deep-research pass: how real Phnom Penh landlords and modern property-management
software actually work, versus what this RMS did before this pass. The earlier
[Phase 1–3 review](rental-system-review.md) already landed (payments ledger,

> **Update (10 Dec 2026):** a fresh situation-research pass — GDP/inflation/wages,
> rental bands, KHQR/Telegram scale, rental-tax law — is in
> [cambodia-situation-2026.md](cambodia-situation-2026.md). It confirms every
> tariff/lease assumption in code (PPWSA blocks verified unchanged since 2020 on
> ppwsa.com.kh) and adds two open decisions: multi-occupant rooms (2–6 workers
> per room is the norm at the bottom) and a 10% IPRT rental-tax estimate.
tenancies/deposits, due dates, aging, cron billing). This audit covers the
next layer: money realism and contract realism.

## What real-world practice looks like (sources)

### Utilities — pass the state tariff through, or disclose the markup
Cambodian EAC residential electricity (2024/2025): 380 KHR/kWh for kWh 1–10,
480 for 11–50, 610 for 51–200, 730 above 200. So 100 kWh costs exactly
53,500 KHR. PPWSA domestic water since 2020: 400 KHR/m³ (0–7), 720 (8–15),
960 (16–25), 1,250 (26–50), 1,900 (51–100), 2,200 above 100.

Most room landlords do **not** pass this through: they bill a flat ~1,000
KHR/kWh ("$0.25/unit") and ~$5/person/month or a flat water rate. That margin
is normal in the market — but it only stays legitimate when the lease says so.
A system that only knows flat rates cannot show a tenant (or an auditor) the
difference between "your EDC share" and "our building rate".

### Deposits & leases — sized to the term, capped, refundable
Market norm: ~1 month deposit on a 6-month term, ~2 months on 12 months,
5–6 months only for multi-year corporate leases. Draft residential lease
regulation caps advance + deposit at 3 months' rent, requires refund within
7 days after move-out inspection less itemised non-wear-and-tear damage.
Cambodia has no fast eviction statute, so the written Khmer lease carries the
weight: deposit rules, deduction rules, notice periods all belong in it.
Rental income is also taxed in practice (10% gross rent for residents,
14% non-resident withholding; corporate tenants 10% VAT) — a reporting
surface, not yet a calculation.

### Collections — remind before due, escalate after
Benchmark PMS practice (Buildium/AppFolio-grade): reminder 3 days before due,
again 2 days after, personal follow-up at 7 days overdue; aging buckets
current / 1–30 / 31–60 / 61–90 / 90+; healthy multi-unit benchmarks are
~91.5% occupancy and ~95.3% collection. Local competitor eHomeKH already
ships KHQR, automatic PayWay matching, and Telegram pushes on bill date and
weekly/monthly.

### Move-in / move-out symmetry
Real billing prorates both ends: a mid-month move-in is charged pro-rata
(already done), and a mid-month move-out after a paid month is credited for
the unused days. Deposit settlement: arrears first, then documented
deductions, then refund — with photos/checklists as evidence in mature
systems.

## Gaps found in this RMS (before this pass)

| # | Gap | Why it matters |
|---|-----|----------------|
| 1 | Flat utility rates only; no EDC/PPWSA pass-through | Tenants can't verify; landlords can't choose the honest-tariff model |
| 2 | Billing used today's room price, ignoring the tenancy's agreed rent | Repricing a room silently re-bills sitting tenants |
| 3 | Lease end date stored but never surfaced | No expiry/renewal pipeline; leases lapse silently |
| 4 | Deposit accepted at any size, no guidance | 5-month deposits on 6-month leases go unflagged (above draft cap) |
| 5 | Move-in prorated, move-out not credited | Tenant who prepaid then leaves mid-month loses unused rent |
| 6 | Expenses net cash flow summed only fully-paid invoices | Partial payments invisible → cash flow undercounted |
| 7 | Fixed fees embedded in invoice notes text | No line-level audit trail |
| 8 | Reminders are landlord-digest + manual copies only | No tenant pre-due / post-due automation |
| 9 | No inspection photos/checklists, meter photos, rollover handling | Deposit disputes become he-said/she-said |
|10 | KHQR built client-side from a checkout URL | Not a server-generated Bakong KHQR; fragile matching |
|11 | No rent roll / NOI / collection-rate / days-vacant metrics | Landlord can't value the building or spot drift |
|12 | No credits/write-offs/adjustments on invoices | Corrections require editing totals — audit hole |

## Implemented in this pass (Phase A — no breaking change)

1. **Official tariffs, opt-in** — `lib/billing/tariffs.ts` prices EDC and
   PPWSA blocks exactly; `properties.electric_tariff_mode` /
   `water_tariff_mode` (`flat` default, migration 008) choose per utility.
   Settings UI gained pass-through toggles. Flat buildings behave identically.
2. **Tenancy rent snapshot wins** — `generateMonthlyInvoices` now prefers
   `tenancies.rent_usd` over `rooms.price_usd` (legacy zero-rent tenancies
   fall through), so a room repricing no longer rewrites a sitting tenant's bill.
3. **Deposit guidance** — `lib/tenancy/lease.ts` `depositGuidance()` flags
   no-deposit, above-typical, and above the 3-month draft cap at resident
   creation and on the residents list.
4. **Lease expiry signals** — `leaseStatusFor()` returns
   open/expiring_soon/expired/month_to_month with days-to-end, surfaced on
   `GET /api/residents` as `lease_status` / `lease_days_to_end`.
5. **Move-out rent credit** — `moveOutRentCredit()` mirrors move-in proration.
   Settlement preview and final statement credit unused days **only when the
   move-out month was actually paid** (an open month's invoice stands and the
   deposit applies to it — no phantom refunds). Recorded as a distinct
   `rent_credit` deposit entry excluded from `depositHeldFor`, so deposit
   money still reconciles exactly.
6. **Cash-flow fix** — `/api/expenses` net cash flow now sums ledger-derived
   `paid_amount_usd`/`paid_amount_khr`, so partial payments count.

Migration 008 is additive and idempotent; run `npm run migrate:tariffs`
(new script added, chained into `npm run migrate`).

## Roadmap (not in this pass — needs product decisions)

- **Phase B — invoice_lines table**: implemented. Every charge (rent,
  electric, water, garbage, fixed fees) is now an individual line, with
  credits, adjustments and write-offs as signed line ledger events.
- **Phase C — tenant reminders**: pre-due (due−3d), post-due (due+2d),
  personal (due+7d) Telegram sends to tenants, not just the landlord digest;
  lease-expiry renewal reminders at 60/30/7 days.
- **Phase D — inspections**: move-in/move-out checklists with photos tied to
  the tenancy; meter-reading photos + rollover handling; deduction evidence.
- **Phase E — metrics**: rent roll export, NOI, collection rate vs the 95%
  benchmark, occupancy and days-vacant per room.
- **Phase F — payments deepening**: server-generated Bakong KHQR via ABA
  PayWay API instead of the client-built checkout URL.

## Sources

- Electricity Authority of Cambodia, Annual Report 2025 (residential blocks);
  inkhmer tariff calculator (100 kWh = 53,500 KHR check value).
- PPWSA domestic tariff schedule (ppwsa.com.kh, 2020 revision).
- Research Cambodia landlord guides (2026) — deposits, 10%/14% rental tax;
  The Capital Law (2025) — draft residential lease regulation (3-month cap,
  7-day refund); Global Property Guide Cambodia (2025).
- PropertyManagement.com benchmarks (Dec 2026) — occupancy/collection/repair
  norms; Rioo/AppFolio reminder cadence; eHomeKH feature set.

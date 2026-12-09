# How a room-rental management system should work — and where RMS stands

A review of RMS against how professional rental-management systems are built, with the
Cambodian boarding-house context in mind. Written for a landlord-facing product decision,
not as a refactor plan.

---

## 1. Method

- Read the live Neon schema (`information_schema`, indexes, constraints, row counts) rather
  than the reference SQL under `supabase/`, which is the historical DormFlow Meals schema.
- Read the money paths end to end: invoice generation, meter-to-invoice, payment recording,
  tenant move-in/move-out, maintenance cost posting, dashboard aggregation.
- Compared against the functional baseline of mature products (Buildium, DoorLoop, AppFolio,
  TenantCloud, Rentec Direct) and against a direct Cambodian competitor (`ehomekh.com`).
- Checked the accounting literature on tenant ledgers, deposits and proration, and the KPI
  literature on what owners actually review.

Live data volume at review time: 2 properties, 11 rooms, 10 tenants, 14 invoices,
11 meter readings, 11 expenses, 7 maintenance requests, 1 staff member, 0 technicians.

---

## 2. The canonical model

Every serious rental system converges on six objects. RMS has three of them.

| Object | What it is | Why it must exist |
| --- | --- | --- |
| **Property → Room** | Physical inventory | Occupancy, rent roll, floor-by-floor view |
| **Tenancy (lease)** | A contract: who occupies what, from when to when, at what rent, with whom | Attribution of every historical charge; move-out history; renewals; co-tenants |
| **Charge** | One billing line: rent, electricity, water, fee, late fee, discount, damage | A bill a tenant can read and dispute; a line a landlord can explain |
| **Payment** | Money received: when, how much, in what currency, by what method, receipted by whom | Cash book, partial payments, reconciliation, audit |
| **Deposit** | Refundable liability: received, adjusted, refunded | Deposit disputes are the #1 source of conflict in rentals |
| **Work order** | A repair with cost and timeline | Operating cost, response time, vendor history |

The critical structural point: **charges, payments and deposits are separate transaction
records linked to the tenancy — not columns on an invoice.** Once money is stored as
`paid_amount` on the invoice, history is destroyed at the moment of the second payment.

---

## 3. Capability baseline vs RMS

Status: ✅ present · 🟡 partial / derivable only · ❌ missing

| Capability | Why a landlord needs it | RMS |
| --- | --- | --- |
| Properties, rooms, floors, rent | Core inventory | ✅ |
| Occupancy at a glance, floor by floor | Operational sanity | ✅ |
| Tenant record with contact, ID, emergency contact | Duty of care, disputes | ✅ |
| Tenancy with start/end and move-out history | Attribution, retention, renewals | ❌ |
| Co-tenants / shared room | Common in Khmer boarding houses | ❌ |
| Monthly invoice per room | Core | ✅ |
| Sub-meter reading → utility charge | Core utility revenue | ✅ |
| Itemised bill lines | Trust and dispute resolution | 🟡 (4 fixed buckets) |
| Prorated mid-month move-in / move-out | Fairness, consistency | ❌ |
| Due date per invoice | Overdue, late fees, reminders | ❌ |
| Late fee policy | Cash-flow discipline | ❌ |
| Payment ledger with receipts | Cash book, audit, partials | ❌ |
| Partial payment tracking | Everyday reality | 🟡 (balance only, no history) |
| Deposit held / adjusted / refunded | The #1 dispute | 🟡 (a number, no lifecycle) |
| Arrears carried forward + aging (30/60/90) | Collections | ❌ |
| Recurring/automated billing | "One click a month" | 🟡 (manual button) |
| Automated reminders (Telegram/SMS/portal) | Collection rate | ❌ |
| KHQR / PayWay ingestion + auto-match | Cambodian baseline | ✅ |
| Cash / bank / KHQR method per payment | Cash book reconciliation | 🟡 (one method per invoice) |
| Maintenance tickets with vendors and cost | Operations | ✅ |
| Maintenance cost → P&L | Real NOI | ✅ (with drift, see 4.4) |
| Tenant portal with balance and invoices | Fewer phone calls | ✅ |
| Staff roles scoped per module | Delegation | ✅ |
| Rent roll report | Owner review, lending, sale | ❌ |
| A/R aging report | Collections triage | ❌ |
| Occupancy trend over time | Pricing, marketing | ❌ |
| Property P&L / NOI statement | The owner's number | 🟡 (dashboard only) |
| Audit log of who changed what | Trust, staff disputes | ❌ (not deployed to Neon) |

RMS is strong where most local competitors are weak — sub-metering, invoice generation,
PayWay matching, tenant portal, staff scoping. It is weak exactly where money gets
disputed: the transaction record under the invoice.

---

## 4. Findings by severity

### 4.1 P0 — Invoices have no tenant; history re-attributes to the current occupant

**Today.** `invoices` links only `room_id` (no `tenant_id`). Every read resolves the tenant
by joining the *currently active* tenant on the room:

```sql
LEFT JOIN tenants t ON t.room_id = r.id AND LOWER(t.status) = 'active'
```

This appears in `app/api/invoices/route.ts`, `lib/dashboard/summary.ts` and the residents
list.

**Why it hurts.** After a tenant leaves and the next moves in, last year's invoices for that
room display the new tenant's name. Two consequences: the landlord cannot answer "what did
this person owe and pay over the last year", and a printed/receipted bill can be regenerated
showing the wrong person's name on it. It also makes arrears chaseable against the wrong
tenant.

**Should be.** `invoices.tenant_id` (and `lease_id`), snapshotted at generation, plus
`tenant_name`/`tenant_phone` on the invoice row so a bill is immutable even if the tenant
record changes.

---

### 4.2 P0 — No payment ledger; each recording overwrites the last

**Today.** `PATCH /api/invoices/[invoiceId]` computes a new aggregate and writes it back:
`paid_amount_usd`, `paid_amount_khr`, `balance_usd`, `paid_at`, `payment_method`
(`app/api/invoices/[invoiceId]/route.ts`).

**Why it hurts.**

- A $50 partial today and $50 next week leaves one row saying `paid = 100`, with `paid_at`
  reset to the second date. *When* money arrived — the thing a cash book is for — is gone.
- A mistyped payment is corrected by overwriting, not by posting a reversal. No audit trail,
  which matters the moment staff handle cash.
- `payment_method` is one value for the whole invoice, so a bill part-paid by KHQR and the
  rest in cash cannot be represented.
- KHR cash is only recorded as `round(usd * exchange_rate)`. A tenant paying exactly
  100,000 KHR is stored as $24.39 and back-computed; if the property exchange rate changes
  later, the historic KHR balance drifts.
- No daily collection report (what came in today, by method) and no receipt per payment.

**Should be.** A `payments` table (`invoice_id`, `tenancy_id`, `amount`, `currency`,
`method`, `received_at`, `received_by`, `reference`, `notes`, `voided_at`), with invoice
`balance` and `status` derived from `sum(payments)`. Payments become append-only; mistakes
are voided, not erased. The invoice keeps a cached balance for fast reads.

---

### 4.3 P0 — Move-out hard-deletes the tenant and the deposit

**Today.** `DELETE /api/residents/[tenantId]` sets the room to `vacant` and then issues
`DELETE FROM tenants WHERE id = ...`.

**Why it hurts.** This is the single most destructive operation in the product:

- Deposit: `deposit_usd` lives on the tenant row. Deleting the tenant deletes the record of
  money the landlord is holding for someone. There is nowhere to record "returned $60, kept
  $20 for a broken door".
- History: which room the person occupied, for how long, at what rent — gone. Occupancy
  history therefore cannot be reconstructed, which is why the dashboard has no occupancy
  trend.
- Disputes: after move-out there is no evidence the tenancy ever existed.

**Should be.** Never delete. `tenancies` with `status` (`active` / `ended`), `end_date`,
`move_out_reason`, plus a `deposits` record with `received / deductions[] / refunded`
and the move-out settlement printed as a statement. Deleting a person should be a separate,
explicit "erase personal data" action that keeps the financial history.

---

### 4.4 P0 — Arrears do not roll forward, so no tenant ever has "a balance"

**Today.** `invoices.previous_balance_usd` exists and is always `0.00` — nothing writes it.
Aging is per-invoice only.

**Why it hurts.** A landlord's real question is "who owes me money right now, and for how
long?" The schema cannot answer it without summing every invoice ever issued. There is no
30/60/90 aging view, so chasing arrears is manual and memory-based. This is the report every
property system puts on the front page.

**Should be.** A tenant balance derived from unpaid charges, plus an aging report bucketed
by days past due. `previous_balance_usd` should either be populated at generation or (better)
dropped in favour of the ledger.

---

### 4.5 P0 — No lease, so no proration, renewals, co-tenants or notice

**Today.** A tenant row *is* the tenancy: `room_id`, `start_date`, `lease_end`, `status`,
`deposit_usd`. `status` is a free string (`Active` / `Inactive` / `Moved Out`).

**Why it hurts.**

- **No proration.** `POST /api/invoices` charges full `price_usd` regardless of a move-in on
  the 25th. Every professional system prorates (actual days, 30-day month, or annual) and the
  choice is a property-level policy. Charging a full month for 6 days is a trust problem in
  week one.
- **One tenant per room.** Khmer boarding-house rooms are frequently shared; the model
  cannot represent a second occupant or split rent.
- **No room transfer.** Changing `room_id` rewrites the past.
- **No renewal pipeline.** `lease_end` exists but nothing surfaces expiring tenancies, and
  there is no retention metric.
- **No unique constraint.** Nothing stops two rows with `status = 'Active'` on the same room.

**Should be.** `tenancies` (room, primary tenant, co-tenants, start/end, rent, deposit,
billing day, status, notice date). Room occupancy derived from `tenancies where status='active'`,
with a partial unique index to enforce one active tenancy per room per bed.

---

### 4.6 P1 — Duplicate invoices are possible; the two generators disagree

**Today.** Two different invoice-number formats for the same room and month:

- `POST /api/invoices`: `INV-<YYYYMM>-<property8>-<room_number digits>`
- `POST /api/meters/invoice`: `INV-<YYYYMM>-<property8>-<roomId8 upper>`

There is `UNIQUE (invoice_number)` but **no `UNIQUE (room_id, month_year)`**.

**Why it hurts.** A room billed by the bulk generator, then re-billed from the meters screen,
produces **two live invoices for one month** — the tenant owes double, and the dashboard
double-counts billed and outstanding.

A second, quieter bug in the same expression: `room_number.replace(/\D/g, '')`. Rooms
`A1` and `A-1` both collapse to `1`; the second room's insert hits `ON CONFLICT
(invoice_number) DO NOTHING` and is **silently skipped** — that room is never billed, and the
API reports a smaller `count` with no warning.

**Should be.** One generator, one numbering scheme (a per-property sequence), and a real
`UNIQUE (room_id, month_year)` constraint so a duplicate is impossible at the database level.

---

### 4.7 P1 — Invoices have no due date, so "overdue" is a month-rollover flag

**Today.** `effectiveInvoiceStatus` (`lib/billing/invoice-status.ts`) marks an invoice
overdue when `month_year < currentMonth`. `properties.billing_day` exists but is never used
by the invoice.

**Why it hurts.** A bill issued on the 1st and unpaid on the 25th still displays **unpaid**,
never overdue. Nothing can compute days-late, so no grace period, no late fee, and no honest
collections queue. `billing_day` is dead configuration that implies a feature that does not
exist.

**Should be.** `due_date` stored on each invoice at generation (`billing_day` + offset),
`days_past_due` derived, and a late-fee policy at property level (flat or %, grace period,
cap, optionally daily) posted as its own ledger line — never folded into rent.

---

### 4.8 P1 — A bill cannot be explained line by line

**Today.** The invoice carries four fixed buckets: `room_rent_usd`, `electric_cost_khr`,
`water_cost_khr`, `garbage_cost_khr`. Any property-level fixed fee (parking, wifi, security)
is summed into a number and appended to the invoice **as text in `notes`**.

**Why it hurts.** The tenant sees a total with an unexplained amount in a note field; the
landlord cannot add a one-off (a replaced lock, a damage share, an agreed penalty) or a
discount without corrupting one of the four buckets; and a late fee has nowhere to live.
The boarding-house billing literature is unanimous on this: rent, each utility, and every
one-off belong on their own visible line, and a credit is a line too.

**Should be.** `invoice_lines` (invoice_id, type, description, quantity, unit_price,
amount, currency, sort). Totals become `sum(lines)`. The invoice table keeps cached totals
for reading.

---

### 4.9 P1 — Nothing runs on a schedule

**Today.** Invoicing is a button. There is no cron, no scheduler, no `notifications` table in
the live schema. Telegram exists only for PayWay payment alerts.

**Why it hurts.** "Generate bills for 24 rooms" is the flagship promise of every competitor
in this market (the direct Cambodian competitor leads with exactly that, plus bill-date push
notifications and weekly summaries of what is still due). A landlord with 30 rooms has to
remember to press a button and then remember who has not paid — which is precisely the
labour the software is meant to remove.

**Should be.** A scheduled job on `billing_day` that generates the month's invoices, plus a
reminder schedule (bill date, due date, weekly while outstanding) over Telegram — the channel
tenants here actually use.

---

### 4.10 P1 — Cross-tenant isolation is enforced by a repeated SQL fragment

**Today.** Neon has no row-level security. Every route calls `getCurrentLandlord(module)` and
then repeats:

```sql
WHERE (property_id = ${property.id}
   OR (${landlord.modules === null} AND landlord_id = ${landlordId}))
```

That clause is hand-copied across ~15 route handlers.

**Why it hurts.** One forgotten clause, or one query that filters by a client-supplied
`roomId` before the ownership check, is a cross-landlord data leak. The pattern is
correct today but fragile; `maintenance/[ticketId]` filters by `property_id` only, and
`payments/alerts` matches on amount, so matching logic deserves a second look too.

**Should be.** A single helper (`ownedRoom(id)`, `ownedInvoice(id)`) or Postgres RLS keyed on
`landlord_id`/`property_id` set per request, so isolation is structural rather than
copy-pasted. At minimum, a test that asserts every route rejects a foreign id.

---

### 4.11 P2 — Reporting stops at the current month

**Today.** The dashboard reports one month: billed, collected, outstanding, occupancy, net
cash flow, plus a six-month collection trend.

**Missing, and expected by owners:** rent roll (who is in each room, on what terms),
A/R aging (30/60/90), per-property P&L / NOI, occupancy trend (blocked by 4.3), collection
rate by month, maintenance response time, and turnover/retention. The KPI literature is
consistent: owners look at NOI, collection rate, delinquency by age, and physical vs economic
occupancy — and the gap between physical and economic occupancy is exactly what separates
"full" from "actually earning".

**Should be.** Reports derived from the ledger once 4.2 lands. Occupancy history needs the
tenancy table from 4.5; it cannot be backfilled from what exists today.

---

### 4.12 P2 — Assorted integrity and hygiene issues

- `meter_readings` has no `new >= old` constraint, no reading photo, no reader identity,
  no timestamp distinct from `recorded_at`. A meter that rolls over or is replaced breaks
  the arithmetic silently.
- Re-running bulk invoice generation is `ON CONFLICT (invoice_number) DO NOTHING`, so a
  corrected meter reading after billing does not update the invoice. The landlord must fix
  rooms one at a time.
- `utility_rates` is a **global singleton table with no `property_id`**, duplicating the rate
  columns on `properties`. Two sources of truth for money rates; the singleton leaks across
  tenants if ever written.
- A legacy `landlords` table with `password_hash` coexists with Neon Auth. Two identity
  systems, one of which stores passwords in the app database.
- `audit_logs` exists only as `supabase/migrations/0003_audit_logs.sql` and was never applied
  to Neon. Today no change is attributable to a person.
- Maintenance → expense posting exists and is well guarded (`isNowCompleted`, no double
  post), but the expense has no `maintenance_request_id`, so editing the actual cost after
  completion leaves the P&L stale with no way to trace or correct it.
- Rounding: `total_usd = round(total_khr / rate)` then `balance_khr = round(balance_usd * rate)`
  can disagree with the stored `total_khr` by a few hundred riel.

---

## 5. Target schema sketch

```sql
-- The missing spine
tenancies (
  id, property_id, room_id, bed_no,
  start_date, end_date, status, move_out_reason, notice_date,
  rent_usd, deposit_usd, billing_day, rent_due_day
)
tenancy_tenants (tenancy_id, tenant_id, role)        -- primary + co-tenants

charges (                                            -- replaces the 4 invoice buckets
  id, tenancy_id, invoice_id, type, description,
  quantity, unit_price, currency, amount, due_date
)
invoices (id, invoice_number, tenancy_id, tenant_id, room_id,
          month_year, due_date, status, total_usd, total_khr,
          paid_usd, balance_usd, issued_at, snapshot_name, snapshot_phone)

payments (                                           -- append-only
  id, invoice_id, tenancy_id, amount, currency, method,
  received_at, received_by, reference, notes, voided_at, void_reason
)
receipts (id, payment_id, number, issued_at, pdf_path)

deposits (id, tenancy_id, amount, currency, received_at, status)
deposit_entries (id, deposit_id, type, description, amount, occurred_at)

work_orders (…)            -- maintenance + technician_id + expense_id
meter_readings (…)         -- + photo_path, read_at, read_by, new >= old CHECK
notifications (id, property_id, tenancy_id, channel, template, sent_at, status)
audit_logs (…)             -- actor_id, table, row_id, action, before, after
```

Properties gain `proration_policy`, `grace_days`, `late_fee_type`, `late_fee_value`,
`late_fee_cap`.

---

## 6. Roadmap

Ordered by how much each step removes everyday landlord pain, not by how satisfying it is to
build.

| Phase | Contents | Effort | Payoff |
| --- | --- | --- | --- |
| **1. Money truth** | `payments` + receipts; invoice `tenant_id` snapshot; void instead of overwrite; `UNIQUE(room_id, month_year)`; single invoice generator; drop `utility_rates` singletons | M | Fixes double-billing, wrong-name invoices, and makes a cash book possible |
| **2. Tenancy** | `tenancies` + co-tenants; soft move-out; deposit lifecycle + move-out statement; move-in/move-out proration; one-active-tenancy constraint | M | Deposit disputes, occupancy history, retention |
| **3. Billing that explains itself** | `invoice_lines`; `due_date`; late fees; arrears roll-forward; A/R aging | M | Bills tenants accept; collections queue |
| **4. Automation** | Scheduled billing on `billing_day`; Telegram reminders (bill date / due / weekly overdue); notification log | S–M | Removes the monthly manual loop |
| **5. Owner reporting** | Rent roll, occupancy trend, NOI per property, collection rate by month, maintenance response time | S–M | Answers "is this building earning?" |
| **6. Hardening** | Ownership helper or RLS, audit log on Neon, retire legacy `landlords`, meter reading photos | S–M | Trust, staff accountability, fewer leaks |

Phases 1–2 are the ones a landlord feels within one billing cycle. Phase 4 is the most
visible "wow" per unit of effort.

---

## 7. What *not* to copy from US SaaS

Buildium / AppFolio / DoorLoop carry a lot of baggage that is irrelevant here and would make
the product feel foreign to a Khmer landlord:

- Tenant screening, credit checks, eviction reports, renter's insurance.
- Listing syndication, Zillow integration, online applications, e-signature flows.
- 1099 filing, CAM reconciliation, chart-of-accounts accounting, QuickBooks sync.
- Enforced accrual accounting and bank-feed reconciliation as a *prerequisite* to using the
  system.

What actually matters in this market, and where RMS already has a head start: KHQR/PayWay
matching, sub-metered electricity and water at a building rate, USD/KHR dual pricing, cash
collection with receipts, Telegram as the tenant channel, and a tokenised portal rather than
tenant accounts.

---

## 8. Sources

- Tenant ledger / rent roll / aging distinction, allocation of partial payments:
  <https://www.accounstone.com/blog/rent-roll-accounting>,
  <https://www.accounstone.com/blog/property-management-tenant-ledger-reconciliation>,
  <https://soft4spaces.com/blog/tenant-ledger-definition-example-reconciliation>,
  <https://www.scaalr.com/articles/rental-ledger-property-management>
- Deposits as a liability with a lifecycle, not income:
  <https://www.accounstone.com/blog/property-management-security-deposit-accounting>,
  <https://www.xero.com/uk/guides/property-management-accounting/>
- Proration policies (actual / 30-day / annual, property-level default):
  <https://support.propertyvista.com/hc/en-us/articles/17826271317907-Property-Vista-Pro-Rate-Setup>,
  <https://riooapp.com/blog/prorated-rent>,
  <https://help.rentvine.com/en/articles/16574255-tips-of-the-week-8>
- Late fees, grace periods, per-charge independence:
  <https://help.buildium.com/hc/s/article/Customize-Late-Fees>,
  <https://help.rentecdirect.com/article/584-late-fees>
- Boarding-house billing: proration, per-room utility division, one-off lines:
  <https://smapey.com/boarding-house/boarding-house-management-and-billing-system>
- Sub-metering and room-level electricity allocation:
  <https://powerlah.my/guides/sub-meter-malaysia/>
- Cambodian rental norms (deposit, EDC/PPWSA rates, ABA/QR payment, receipts):
  <https://phnompenhrental.com/guides/expat-lease-guide-cambodia/>,
  <https://kh.expatolog.com/en/daily-life/housing/deposits-and-charges>
- Direct local competitor feature set:
  <https://www.ehomekh.com/en>
- Owner KPIs (NOI, collection rate, delinquency aging, physical vs economic occupancy):
  <https://www.beemdata.com/articles/property-management-kpis>,
  <https://riooapp.com/blog/property-management-report-guide>,
  <https://docs.ontariolandlord.ca/features/financials/financial-reports>

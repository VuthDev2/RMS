# Landlord Workflow Design — Rooms & Tenants

How this system should behave when the person using it is a Cambodian
landlord managing real rooms with real people in them. Written from the
landlord's seat: daily jobs first, correctness of money always, scale
without heroics.

## The landlord's operating rhythm (what the UI is shaped around)

| When | Job | Where | Target effort |
|------|-----|-------|---------------|
| Move-in day | Check tenant into a vacant room, record deposit | Rooms card → Check-in | < 1 minute |
| Monthly | Read meters, generate bills, chase who hasn't paid | Meters page / Rooms 360° / cron billing day | one sitting |
| Any day | Record a cash/KHQR payment (partials allowed) | Finance → invoice → Record payment | < 30 s |
| Any day | Fix a tenant's phone/room/deposit | Residents → Edit | < 1 minute |
| ~30 days before lease end | Renew (same or higher rent, deposit top-up) | Residents → Renew Lease | < 1 minute |
| Move-out day | Final meter read → final invoice → deposit settlement → refund | Rooms card → Move-out, or Residents → Move Out | < 2 minutes |
| Any day | Tenant reports a repair | Portal QR → maintenance | zero landlord effort |

## Principles (each is already enforced in code — see "Where")

1. **One canonical path per action.** Check-out exists exactly once
   (`POST /api/residents/[id]/move-out` → `settleTenancy`). Rooms and
   Residents both lead there; nobody invents a second settlement.
2. **The tenancy is the contract; the tenant row is a person.**
   Rent, deposit and dates live on the tenancy/deposit ledger. Editing a
   person's phone number can never rewrite money history.
3. **Money is a ledger, never a column edit.** Payments, deposit entries
   and invoice totals are append-only; caches are rebuilt from the ledger
   (`recomputeInvoice`). A mistake becomes a new row with a reason.
4. **The server enforces ceilings; the UI mirrors the same arithmetic.**
   Deductions ≤ deposit-after-arrears, readings non-decreasing, one active
   tenant per room — enforced server-side (400/409), previewed identically
   in the UI so a valid-looking screen never fails on submit.
5. **Every money step is idempotent and safe to retry.** Meter save,
   invoice generation (upsert per room-month) and settlement re-runs do
   not duplicate charges; a failed step leaves saved work in place.
6. **Derived status beats stored status.** Occupied/vacant and
   paid/partial are computed from active tenancy + ledger balances, so
   they cannot drift from reality. Stored columns are kept in sync for
   reporting, never trusted for decisions.
7. **Cambodia-first.** USD rent + KHR utilities, EDC/PPWSA tariff modes,
   Khmer-first UI, KHQR door portal, deposit sized to term (1 mo/6 mo,
   2 mo/12 mo, 3-month draft cap) — advisory, never silently auto-charged.

## Canonical flows

### Check-in — `POST /api/residents`
Room must belong to the landlord and have no active tenancy (409).
Creates tenant + tenancy (rent SNAPSHOT from the room price that day) +
deposit ledger (`received` entry) + room → occupied, in one request.
Repricing the room later never re-bills a sitting tenant.

### Monthly cycle
1. Landlord (or tenant photo, later) reads meters → `POST /api/meters`
   (ownership-checked, non-decreasing, upsert per room-month).
2. Billing day cron — or Finance "Generate" — calls the ONE generator
   (`generateMonthlyInvoices`): rent from the tenancy snapshot, move-in
   month prorated, utilities flat or EDC/PPWSA tiers, fixed fees from
   settings. Regeneration updates charges, preserves payments/late fees.
3. Payments land as ledger rows; invoice paid/balance/status recomputed.
4. Landlord Telegram digest (cron) + manual Telegram invoice copy/share
   per room. Tenant-automated pre/post-due reminders are Phase C (below).

### Transfer / edit — `PUT /api/residents/[id]`
- Destination room must be tenant-free (active tenant or active tenancy
  → 409). Tenancy moves with the person; rent re-snapshots to the new
  room; old room → vacant, new room → occupied (stored columns synced).
- `depositUsd` edits write ONE reconciling ledger entry via
  `adjustDepositLedger` (top-up = `received`, reduction = `adjustment`)
  so the tenant column, tenancy snapshot and ledger agree to the cent.
- `status: "Moved Out"` is rejected here (400): checkout must go through
  settlement, never a status flip.

### Renewal — `POST /api/residents/[id]/renew` (renew in place)
Same tenancy continues — history, arrears and deposit stay attached.
New `leaseEnd` (validated ≥ ~28 days out), optional new rent snapshot
(applies from the next bill; past invoices untouched), optional target
deposit (one reconciling ledger entry). Residents list surfaces
`expiring_soon` (≤30 d) / `expired` badges from the existing lease
helpers; the Renew dialog sends landlord to this endpoint.

### Move-out (one path, both screens)
1. Final meter readings (dial numbers) saved for the move-out month.
2. That month's invoice (re)generated — final usage billed, cleanly.
3. `settleTenancy` consumes the deposit in fixed order:
   arrears (oldest first, includes the final invoice) → itemised
   deductions (rejected if they exceed what arrears left) → unused-rent
   credit when the month was prepaid → refund. Every step is a
   `deposit_entries` row; the statement is printable (`printStatement`
   on Residents, shown in-modal on Rooms). Tenancy ends, room frees,
   tenant marked Moved Out — nothing is deleted.

Preview = reality: `GET .../settlement?moveOutDate=` computes the same
cent values the final settlement will write.

## Scalability (what changes when the building doubles)

- List queries are property-scoped single joins with derived status;
  migration 009 adds the missing indexes (tenants by property/status
  and active-room, invoices by property/month, meter readings by
  room/month, rooms by property/floor/room). **Run it**:
  `npm run migrate:workflow` (additive, idempotent; chained in
  `npm run migrate`). The one-active-tenancy-per-room partial UNIQUE
  index already exists (migration 005) and backstops every guard.
- Pagination trigger: residents list already paginates (8/page). Rooms
  and invoices fetch a month/property at a time — fine to ~500 rooms;
  paginate/server-filter when a property passes that.
- Generation is O(occupied rooms) upserts; safe to re-run daily.

## Reliability rules for money

- Never edit a total: void (with reason) or add a compensating row.
- Never trust a client total: meters/invoice endpoints validate ranges
  and ownership; the generator recomputes from readings + settings.
- Settlement refuses over-deduction BEFORE writing any payment rows.
- Double check-in / double move-out: blocked by the active-tenancy
  checks and the DB unique index; settlement returns 409 when closed.

## Deferred phases (deliberately not in this pass)

| Phase | What | Trigger to build it |
|-------|------|---------------------|
| B | `invoice_lines` (rent/electric/water/fees as rows) + credits/write-offs | First dispute over what's inside a total |
| C | Tenant Telegram reminders (due−3d, due+2d, due+7d) + lease-expiry nudges | **2026 data strengthens: Telegram ~10M users; 2026 is a tenant-tight year (consumption −1.2%) — build next** |
| D | Move-in/out inspection checklists + photos, meter photos/rollover | First deposit dispute without evidence |
| E | Rent roll / NOI / collection-rate / days-vacant metrics | Landlord asks "what is the building worth?" |
| F | Server-generated Bakong KHQR via ABA PayWay API | PayWay matching pain becomes weekly |

## Acceptance criteria (this pass) — verified

- [x] Rooms move-out records final readings + final invoice + deductions
      through the canonical settlement; statement shown in-modal.
- [x] Settlement preview accepts `moveOutDate`; UI deduction ceiling is
      deposit-after-arrears (same number the server enforces).
- [x] Transfer into an occupied room → 409; room statuses synced.
- [x] Deposit edit writes a reconciling ledger entry
      (`depositAdjustment` pure helper + `adjustDepositLedger`).
- [x] PUT cannot set `Moved Out` (400 → use settlement).
- [x] Renewal endpoint renews in place (date + optional rent/deposit);
      expiring/expired badges + Renew dialog in Residents UI.
- [x] Migration 009 written + scripted (NOT run against live Neon).
- [x] `npm run typecheck`, `npm run lint`, `npm test` — 46/46 tests
      pass (incl. 10 new landlord-workflow tests). No browser QA run;
      check the two modals visually after deploy.

## Not yet verified / needs the landlord's decision

- Run `npm run migrate:workflow` (and `migrate:tariffs` from the earlier
  pass if not yet run) against Neon.
- Legacy tenants with no tenancy row (pre-005) still move out via the
  DELETE fallback with no settlement — backfill or accept?
- The Residents "Edit Details" form (`ResidentFormContent`) still
  collects no lease end / deposit and lists occupied rooms as
  selectable — server now rejects bad transfers, but the form should
  follow (filter to vacant + add fields) in a small UI pass.

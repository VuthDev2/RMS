-- =============================================================================
-- 004_payments_ledger.sql
--
-- Phase 1 of docs/rental-system-review.md:
--   1. Payments become append-only rows instead of columns overwritten on the
--      invoice, with a numbered receipt for every payment.
--   2. Invoices snapshot the tenant they were issued to, so a bill keeps the
--      right name after that tenant moves out.
--   3. One invoice per room per billing month, enforced by the database.
--   4. Due dates and a property-level late-fee policy, so "overdue" and arrears
--      aging can be derived instead of guessed from the month rollover.
--
-- Safe to run more than once.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Invoice tenant snapshot + due date + late fee
-- ---------------------------------------------------------------------------
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS tenant_id    UUID REFERENCES tenants(id) ON DELETE SET NULL;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS tenant_name  VARCHAR(255);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS tenant_phone VARCHAR(50);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS due_date     DATE;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS late_fee_usd NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS late_fee_applied_at TIMESTAMPTZ;

-- Snapshot whoever occupied the room when the invoice was issued. This is the
-- best available source for historical rows: the tenant is not recorded on the
-- invoice beforehand.
UPDATE invoices i
SET
  tenant_id    = t.id,
  tenant_name  = t.full_name,
  tenant_phone = t.phone
FROM tenants t
WHERE t.room_id = i.room_id
  AND LOWER(t.status) = 'active'
  AND i.tenant_name IS NULL;

UPDATE invoices
SET tenant_name = 'No tenant on record'
WHERE tenant_name IS NULL;

-- Due date follows the property's billing day, which until now was configured
-- but never used.
UPDATE invoices i
SET due_date = (
  date_trunc('month', to_date(i.month_year, 'YYYY-MM'))
  + make_interval(days => GREATEST(0, LEAST(27, COALESCE(p.billing_day, 1) - 1)))
)::date
FROM properties p
WHERE p.id = i.property_id
  AND i.due_date IS NULL;

-- ---------------------------------------------------------------------------
-- 2. Late-fee policy per property
-- ---------------------------------------------------------------------------
ALTER TABLE properties ADD COLUMN IF NOT EXISTS grace_days       INTEGER NOT NULL DEFAULT 0;
ALTER TABLE properties ADD COLUMN IF NOT EXISTS late_fee_type    VARCHAR(16) NOT NULL DEFAULT 'none';
ALTER TABLE properties ADD COLUMN IF NOT EXISTS late_fee_value   NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE properties ADD COLUMN IF NOT EXISTS late_fee_cap_usd NUMERIC(10, 2);

-- ---------------------------------------------------------------------------
-- 3. Payments ledger
-- ---------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS receipt_number_seq;

CREATE TABLE IF NOT EXISTS payments (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id     UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  property_id    UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  receipt_number VARCHAR(32) NOT NULL UNIQUE
                 DEFAULT ('RCT-' || to_char(now(), 'YYYYMM') || '-' ||
                          lpad(nextval('receipt_number_seq')::text, 5, '0')),
  amount_usd     NUMERIC(10, 2) NOT NULL CHECK (amount_usd > 0),
  amount_khr     NUMERIC(12, 2) NOT NULL DEFAULT 0,
  -- The currency the tenant actually handed over; amounts are stored in both
  -- so a KHR cash payment is never re-derived from a later exchange rate.
  currency       VARCHAR(3) NOT NULL DEFAULT 'USD',
  method         VARCHAR(32) NOT NULL DEFAULT 'cash',
  received_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  received_by    TEXT,
  reference      VARCHAR(128),
  notes          TEXT,
  -- manual | payway | backfill
  source         VARCHAR(16) NOT NULL DEFAULT 'manual',
  voided_at      TIMESTAMPTZ,
  void_reason    TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_invoice_active
  ON payments(invoice_id) WHERE voided_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_payments_property_received
  ON payments(property_id, received_at DESC);
-- A PayWay transaction reference may only settle once.
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_reference_unique
  ON payments(property_id, reference)
  WHERE reference IS NOT NULL AND voided_at IS NULL;

-- Backfill: every invoice that already records money received becomes one
-- ledger entry, so the ledger and the existing balances agree from day one.
INSERT INTO payments (
  invoice_id, property_id, amount_usd, amount_khr, currency, method,
  received_at, source, notes
)
SELECT
  i.id,
  i.property_id,
  i.paid_amount_usd,
  COALESCE(i.paid_amount_khr, 0),
  'USD',
  COALESCE(NULLIF(i.payment_method, 'Pending'), 'Unspecified'),
  COALESCE(i.paid_at, i.created_at, now()),
  'backfill',
  'Migrated from the invoice paid amount'
FROM invoices i
WHERE COALESCE(i.paid_amount_usd, 0) > 0
  AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.invoice_id = i.id);

-- ---------------------------------------------------------------------------
-- 4. One invoice per room per billing month
-- ---------------------------------------------------------------------------
-- No duplicates exist today; this makes the duplicate-invoice bug impossible.
CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_room_month
  ON invoices(room_id, month_year);

CREATE INDEX IF NOT EXISTS idx_invoices_due_date_open
  ON invoices(due_date) WHERE COALESCE(balance_usd, 0) > 0;

-- =============================================================================
-- 005_tenancies_deposits.sql
--
-- Phase 2 of docs/rental-system-review.md:
--   1. A tenancy is a contract, not a tenant row. It has a start, an end, a
--      rent, and one or more people on it (co-tenants).
--   2. Moving out ends a tenancy. Nothing is deleted, so the room's history and
--      the deposit survive.
--   3. A deposit is a liability with a lifecycle: received, deducted from,
--      applied to arrears, refunded.
--
-- Safe to run more than once.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Tenancies
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tenancies (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id      UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  room_id          UUID NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  -- The person who signed; co-tenants live in tenancy_tenants.
  tenant_id        UUID REFERENCES tenants(id) ON DELETE SET NULL,
  start_date       DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date         DATE,
  status           VARCHAR(16) NOT NULL DEFAULT 'active',
  move_out_reason  TEXT,
  notice_date      DATE,
  rent_usd         NUMERIC(10, 2) NOT NULL DEFAULT 0,
  deposit_usd      NUMERIC(10, 2) NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One live tenancy per room. A room can be re-let after the previous one ends.
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenancies_one_active_per_room
  ON tenancies(room_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_tenancies_property_status
  ON tenancies(property_id, status);
CREATE INDEX IF NOT EXISTS idx_tenancies_tenant
  ON tenancies(tenant_id);

CREATE TABLE IF NOT EXISTS tenancy_tenants (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenancy_id  UUID NOT NULL REFERENCES tenancies(id) ON DELETE CASCADE,
  tenant_id   UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  role        VARCHAR(16) NOT NULL DEFAULT 'co-tenant',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenancy_id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_tenancy_tenants_tenant ON tenancy_tenants(tenant_id);

-- ---------------------------------------------------------------------------
-- 2. Deposits
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS deposits (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenancy_id   UUID NOT NULL REFERENCES tenancies(id) ON DELETE CASCADE,
  property_id  UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  amount_usd   NUMERIC(10, 2) NOT NULL DEFAULT 0,
  currency     VARCHAR(3) NOT NULL DEFAULT 'USD',
  received_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- held | settled
  status       VARCHAR(16) NOT NULL DEFAULT 'held',
  settled_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deposits_tenancy ON deposits(tenancy_id);

CREATE TABLE IF NOT EXISTS deposit_entries (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deposit_id   UUID NOT NULL REFERENCES deposits(id) ON DELETE CASCADE,
  -- received | deduction | applied_to_balance | refund
  type         VARCHAR(24) NOT NULL,
  description  TEXT,
  amount_usd   NUMERIC(10, 2) NOT NULL,
  occurred_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deposit_entries_deposit ON deposit_entries(deposit_id);

-- ---------------------------------------------------------------------------
-- 3. Link invoices to the tenancy they were billed to
-- ---------------------------------------------------------------------------
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS tenancy_id UUID REFERENCES tenancies(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_invoices_tenancy ON invoices(tenancy_id);

-- ---------------------------------------------------------------------------
-- 4. Backfill: every active tenant with a room becomes a tenancy
-- ---------------------------------------------------------------------------
INSERT INTO tenancies (property_id, room_id, tenant_id, start_date, status, rent_usd, deposit_usd)
SELECT
  t.property_id,
  t.room_id,
  t.id,
  COALESCE(t.start_date, CURRENT_DATE),
  'active',
  COALESCE(r.price_usd, 0),
  COALESCE(t.deposit_usd, 0)
FROM tenants t
JOIN rooms r ON r.id = t.room_id
WHERE t.room_id IS NOT NULL
  AND LOWER(COALESCE(t.status, 'active')) = 'active'
  AND t.property_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM tenancies x WHERE x.room_id = t.room_id AND x.status = 'active'
  );

INSERT INTO tenancy_tenants (tenancy_id, tenant_id, role)
SELECT x.id, x.tenant_id, 'primary'
FROM tenancies x
WHERE x.tenant_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM tenancy_tenants tt WHERE tt.tenancy_id = x.id AND tt.tenant_id = x.tenant_id
  );

-- Deposits already recorded on the tenant become a held deposit with its receipt.
INSERT INTO deposits (tenancy_id, property_id, amount_usd, received_at, status)
SELECT x.id, x.property_id, x.deposit_usd, COALESCE(x.start_date::timestamptz, now()), 'held'
FROM tenancies x
WHERE x.deposit_usd > 0
  AND NOT EXISTS (SELECT 1 FROM deposits d WHERE d.tenancy_id = x.id);

INSERT INTO deposit_entries (deposit_id, type, description, amount_usd, occurred_at)
SELECT d.id, 'received', 'Deposit recorded at move-in', d.amount_usd, d.received_at
FROM deposits d
WHERE NOT EXISTS (SELECT 1 FROM deposit_entries e WHERE e.deposit_id = d.id);

-- Existing invoices belong to the room's live tenancy (the best available
-- attribution for historical rows).
UPDATE invoices i
SET tenancy_id = x.id
FROM tenancies x
WHERE x.room_id = i.room_id
  AND x.status = 'active'
  AND i.tenancy_id IS NULL;

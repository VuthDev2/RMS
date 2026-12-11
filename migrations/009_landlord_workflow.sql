-- =============================================================================
-- 009_landlord_workflow.sql
--
-- Scalability indexes for the room/tenant list and billing queries, from
-- docs/landlord-workflow-design.md. Additive and idempotent — no data change.
--
-- Already in place (005): the partial UNIQUE index idx_tenancies_one_active_
-- per_room (one live tenancy per room) is the database backstop behind the
-- check-in/transfer guards. This migration only adds the read-path indexes
-- those list queries were missing, so a few-hundred-room building stays fast
-- without a query rewrite. Run with: npm run migrate:workflow
-- =============================================================================

-- Residents list: tenants of one property, filtered by status.
CREATE INDEX IF NOT EXISTS idx_tenants_property_status
  ON tenants(property_id, status);

-- Occupancy derivation (rooms list joins active tenant per room) and the
-- transfer/check-in guards probe tenants by room + active status. The
-- expression matches the queries' LOWER(COALESCE(status,'active')) exactly.
CREATE INDEX IF NOT EXISTS idx_tenants_room_active
  ON tenants(room_id) WHERE LOWER(COALESCE(status, 'active')) = 'active';

-- Invoices list: one property, one month, open-first reporting.
CREATE INDEX IF NOT EXISTS idx_invoices_property_month
  ON invoices(property_id, month_year);

-- Meter readings are probed by (room, month) on every list/invoice view.
-- The upsert conflict target is (room_id, month_year); index supports the
-- joins even where no unique constraint exists on older databases.
CREATE INDEX IF NOT EXISTS idx_meter_readings_room_month
  ON meter_readings(room_id, month_year);

-- Rooms list: one property ordered by floor/room.
CREATE INDEX IF NOT EXISTS idx_rooms_property_floor_room
  ON rooms(property_id, floor, room_number);

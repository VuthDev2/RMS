-- =============================================================================
-- 008_tariff_modes.sql
--
-- Optional official-tariff pass-through. Most Phnom Penh room landlords bill
-- tenants a disclosed flat markup (~1,000 KHR/kWh), but some pass the real
-- EDC / PPWSA schedule through unchanged. 'flat' stays the default so existing
-- buildings are unaffected; only buildings that opt in switch.
--
-- Safe to run more than once.
-- =============================================================================

ALTER TABLE properties ADD COLUMN IF NOT EXISTS electric_tariff_mode VARCHAR(16) NOT NULL DEFAULT 'flat';
ALTER TABLE properties ADD COLUMN IF NOT EXISTS water_tariff_mode VARCHAR(16) NOT NULL DEFAULT 'flat';

COMMENT ON COLUMN properties.electric_tariff_mode IS 'flat | edc_tiered (EAC residential blocks)';
COMMENT ON COLUMN properties.water_tariff_mode IS 'flat | ppwsa_tiered (PPWSA domestic blocks)';

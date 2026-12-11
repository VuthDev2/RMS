-- =============================================================================
-- 010_invoice_lines.sql
--
-- Phase B: line-level invoice audit trail.
-- Charges, credits, adjustments, write-offs and late fees are independent rows.
-- The invoice totals remain cached, rebuilt from the line ledger.
-- =============================================================================

CREATE TABLE IF NOT EXISTS invoice_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  kind VARCHAR(24) NOT NULL,
  description TEXT,
  amount_usd NUMERIC(12, 2) NOT NULL,
  amount_khr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  source VARCHAR(16) NOT NULL DEFAULT 'manual',
  source_key VARCHAR(64),
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT invoice_lines_kind_check CHECK (
    kind IN ('rent', 'electric', 'water', 'garbage', 'fixed_fee',
             'late_fee', 'credit', 'adjustment', 'write_off')
  )
);

CREATE INDEX IF NOT EXISTS idx_invoice_lines_invoice
  ON invoice_lines(invoice_id, created_at);
CREATE INDEX IF NOT EXISTS idx_invoice_lines_property
  ON invoice_lines(property_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_invoice_lines_generated_key
  ON invoice_lines(invoice_id, source_key)
  WHERE source = 'generated' AND source_key IS NOT NULL;

-- Backfill existing invoices once. Aggregate columns become rent/electric/
-- water/garbage/late-fee lines; fixed fees already embedded in notes cannot
-- be parsed safely and remain visible as notes until regenerated.
INSERT INTO invoice_lines (
  invoice_id, property_id, kind, description, amount_usd, amount_khr, source
)
SELECT i.id, i.property_id, 'rent', 'Monthly rent',
       COALESCE(i.room_rent_usd, 0),
       ROUND(COALESCE(i.room_rent_usd, 0) * COALESCE(p.exchange_rate, 4100)),
       'backfill'
FROM invoices i
JOIN properties p ON p.id = i.property_id
WHERE COALESCE(i.room_rent_usd, 0) <> 0
  AND NOT EXISTS (
    SELECT 1 FROM invoice_lines l
    WHERE l.invoice_id = i.id AND l.kind = 'rent' AND l.source = 'backfill'
  );

INSERT INTO invoice_lines (
  invoice_id, property_id, kind, description, amount_usd, amount_khr, source
)
SELECT i.id, i.property_id, 'electric', 'Electricity',
       ROUND(COALESCE(i.electric_cost_khr, 0) / COALESCE(p.exchange_rate, 4100), 2),
       COALESCE(i.electric_cost_khr, 0), 'backfill'
FROM invoices i
JOIN properties p ON p.id = i.property_id
WHERE COALESCE(i.electric_cost_khr, 0) <> 0
  AND NOT EXISTS (
    SELECT 1 FROM invoice_lines l
    WHERE l.invoice_id = i.id AND l.kind = 'electric' AND l.source = 'backfill'
  );

INSERT INTO invoice_lines (
  invoice_id, property_id, kind, description, amount_usd, amount_khr, source
)
SELECT i.id, i.property_id, 'water', 'Water',
       ROUND(COALESCE(i.water_cost_khr, 0) / COALESCE(p.exchange_rate, 4100), 2),
       COALESCE(i.water_cost_khr, 0), 'backfill'
FROM invoices i
JOIN properties p ON p.id = i.property_id
WHERE COALESCE(i.water_cost_khr, 0) <> 0
  AND NOT EXISTS (
    SELECT 1 FROM invoice_lines l
    WHERE l.invoice_id = i.id AND l.kind = 'water' AND l.source = 'backfill'
  );

INSERT INTO invoice_lines (
  invoice_id, property_id, kind, description, amount_usd, amount_khr, source
)
SELECT i.id, i.property_id, 'garbage', 'Garbage',
       ROUND(COALESCE(i.garbage_cost_khr, 0) / COALESCE(p.exchange_rate, 4100), 2),
       COALESCE(i.garbage_cost_khr, 0), 'backfill'
FROM invoices i
JOIN properties p ON p.id = i.property_id
WHERE COALESCE(i.garbage_cost_khr, 0) <> 0
  AND NOT EXISTS (
    SELECT 1 FROM invoice_lines l
    WHERE l.invoice_id = i.id AND l.kind = 'garbage' AND l.source = 'backfill'
  );

INSERT INTO invoice_lines (
  invoice_id, property_id, kind, description, amount_usd, amount_khr, source
)
SELECT i.id, i.property_id, 'late_fee', 'Late fee',
       COALESCE(i.late_fee_usd, 0),
       ROUND(COALESCE(i.late_fee_usd, 0) * COALESCE(p.exchange_rate, 4100)),
       'backfill'
FROM invoices i
JOIN properties p ON p.id = i.property_id
WHERE COALESCE(i.late_fee_usd, 0) <> 0
  AND NOT EXISTS (
    SELECT 1 FROM invoice_lines l
    WHERE l.invoice_id = i.id AND l.kind = 'late_fee' AND l.source = 'backfill'
  );

-- Preserve the residual of older invoices whose fixed fees were flattened into
-- notes or totals. This avoids losing money during line-ledger backfill.
INSERT INTO invoice_lines (
  invoice_id, property_id, kind, description, amount_usd, amount_khr, source
)
SELECT
  i.id,
  i.property_id,
  'fixed_fee',
  'Fixed fees / legacy residual',
  residual_usd,
  ROUND(residual_usd * COALESCE(p.exchange_rate, 4100)),
  'backfill'
FROM (
  SELECT
    i.id,
    i.property_id,
    ROUND(
      COALESCE(i.total_usd, 0)
      - COALESCE(i.room_rent_usd, 0)
      - ROUND(COALESCE(i.electric_cost_khr, 0) / COALESCE(p.exchange_rate, 4100), 2)
      - ROUND(COALESCE(i.water_cost_khr, 0) / COALESCE(p.exchange_rate, 4100), 2)
      - ROUND(COALESCE(i.garbage_cost_khr, 0) / COALESCE(p.exchange_rate, 4100), 2)
      - COALESCE(i.late_fee_usd, 0),
      2
    ) AS residual_usd
  FROM invoices i
  JOIN properties p ON p.id = i.property_id
) s
JOIN properties p ON p.id = s.property_id
JOIN invoices i ON i.id = s.id
WHERE s.residual_usd <> 0
  AND NOT EXISTS (
    SELECT 1 FROM invoice_lines l
    WHERE l.invoice_id = s.id
      AND l.kind = 'fixed_fee'
      AND l.source = 'backfill'
  );

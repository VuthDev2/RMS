-- =============================================================================
-- 006_reminder_log.sql
--
-- Automation needs to be idempotent: a scheduler that runs twice, or a retried
-- cron invocation, must not message the landlord twice in one day. One row per
-- property per kind per day, claimed before the message is sent.
--
-- Safe to run more than once.
-- =============================================================================

CREATE TABLE IF NOT EXISTS reminder_log (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id    UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  -- daily_digest | billing_generated
  kind           VARCHAR(24) NOT NULL,
  sent_on        DATE NOT NULL DEFAULT CURRENT_DATE,
  invoice_count  INTEGER NOT NULL DEFAULT 0,
  amount_usd     NUMERIC(10, 2) NOT NULL DEFAULT 0,
  ok             BOOLEAN NOT NULL DEFAULT true,
  error          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (property_id, kind, sent_on)
);

CREATE INDEX IF NOT EXISTS idx_reminder_log_property_day
  ON reminder_log(property_id, sent_on DESC);

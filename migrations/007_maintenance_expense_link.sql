-- =============================================================================
-- 007_maintenance_expense_link.sql
--
-- A completed maintenance ticket posts an expense row. Without a link back to
-- the ticket, editing the ticket's actual cost later left the expense at its
-- original amount, so reports drifted from the ticket history.
--
-- The FK lets the ticket route update (or create) exactly that expense row. A
-- unique index keeps a ticket from posting two expense rows.
--
-- Safe to run more than once.
-- =============================================================================

ALTER TABLE expenses
  ADD COLUMN IF NOT EXISTS maintenance_request_id UUID
    REFERENCES maintenance_requests(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_expenses_maintenance_request
  ON expenses(maintenance_request_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_alerts_property_transaction
  ON payment_alerts(property_id, transaction_ref)
  WHERE transaction_ref IS NOT NULL;

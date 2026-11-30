ALTER TABLE maintenance_requests
  ADD COLUMN IF NOT EXISTS technician_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS technician_phone VARCHAR(50),
  ADD COLUMN IF NOT EXISTS scheduled_time VARCHAR(100);

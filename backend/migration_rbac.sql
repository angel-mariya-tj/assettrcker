-- ═══════════════════════════════════════════════════════════════════════════════
-- RBAC Migration for Assentra Asset Management
-- Run this AFTER the original schema.sql has been applied.
-- ═══════════════════════════════════════════════════════════════════════════════

-- 1. Add new columns to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS department_id INT REFERENCES HOSPITAL_DEPARTMENT(department_id);
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_by INT REFERENCES users(user_id);
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

-- 2. Create notifications table
CREATE TABLE IF NOT EXISTS notifications (
  notification_id SERIAL PRIMARY KEY,
  type            VARCHAR(50) NOT NULL,            -- 'asset_missing', 'asset_destroyed', 'maintenance_needed', 'maintenance_overdue', 'request_approved', 'request_rejected'
  title           VARCHAR(255) NOT NULL,
  message         TEXT,
  asset_id        INT REFERENCES ASSET(asset_id),
  department      VARCHAR(150),
  created_by      INT REFERENCES users(user_id),
  target_role     VARCHAR(30),                     -- 'admin', 'manager', 'staff' or NULL for all
  is_read         BOOLEAN DEFAULT false,
  read_by         INT[],                           -- array of user_ids who have read this
  tenant_id       VARCHAR(50) DEFAULT 'default',
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notification_type      ON notifications(type);
CREATE INDEX IF NOT EXISTS idx_notification_dept      ON notifications(department);
CREATE INDEX IF NOT EXISTS idx_notification_created   ON notifications(created_at DESC);

-- 3. Create maintenance_requests table
CREATE TABLE IF NOT EXISTS maintenance_requests (
  request_id    SERIAL PRIMARY KEY,
  asset_id      INT REFERENCES ASSET(asset_id),
  requested_by  INT REFERENCES users(user_id),
  description   TEXT NOT NULL,
  urgency       VARCHAR(20) DEFAULT 'medium',      -- 'low', 'medium', 'high', 'critical'
  status        VARCHAR(20) DEFAULT 'pending',     -- 'pending', 'approved', 'rejected', 'scheduled'
  approved_by   INT REFERENCES users(user_id),
  reject_reason TEXT,
  schedule_id   INT REFERENCES MAINTENANCE_SCHEDULE(schedule_id),
  tenant_id     VARCHAR(50) DEFAULT 'default',
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_maint_req_status    ON maintenance_requests(status);
CREATE INDEX IF NOT EXISTS idx_maint_req_asset     ON maintenance_requests(asset_id);
CREATE INDEX IF NOT EXISTS idx_maint_req_requester ON maintenance_requests(requested_by);

-- 4. Ensure admin seed user exists with correct password
-- Password: admin123 (bcrypt hash)
UPDATE users SET role = 'admin', is_active = true, department_id = NULL
WHERE email = 'admin@hospital.com';

-- If admin doesn't exist yet, insert
INSERT INTO users (name, email, password, role, is_active, department_id)
VALUES ('Admin User', 'admin@hospital.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.', 'admin', true, NULL)
ON CONFLICT (email) DO NOTHING;

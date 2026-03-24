CREATE TABLE IF NOT EXISTS users (
  user_id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(30) DEFAULT 'viewer',
  tenant_id VARCHAR(50) DEFAULT 'default',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ASSET_CATEGORY (
  category_id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  tenant_id VARCHAR(50) DEFAULT 'default'
);

CREATE TABLE IF NOT EXISTS ASSET_SUBCATEGORY (
  subcategory_id SERIAL PRIMARY KEY,
  category_id INT REFERENCES ASSET_CATEGORY(category_id),
  name VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS HOSPITAL_DEPARTMENT (
  department_id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  tenant_id VARCHAR(50) DEFAULT 'default'
);

CREATE TABLE IF NOT EXISTS HOSPITAL_ROOM (
  room_id   SERIAL PRIMARY KEY,
  name      VARCHAR(150) NOT NULL,
  type      VARCHAR(100),
  floor     VARCHAR(50),
  department VARCHAR(150),
  tenant_id VARCHAR(50) DEFAULT 'default'
);

CREATE TABLE IF NOT EXISTS ASSET (
  asset_id SERIAL PRIMARY KEY,
  asset_code VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(150),
  category_id INT REFERENCES ASSET_CATEGORY(category_id),
  subcategory_id INT REFERENCES ASSET_SUBCATEGORY(subcategory_id),
  department VARCHAR(150),
  purchase_date DATE,
  purchase_cost NUMERIC,
  purchase_price NUMERIC,
  vendor VARCHAR(150),
  vendor_contact VARCHAR(150),
  warranty_expiry DATE,
  status VARCHAR(30) DEFAULT 'active',
  location VARCHAR(150),
  image_url TEXT,
  notes TEXT,
  tenant_id VARCHAR(50) DEFAULT 'default',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Drop old assignment table if migrating; otherwise CREATE IF NOT EXISTS won't apply new columns.
-- For fresh installs this is fine. For migrations, run the ALTER statements below.
CREATE TABLE IF NOT EXISTS ASSET_ASSIGNMENT (
  assignment_id   SERIAL PRIMARY KEY,
  asset_id        INT REFERENCES ASSET(asset_id),
  room_or_ward    VARCHAR(150) NOT NULL,
  assignment_type VARCHAR(20)  NOT NULL DEFAULT 'fresh',  -- 'fresh' | 'reassignment'
  assigned_on     DATE NOT NULL,
  returned_on     DATE,                                    -- date asset left this room
  notes           TEXT,
  assigned_by     INT REFERENCES users(user_id),
  tenant_id       VARCHAR(50) DEFAULT 'default'
);

-- If you are MIGRATING an existing DB (not fresh install), run these instead:
-- ALTER TABLE ASSET_ASSIGNMENT RENAME COLUMN assigned_to TO room_or_ward;
-- ALTER TABLE ASSET_ASSIGNMENT ADD COLUMN IF NOT EXISTS assignment_type VARCHAR(20) NOT NULL DEFAULT 'fresh';
-- ALTER TABLE ASSET_ASSIGNMENT ADD COLUMN IF NOT EXISTS notes TEXT;
-- ALTER TABLE ASSET_ASSIGNMENT ADD COLUMN IF NOT EXISTS assigned_by INT REFERENCES users(user_id);

CREATE TABLE IF NOT EXISTS MAINTENANCE_SCHEDULE (
  schedule_id SERIAL PRIMARY KEY,
  asset_id INT REFERENCES ASSET(asset_id),
  maintenance_type VARCHAR(100),
  frequency_days INT,
  next_due_date DATE,
  tenant_id VARCHAR(50) DEFAULT 'default'
);

CREATE TABLE IF NOT EXISTS MAINTENANCE_LOG (
  log_id SERIAL PRIMARY KEY,
  asset_id INT REFERENCES ASSET(asset_id),
  performed_on DATE NOT NULL,
  description TEXT,
  cost NUMERIC,
  performed_by VARCHAR(150),
  tenant_id VARCHAR(50) DEFAULT 'default'
);

CREATE TABLE IF NOT EXISTS ASSET_AUDIT_LOG (
  audit_id SERIAL PRIMARY KEY,
  asset_id INT,
  action VARCHAR(100),
  performed_by INT,
  performed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  tenant_id VARCHAR(50) DEFAULT 'default'
);

CREATE TABLE IF NOT EXISTS ASSET_DOCUMENT (
  document_id  SERIAL PRIMARY KEY,
  asset_id     INT REFERENCES ASSET(asset_id),
  document_name VARCHAR(255) NOT NULL,
  document_type VARCHAR(100),
  file_url      TEXT NOT NULL,
  uploaded_by   INT REFERENCES users(user_id),
  uploaded_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  tenant_id     VARCHAR(50) DEFAULT 'default'
);

-- ── Indexes for performance ─────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_assignment_asset    ON ASSET_ASSIGNMENT(asset_id);
CREATE INDEX IF NOT EXISTS idx_assignment_room     ON ASSET_ASSIGNMENT(room_or_ward);
CREATE INDEX IF NOT EXISTS idx_assignment_returned ON ASSET_ASSIGNMENT(returned_on);
CREATE INDEX IF NOT EXISTS idx_asset_tenant        ON ASSET(tenant_id);

-- ── Seed data ───────────────────────────────────────────────────────────────
INSERT INTO users (name, email, password, role)
VALUES ('Admin User', 'admin@hospital.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.', 'admin')
ON CONFLICT DO NOTHING;

INSERT INTO ASSET_CATEGORY (name, description) VALUES
  ('Medical Equipment', 'Diagnostic and treatment equipment'),
  ('IT Equipment',      'Computers, servers, networking'),
  ('Furniture',         'Office and ward furniture'),
  ('Vehicles',          'Ambulances, transport vehicles'),
  ('Lab Equipment',     'Laboratory instruments')
ON CONFLICT DO NOTHING;

INSERT INTO ASSET_SUBCATEGORY (category_id, name) VALUES
  (1, 'MRI Scanner'), (1, 'X-Ray Machine'), (1, 'Ultrasound'), (1, 'ECG Machine'),
  (1, 'Ventilator'), (1, 'Defibrillator'), (1, 'Patient Monitor'), (1, 'Infusion Pump'),
  (1, 'Wheelchair'), (1, 'Hospital Bed'), (1, 'Stretcher'),
  (2, 'Desktop Computer'), (2, 'Laptop'), (2, 'Server'), (2, 'Printer'), (2, 'Network Switch'),
  (3, 'Office Chair'), (3, 'Desk'), (3, 'Cabinet'), (3, 'Examination Table'),
  (4, 'Ambulance'), (4, 'Transport Van'),
  (5, 'Centrifuge'), (5, 'Microscope'), (5, 'Autoclave'), (5, 'PCR Machine')
ON CONFLICT DO NOTHING;

INSERT INTO HOSPITAL_DEPARTMENT (name) VALUES
  ('Emergency'), ('ICU'), ('Cardiology'), ('Radiology'), ('Orthopedics'),
  ('Neurology'), ('Pediatrics'), ('Oncology'), ('General Surgery'), ('Administration'),
  ('Pharmacy'), ('Laboratory'), ('Physiotherapy'), ('OT Complex')
ON CONFLICT DO NOTHING;

INSERT INTO HOSPITAL_ROOM (name, type, floor, department) VALUES
  ('Ward 1A', 'General Ward', '1', 'General Surgery'),
  ('Ward 1B', 'General Ward', '1', 'General Surgery'),
  ('Ward 2A', 'General Ward', '2', 'Orthopedics'),
  ('Ward 2B', 'General Ward', '2', 'Orthopedics'),
  ('Ward 3A', 'General Ward', '3', 'Cardiology'),
  ('Ward 3B', 'General Ward', '3', 'Cardiology'),
  ('ICU-1',   'ICU',          '2', 'ICU'),
  ('ICU-2',   'ICU',          '2', 'ICU'),
  ('ICU-3',   'ICU',          '2', 'ICU'),
  ('OT-1',    'Operation Theatre', '3', 'OT Complex'),
  ('OT-2',    'Operation Theatre', '3', 'OT Complex'),
  ('OT-3',    'Operation Theatre', '3', 'OT Complex'),
  ('ER-Bay-1','Emergency Bay','G', 'Emergency'),
  ('ER-Bay-2','Emergency Bay','G', 'Emergency'),
  ('ER-Bay-3','Emergency Bay','G', 'Emergency'),
  ('Radiology-1', 'Imaging Room', '1', 'Radiology'),
  ('Radiology-2', 'Imaging Room', '1', 'Radiology'),
  ('Lab-Main',    'Laboratory',   '1', 'Laboratory'),
  ('Physiotherapy-Hall', 'Therapy', '2', 'Physiotherapy'),
  ('Pediatrics-Ward', 'Pediatric Ward', '3', 'Pediatrics')
ON CONFLICT DO NOTHING;
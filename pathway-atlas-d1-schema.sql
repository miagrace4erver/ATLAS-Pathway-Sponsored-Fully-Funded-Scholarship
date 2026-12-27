CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  student_name TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payments (
  reference TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  application_id TEXT NOT NULL REFERENCES applications(id),
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'paystack',
  status TEXT NOT NULL CHECK(status IN ('initializing','pending','success','failed','abandoned')),
  authorization_url TEXT,
  created_at TEXT NOT NULL,
  verified_at TEXT,
  receipt_status TEXT NOT NULL DEFAULT 'not_ready' CHECK(receipt_status IN ('not_ready','pending','sending','sent')),
  receipt_attempted_at TEXT,
  UNIQUE(application_id, reference)
);

CREATE INDEX IF NOT EXISTS payments_application_status
  ON payments(application_id, status);

CREATE TABLE IF NOT EXISTS migration_imports (
  source_name TEXT PRIMARY KEY,
  source_sha256 TEXT NOT NULL,
  application_count INTEGER NOT NULL,
  payment_count INTEGER NOT NULL,
  imported_at TEXT NOT NULL
);

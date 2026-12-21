PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  house_no TEXT NOT NULL DEFAULT 'Warga',
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('Admin', 'Warga')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS residents (
  id TEXT PRIMARY KEY,
  house_no TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  monthly_dues INTEGER NOT NULL DEFAULT 300000 CHECK (monthly_dues > 0),
  start_period TEXT NOT NULL DEFAULT '2026-10',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  tx_date TEXT NOT NULL,
  period TEXT GENERATED ALWAYS AS (substr(tx_date, 1, 7)) STORED,
  type TEXT NOT NULL CHECK (type IN ('Pemasukan', 'Pengeluaran')),
  category TEXT NOT NULL CHECK (
    (type = 'Pemasukan' AND category IN ('Iuran Warga', 'Donasi')) OR
    (type = 'Pengeluaran' AND category IN ('Kebersihan', 'Keamanan', 'Perbaikan'))
  ),
  description TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  resident_id TEXT REFERENCES residents(id) ON DELETE SET NULL,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_transactions_period ON transactions(period);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(tx_date DESC);

CREATE TABLE IF NOT EXISTS dues_payments (
  id TEXT PRIMARY KEY,
  resident_id TEXT NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
  period TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PAID', 'UNPAID')),
  due_amount INTEGER NOT NULL CHECK (due_amount > 0),
  paid_amount INTEGER NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  paid_at TEXT,
  transaction_id TEXT REFERENCES transactions(id) ON DELETE SET NULL,
  updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (resident_id, period)
);

CREATE INDEX IF NOT EXISTS idx_dues_period ON dues_payments(period);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  sender_name TEXT NOT NULL,
  house_no TEXT NOT NULL DEFAULT '-',
  message_date TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'umum' CHECK (category IN ('umum', 'kendala_pembayaran')),
  resident_id TEXT REFERENCES residents(id) ON DELETE SET NULL,
  period TEXT,
  reason TEXT,
  resolved INTEGER NOT NULL DEFAULT 0 CHECK (resolved IN (0, 1)),
  resolved_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  resolved_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  payload_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

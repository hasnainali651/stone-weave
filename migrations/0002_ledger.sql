-- worker/migrations/0002_ledger.sql
-- AI Cost Metering: Ledger & Billing Schema

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  account_type TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  direction TEXT NOT NULL CHECK (direction IN ('DEBIT','CREDIT')),
  amount REAL NOT NULL CHECK (amount > 0),
  charge_category TEXT NOT NULL,
  reference_id TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_ledger_account ON ledger_entries(account_id, created_at);

CREATE TABLE IF NOT EXISTS processed_events (
  event_id TEXT PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS model_rates (
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  input_rate REAL NOT NULL,
  output_rate REAL NOT NULL,
  cache_read_rate REAL,
  effective_date TEXT NOT NULL,
  PRIMARY KEY (provider, model, effective_date)
);

CREATE TABLE IF NOT EXISTS tenant_balances (
  tenant_id TEXT PRIMARY KEY,
  credits REAL NOT NULL DEFAULT 0
);

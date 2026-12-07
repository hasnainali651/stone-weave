-- worker/migrations/0003_credits.sql
-- Phase 8: Credit System (Subscriptions, Grants, Packages)

CREATE TABLE IF NOT EXISTS subscriptions (
  tenant_id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL,
  monthly_credits INTEGER NOT NULL,
  rollover_enabled INTEGER NOT NULL DEFAULT 0,
  current_period_start INTEGER NOT NULL,
  current_period_end INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'  -- active | canceled | past_due
);

CREATE TABLE IF NOT EXISTS credit_grants (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('subscription','topup')),
  amount_usd REAL NOT NULL,
  remaining_usd REAL NOT NULL,
  granted_at INTEGER NOT NULL,
  expires_at INTEGER,              -- NULL = never expires (topup, or rollover-enabled subscription)
  reference_id TEXT                -- payment ID, or 'renewal:2026-12'
);
CREATE INDEX IF NOT EXISTS idx_grants_tenant_expiry ON credit_grants(tenant_id, expires_at);

CREATE TABLE IF NOT EXISTS credit_packages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  credits INTEGER NOT NULL,
  price_usd REAL NOT NULL          -- retail price — includes margin over credits * CREDIT_RATE_USD
);

-- Seed initial packages: 1 credit = $0.02 cost basis
INSERT OR IGNORE INTO credit_packages (id, name, credits, price_usd) VALUES
  ('pkg-starter', 'Starter Pack', 100, 3.00),
  ('pkg-builder', 'Builder Pack', 500, 12.50),
  ('pkg-pro', 'Pro Pack', 2000, 45.00);

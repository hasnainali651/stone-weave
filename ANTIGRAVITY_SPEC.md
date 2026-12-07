# AI Cost Metering — Build Spec for Google Antigravity

This is the single source of truth for this feature. It consolidates the architecture decisions, the Cloudflare-native tool mapping, and fills in every placeholder from earlier drafts with real, runnable code. Attach this file with `@ANTIGRAVITY_SPEC.md` when starting a Plan-mode conversation in Antigravity — it should generate an accurate Task List and Implementation Plan directly from this, phase by phase.

Build phases in order. Do not start Phase N+1 until Phase N's acceptance criteria pass.

---

## Stack (fixed — do not substitute)

| Concern | Tool | Binding name |
|---|---|---|
| Model calls | Workers AI / AI Gateway | `env.AI` |
| Atomic per-tenant budget | Durable Object (SQLite storage) | `env.BUDGET_GUARD` |
| Embeddings (semantic cache) | Workers AI `@cf/baai/bge-base-en-v1.5` | `env.AI` |
| Vector store (semantic cache) | Vectorize | `env.SEMANTIC_CACHE` |
| Async ingestion | Queues | `env.COST_EVENTS` |
| Ledger (ACID) | D1 | `env.DB` |
| Analytics / anomaly baseline | Analytics Engine | `env.ANALYTICS` |
| Archival exports | R2 | `env.ARCHIVE_BUCKET` |

---

## File layout (create exactly this structure)

```
src/
  cost/
    types.ts
    gateway.ts           -- orchestrates cache -> router -> budget guard -> model call -> settle -> emit event
    budget-guard.ts       -- Durable Object class
    semantic-cache.ts     -- embed + Vectorize query/upsert
    router.ts             -- complexity-based model tier selection
    consumer.ts            -- Queue consumer / metering engine
    anomaly.ts             -- cron-triggered anomaly check
    tokenizer.ts           -- js-tiktoken reconciliation helper
migrations/
  0001_ledger.sql
wrangler.jsonc           -- merge the bindings below into the existing file
```

---

## wrangler.jsonc additions

```jsonc
{
  "ai": { "binding": "AI" },
  "vectorize": [
    { "binding": "SEMANTIC_CACHE", "index_name": "cost-semantic-cache" }
  ],
  "durable_objects": {
    "bindings": [{ "name": "BUDGET_GUARD", "class_name": "BudgetGuard" }]
  },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["BudgetGuard"] }],
  "d1_databases": [
    { "binding": "DB", "database_name": "cost-ledger", "database_id": "<run wrangler d1 create cost-ledger and paste the id here>" }
  ],
  "queues": {
    "producers": [{ "queue": "cost-events", "binding": "COST_EVENTS" }],
    "consumers": [{ "queue": "cost-events", "max_batch_size": 50, "max_batch_timeout": 5 }]
  },
  "analytics_engine_datasets": [
    { "binding": "ANALYTICS", "dataset": "cost_usage" }
  ],
  "triggers": { "crons": ["*/5 * * * *"] }
}
```

Setup commands to run once, in order:
```bash
npx wrangler vectorize create cost-semantic-cache --dimensions=768 --metric=cosine
npx wrangler d1 create cost-ledger
# paste the returned database_id into wrangler.jsonc above, then:
npx wrangler d1 migrations create cost-ledger init_ledger
# put the SQL from migrations/0001_ledger.sql into the generated file, then:
npx wrangler d1 migrations apply cost-ledger
npx wrangler queues create cost-events
```

---

## Phase 0: Ledger Schema

**File: `migrations/0001_ledger.sql`**

```sql
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  account_type TEXT NOT NULL
);

CREATE TABLE ledger_entries (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  direction TEXT NOT NULL CHECK (direction IN ('DEBIT','CREDIT')),
  amount REAL NOT NULL CHECK (amount > 0),
  charge_category TEXT NOT NULL,
  reference_id TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_ledger_account ON ledger_entries(account_id, created_at);

CREATE TABLE processed_events (
  event_id TEXT PRIMARY KEY
);

CREATE TABLE model_rates (
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  input_rate REAL NOT NULL,
  output_rate REAL NOT NULL,
  cache_read_rate REAL,
  effective_date TEXT NOT NULL,
  PRIMARY KEY (provider, model, effective_date)
);

CREATE TABLE tenant_balances (
  tenant_id TEXT PRIMARY KEY,
  credits REAL NOT NULL DEFAULT 0
);
```

**Acceptance criteria**: `npx wrangler d1 migrations apply cost-ledger` succeeds with no errors. `npx wrangler d1 execute cost-ledger --command "SELECT name FROM sqlite_master WHERE type='table'"` lists all 5 tables.

---

## Phase 1: Budget Guard (Durable Object)

**File: `src/cost/types.ts`**

```ts
export interface CostEvent {
  event_id: string;
  tenant_id: string;
  request_id: string;
  timestamp: string;
  provider: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens: number;
  cost_usd: number;
  was_disconnected: boolean;
}

export interface Env {
  AI: Ai;
  SEMANTIC_CACHE: VectorizeIndex;
  BUDGET_GUARD: DurableObjectNamespace;
  DB: D1Database;
  COST_EVENTS: Queue<CostEvent>;
  ANALYTICS: AnalyticsEngineDataset;
  ARCHIVE_BUCKET: R2Bucket;
}
```

**File: `src/cost/budget-guard.ts`**

```ts
import { DurableObject } from "cloudflare:workers";
import type { Env } from "./types";

export class BudgetGuard extends DurableObject {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS budget (
        tenant_id TEXT PRIMARY KEY,
        balance_usd REAL NOT NULL
      );
      CREATE TABLE IF NOT EXISTS reservations (
        id TEXT PRIMARY KEY,
        amount_usd REAL NOT NULL,
        created_at INTEGER NOT NULL
      );
    `);
  }

  async initBalance(tenantId: string, amountUsd: number) {
    this.ctx.storage.sql.exec(
      `INSERT INTO budget (tenant_id, balance_usd) VALUES (?, ?)
       ON CONFLICT(tenant_id) DO UPDATE SET balance_usd = balance_usd + excluded.balance_usd`,
      tenantId, amountUsd
    );
  }

  async reserve(tenantId: string, estimatedCostUsd: number): Promise<{ ok: boolean; reservationId?: string }> {
    return this.ctx.storage.transactionSync(() => {
      const row = this.ctx.storage.sql
        .exec("SELECT balance_usd FROM budget WHERE tenant_id = ?", tenantId)
        .one<{ balance_usd: number }>({ allowNone: true });

      const balance = row?.balance_usd ?? 0;
      if (balance < estimatedCostUsd) return { ok: false };

      const reservationId = crypto.randomUUID();
      this.ctx.storage.sql.exec(
        "UPDATE budget SET balance_usd = balance_usd - ? WHERE tenant_id = ?",
        estimatedCostUsd, tenantId
      );
      this.ctx.storage.sql.exec(
        "INSERT INTO reservations (id, amount_usd, created_at) VALUES (?, ?, ?)",
        reservationId, estimatedCostUsd, Date.now()
      );
      return { ok: true, reservationId };
    });
  }

  async settle(reservationId: string, tenantId: string, actualCostUsd: number) {
    return this.ctx.storage.transactionSync(() => {
      const res = this.ctx.storage.sql
        .exec("SELECT amount_usd FROM reservations WHERE id = ?", reservationId)
        .one<{ amount_usd: number }>({ allowNone: true });
      if (!res) return;

      const refund = res.amount_usd - actualCostUsd;
      this.ctx.storage.sql.exec(
        "UPDATE budget SET balance_usd = balance_usd + ? WHERE tenant_id = ?",
        refund, tenantId
      );
      this.ctx.storage.sql.exec("DELETE FROM reservations WHERE id = ?", reservationId);
    });
  }

  async getBalance(tenantId: string): Promise<number> {
    const row = this.ctx.storage.sql
      .exec("SELECT balance_usd FROM budget WHERE tenant_id = ?", tenantId)
      .one<{ balance_usd: number }>({ allowNone: true });
    return row?.balance_usd ?? 0;
  }
}
```

**Acceptance criteria** (write this test, it must pass):
```ts
// test: fire 20 concurrent reserve() calls for a tenant with balance for exactly 1
// assert exactly 1 returns { ok: true }, the other 19 return { ok: false }
```

---

## Phase 2: Semantic Cache

**File: `src/cost/semantic-cache.ts`**

```ts
import type { Env } from "./types";

const SIMILARITY_THRESHOLD = 0.92; // start conservative; lower gradually while monitoring quality

export async function checkSemanticCache(
  env: Env,
  tenantId: string,
  query: string
): Promise<string | null> {
  const embedding = await embed(env, query);
  const result = await env.SEMANTIC_CACHE.query(embedding, {
    topK: 1,
    filter: { tenant_id: tenantId },
    returnMetadata: "all",
  });

  const best = result.matches[0];
  if (best && best.score >= SIMILARITY_THRESHOLD) {
    return (best.metadata as { response: string }).response;
  }
  return null;
}

export async function storeSemanticCache(
  env: Env,
  tenantId: string,
  query: string,
  response: string
) {
  const embedding = await embed(env, query);
  await env.SEMANTIC_CACHE.upsert([
    {
      id: crypto.randomUUID(),
      values: embedding,
      metadata: { tenant_id: tenantId, response, cached_at: Date.now() },
    },
  ]);
}

async function embed(env: Env, text: string): Promise<number[]> {
  const result = await env.AI.run("@cf/baai/bge-base-en-v1.5", { text: [text] });
  return result.data[0]; // 768-dim vector
}
```

**Acceptance criteria**: `storeSemanticCache` then `checkSemanticCache` with the identical query returns the stored response; a semantically unrelated query returns `null`.

---

## Phase 3: Model Router

**File: `src/cost/router.ts`**

```ts
export type Tier = "small" | "standard" | "frontier";

export interface RouteDecision {
  tier: Tier;
  model: string;
}

const TIER_MODELS: Record<Tier, string> = {
  small: "@cf/meta/llama-3.1-8b-instruct",
  standard: "claude-sonnet-4-6",
  frontier: "claude-opus-4-6",
};

export function routeByComplexity(params: {
  estimatedInputTokens: number;
  requiresReasoning: boolean;
  toolCallsExpected: boolean;
}): RouteDecision {
  let tier: Tier;
  if (params.requiresReasoning || params.toolCallsExpected) tier = "frontier";
  else if (params.estimatedInputTokens < 500) tier = "small";
  else tier = "standard";

  return { tier, model: TIER_MODELS[tier] };
}
```

**Acceptance criteria**: unit test with 3 fixed inputs, one per tier, asserting the expected tier is returned for each.

---

## Phase 4: Gateway (ties Phases 1-3 together)

**File: `src/cost/gateway.ts`**

```ts
import type { Env } from "./types";
import { checkSemanticCache, storeSemanticCache } from "./semantic-cache";
import { routeByComplexity } from "./router";
import { estimateCost, computeActualCost } from "./pricing";

export async function handleInferenceRequest(
  env: Env,
  tenantId: string,
  requestId: string,
  query: string,
  opts: { requiresReasoning: boolean; toolCallsExpected: boolean }
): Promise<Response> {
  // Layer 0: semantic cache — skip everything below on a hit
  const cached = await checkSemanticCache(env, tenantId, query);
  if (cached) {
    return new Response(JSON.stringify({ response: cached, cached: true }), {
      headers: { "content-type": "application/json" },
    });
  }

  // Layer 0: routing
  const route = routeByComplexity({
    estimatedInputTokens: Math.ceil(query.length / 4), // rough estimate pre-tokenizer
    requiresReasoning: opts.requiresReasoning,
    toolCallsExpected: opts.toolCallsExpected,
  });

  // Layer 1: reserve
  const estimatedCost = estimateCost(route.model, query.length);
  const guardId = env.BUDGET_GUARD.idFromName(tenantId);
  const guard = env.BUDGET_GUARD.get(guardId);
  const { ok, reservationId } = await guard.reserve(tenantId, estimatedCost);
  if (!ok) {
    return new Response(JSON.stringify({ error: "Budget exhausted" }), { status: 429 });
  }

  // Model call
  const result = await env.AI.run(route.model, { messages: [{ role: "user", content: query }] });
  const actualCost = computeActualCost(route.model, result.usage);

  // Layer 1: settle
  await guard.settle(reservationId!, tenantId, actualCost);

  // Layer 0: populate cache for future hits
  await storeSemanticCache(env, tenantId, query, result.response);

  // Layer 2: emit event — fire and forget, never await-block the response
  env.COST_EVENTS.send({
    event_id: crypto.randomUUID(),
    tenant_id: tenantId,
    request_id: requestId,
    timestamp: new Date().toISOString(),
    provider: "cloudflare-workers-ai",
    model: route.model,
    input_tokens: result.usage?.input_tokens ?? 0,
    output_tokens: result.usage?.output_tokens ?? 0,
    cache_read_input_tokens: 0,
    cost_usd: actualCost,
    was_disconnected: false,
  });

  return new Response(JSON.stringify({ response: result.response, cached: false }), {
    headers: { "content-type": "application/json" },
  });
}
```

**File: `src/cost/pricing.ts`** (referenced above — create this too)

```ts
const RATES: Record<string, { input: number; output: number }> = {
  "@cf/meta/llama-3.1-8b-instruct": { input: 0.0000001, output: 0.0000003 },
  "claude-sonnet-4-6": { input: 0.000003, output: 0.000015 },
  "claude-opus-4-6": { input: 0.000015, output: 0.000075 },
};

export function estimateCost(model: string, queryCharLength: number): number {
  const rate = RATES[model] ?? RATES["claude-sonnet-4-6"];
  const estimatedInputTokens = Math.ceil(queryCharLength / 4);
  const estimatedOutputTokens = 500; // conservative flat estimate, refunded on settle
  return estimatedInputTokens * rate.input + estimatedOutputTokens * rate.output;
}

export function computeActualCost(model: string, usage?: { input_tokens: number; output_tokens: number }): number {
  if (!usage) return 0;
  const rate = RATES[model] ?? RATES["claude-sonnet-4-6"];
  return usage.input_tokens * rate.input + usage.output_tokens * rate.output;
}
```

**Acceptance criteria**: an integration test hitting this handler twice with the identical query shows `cached: false` then `cached: true`, and only one budget reservation is made (visible via `guard.getBalance()` dropping once, not twice).

---

## Phase 5: Metering Consumer

**File: `src/cost/consumer.ts`**

```ts
import type { Env, CostEvent } from "./types";

export default {
  async queue(batch: MessageBatch<CostEvent>, env: Env) {
    for (const msg of batch.messages) {
      const event = msg.body;

      const seen = await env.DB.prepare("SELECT 1 FROM processed_events WHERE event_id = ?")
        .bind(event.event_id).first();
      if (seen) { msg.ack(); continue; }

      const accountRow = await env.DB.prepare(
        "SELECT id FROM accounts WHERE tenant_id = ? AND account_type = 'tenant_credits'"
      ).bind(event.tenant_id).first<{ id: string }>();

      const accountId = accountRow?.id ?? crypto.randomUUID();
      if (!accountRow) {
        await env.DB.prepare(
          "INSERT INTO accounts (id, tenant_id, account_type) VALUES (?, ?, 'tenant_credits')"
        ).bind(accountId, event.tenant_id).run();
      }

      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO ledger_entries (id, account_id, direction, amount, charge_category, reference_id)
           VALUES (?, ?, 'DEBIT', ?, 'Usage', ?)`
        ).bind(crypto.randomUUID(), accountId, event.cost_usd, event.event_id),
        env.DB.prepare("INSERT INTO processed_events (event_id) VALUES (?)").bind(event.event_id),
      ]);

      env.ANALYTICS.writeDataPoint({
        blobs: [event.tenant_id, event.provider, event.model],
        doubles: [event.cost_usd, event.input_tokens, event.output_tokens],
        indexes: [event.tenant_id],
      });

      msg.ack();
    }
  },
};
```

**Acceptance criteria**: send the same event twice through the queue manually; assert the ledger has exactly one entry for that `event_id` after both are processed.

---

## Phase 6: Anomaly Detection

**File: `src/cost/anomaly.ts`**

```ts
import type { Env } from "./types";

interface AnalyticsRow {
  tenant: string;
  total_cost: number;
}

async function queryAnalytics(env: Env, accountId: string, datasetToken: string, sql: string): Promise<AnalyticsRow[]> {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/analytics_engine/sql`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${datasetToken}` },
      body: sql,
    }
  );
  const json = await res.json<{ data: AnalyticsRow[] }>();
  return json.data;
}

export default {
  async scheduled(event: ScheduledEvent, env: Env & { CF_ACCOUNT_ID: string; CF_API_TOKEN: string }) {
    const recent = await queryAnalytics(
      env, env.CF_ACCOUNT_ID, env.CF_API_TOKEN,
      `SELECT blob1 AS tenant, SUM(double1) AS total_cost FROM cost_usage
       WHERE timestamp > NOW() - INTERVAL '5' MINUTE GROUP BY blob1`
    );
    const baseline = await queryAnalytics(
      env, env.CF_ACCOUNT_ID, env.CF_API_TOKEN,
      `SELECT blob1 AS tenant, AVG(double1) AS total_cost FROM cost_usage
       WHERE timestamp > NOW() - INTERVAL '7' DAY GROUP BY blob1`
    );

    const baselineMap = new Map(baseline.map(b => [b.tenant, b.total_cost]));

    for (const r of recent) {
      const base = baselineMap.get(r.tenant) ?? 0.01;
      if (r.total_cost > base * 10) {
        console.log(`ANOMALY: tenant=${r.tenant} recent=${r.total_cost} baseline=${base}`);
        // TODO: wire to your actual alert channel (email/Slack webhook)
      }
    }
  },
};
```

**Acceptance criteria**: manually insert a data point 10x the seeded baseline for a test tenant; run the scheduled handler locally; confirm it logs an anomaly for that tenant and not for others.

---

## Phase 7: Token Reconciliation (only needed if a model omits usage data)

**File: `src/cost/tokenizer.ts`**

```ts
import { Tiktoken } from "js-tiktoken/lite";
import o200k_base from "js-tiktoken/ranks/o200k_base";

const enc = new Tiktoken(o200k_base);

export function countTokens(text: string): number {
  return enc.encode(text).length;
}
```

**Acceptance criteria**: `countTokens("hello world")` returns a small positive integer (exact value depends on the tokenizer; don't hardcode an expected number, just assert it's > 0 and < 10).

---

## Phase 8: Credit System (Subscription + Top-Up)

This replaces a flat "1 action = 1 credit" model with credits that track real USD cost underneath, while still giving users a predictable monthly allowance. Builds directly on the `BudgetGuard` Durable Object from Phase 1 — enforcement doesn't change; this adds bookkeeping for *where* the balance came from.

**Key design points:**
- `CREDIT_RATE_USD` is the internal cost-basis conversion: how much real spendable budget one credit grants. It is **not** the retail price — that's set per `credit_packages` row, with margin baked into the gap between the two.
- Subscription-sourced grants are drawn down before top-up-sourced grants, since subscription credits expire on non-rollover plans and top-ups don't — this protects money the user already paid for a top-up from being lost to a monthly reset.
- `BudgetGuard.balance_usd` (Phase 1) remains the single hot-path enforcement number. Grant tracking below is reconciliation/reporting, run async — never re-check budget against it on the request path.

**File: `migrations/0002_credits.sql`**

```sql
CREATE TABLE subscriptions (
  tenant_id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL,
  monthly_credits INTEGER NOT NULL,
  rollover_enabled INTEGER NOT NULL DEFAULT 0,
  current_period_start INTEGER NOT NULL,
  current_period_end INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'  -- active | canceled | past_due
);

CREATE TABLE credit_grants (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('subscription','topup')),
  amount_usd REAL NOT NULL,
  remaining_usd REAL NOT NULL,
  granted_at INTEGER NOT NULL,
  expires_at INTEGER,              -- NULL = never expires (topup, or rollover-enabled subscription)
  reference_id TEXT                -- payment ID, or 'renewal:2026-12'
);
CREATE INDEX idx_grants_tenant_expiry ON credit_grants(tenant_id, expires_at);

CREATE TABLE credit_packages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  credits INTEGER NOT NULL,
  price_usd REAL NOT NULL          -- retail price — includes margin over credits * CREDIT_RATE_USD
);
```

Also extend `ledger_entries.charge_category` usage to include: `'subscription_grant'`, `'topup_purchase'`, `'refund'`, `'expiration'` (alongside the existing `'Usage'`).

**File: `src/cost/credits.ts`**

```ts
import type { Env } from "./types";

export const CREDIT_RATE_USD = 0.02; // 1 credit = $0.02 of real spendable budget — tune to your margin target

export function creditsToUsd(credits: number): number {
  return credits * CREDIT_RATE_USD;
}

export function usdToCredits(usd: number): number {
  return Math.round((usd / CREDIT_RATE_USD) * 100) / 100;
}

/**
 * Issues a new grant (subscription renewal or top-up purchase), both in the
 * ledger (for reporting/expiration tracking) and in the BudgetGuard DO (for
 * actual enforcement). Call this from the renewal cron or the payment webhook.
 */
export async function issueGrant(
  env: Env,
  tenantId: string,
  source: "subscription" | "topup",
  credits: number,
  opts: { expiresAt?: number; referenceId: string }
) {
  const amountUsd = creditsToUsd(credits);

  await env.DB.prepare(
    `INSERT INTO credit_grants (id, tenant_id, source, amount_usd, remaining_usd, granted_at, expires_at, reference_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    crypto.randomUUID(), tenantId, source, amountUsd, amountUsd,
    Date.now(), opts.expiresAt ?? null, opts.referenceId
  ).run();

  const accountId = await getOrCreateAccount(env, tenantId);
  await env.DB.prepare(
    `INSERT INTO ledger_entries (id, account_id, direction, amount, charge_category, reference_id)
     VALUES (?, ?, 'CREDIT', ?, ?, ?)`
  ).bind(
    crypto.randomUUID(), accountId, amountUsd,
    source === "subscription" ? "subscription_grant" : "topup_purchase",
    opts.referenceId
  ).run();

  // Fund the fast-path enforcement balance
  const guard = env.BUDGET_GUARD.get(env.BUDGET_GUARD.idFromName(tenantId));
  await guard.initBalance(tenantId, amountUsd);
}

/**
 * Attributes an already-settled spend (BudgetGuard already deducted it) to
 * specific grants, soonest-expiring first. This is bookkeeping for reporting
 * and fairness — it never re-checks or re-deducts the enforcement balance.
 */
export async function attributeSpendToGrants(env: Env, tenantId: string, spentUsd: number) {
  const grants = await env.DB.prepare(
    `SELECT id, remaining_usd FROM credit_grants
     WHERE tenant_id = ? AND remaining_usd > 0
     ORDER BY expires_at IS NULL ASC, expires_at ASC` // non-null (expiring) grants first
  ).bind(tenantId).all<{ id: string; remaining_usd: number }>();

  let remaining = spentUsd;
  const updates = [];
  for (const grant of grants.results) {
    if (remaining <= 0) break;
    const take = Math.min(grant.remaining_usd, remaining);
    updates.push(
      env.DB.prepare("UPDATE credit_grants SET remaining_usd = remaining_usd - ? WHERE id = ?")
        .bind(take, grant.id)
    );
    remaining -= take;
  }
  if (updates.length) await env.DB.batch(updates);
  // If `remaining` is still > 0 here, spend exceeded tracked grants — this is a
  // signal worth alerting on (e.g. a manually-adjusted balance), not a silent no-op.
}

async function getOrCreateAccount(env: Env, tenantId: string): Promise<string> {
  const existing = await env.DB.prepare(
    "SELECT id FROM accounts WHERE tenant_id = ? AND account_type = 'tenant_credits'"
  ).bind(tenantId).first<{ id: string }>();
  if (existing) return existing.id;

  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO accounts (id, tenant_id, account_type) VALUES (?, ?, 'tenant_credits')"
  ).bind(id, tenantId).run();
  return id;
}
```

**File: `src/cost/renewal.ts`** — monthly subscription renewal, runs on its own cron (separate from the 5-minute anomaly cron in Phase 6 — add a second cron expression, e.g. `0 0 * * *` daily, and check which period ended inside the handler)

```ts
import type { Env } from "./types";
import { issueGrant, creditsToUsd } from "./credits";

export async function renewDueSubscriptions(env: Env) {
  const now = Date.now();
  const due = await env.DB.prepare(
    "SELECT * FROM subscriptions WHERE status = 'active' AND current_period_end <= ?"
  ).bind(now).all<{
    tenant_id: string; plan_id: string; monthly_credits: number;
    rollover_enabled: number; current_period_end: number;
  }>();

  for (const sub of due.results) {
    if (!sub.rollover_enabled) {
      // Forfeit any unused subscription-sourced balance from the expiring period
      const unused = await env.DB.prepare(
        `SELECT COALESCE(SUM(remaining_usd), 0) AS total FROM credit_grants
         WHERE tenant_id = ? AND source = 'subscription' AND (expires_at IS NULL OR expires_at <= ?)`
      ).bind(sub.tenant_id, now).first<{ total: number }>();

      if (unused && unused.total > 0) {
        const guard = env.BUDGET_GUARD.get(env.BUDGET_GUARD.idFromName(sub.tenant_id));
        await guard.forfeit(unused.total); // see budget-guard.ts addition below
        await env.DB.prepare(
          "UPDATE credit_grants SET remaining_usd = 0 WHERE tenant_id = ? AND source = 'subscription'"
        ).bind(sub.tenant_id).run();
      }
    }

    const newPeriodEnd = now + 30 * 24 * 60 * 60 * 1000;
    await issueGrant(env, sub.tenant_id, "subscription", sub.monthly_credits, {
      expiresAt: sub.rollover_enabled ? undefined : newPeriodEnd,
      referenceId: `renewal:${new Date(now).toISOString().slice(0, 7)}`,
    });

    await env.DB.prepare(
      "UPDATE subscriptions SET current_period_start = ?, current_period_end = ? WHERE tenant_id = ?"
    ).bind(now, newPeriodEnd, sub.tenant_id).run();
  }
}
```

**Addition to `src/cost/budget-guard.ts` from Phase 1** — add this method to the `BudgetGuard` class:

```ts
  async forfeit(amountUsd: number) {
    this.ctx.storage.sql.exec(
      "UPDATE budget SET balance_usd = MAX(0, balance_usd - ?) WHERE tenant_id = ?",
      amountUsd, this.ctx.id.toString()
    );
  }
```

**File: `src/cost/topup-webhook.ts`** — stub for your payment provider's webhook (fill in signature verification for whichever provider you use)

```ts
import type { Env } from "./types";
import { issueGrant } from "./credits";

export async function handleTopupWebhook(env: Env, tenantId: string, packageId: string, paymentReferenceId: string) {
  const pkg = await env.DB.prepare("SELECT * FROM credit_packages WHERE id = ?")
    .bind(packageId).first<{ credits: number }>();
  if (!pkg) throw new Error("Unknown credit package");

  await issueGrant(env, tenantId, "topup", pkg.credits, {
    expiresAt: undefined, // top-ups never expire
    referenceId: paymentReferenceId,
  });
}
```

**Acceptance criteria**:
- Issuing a subscription grant then a top-up grant, then spending an amount larger than the subscription grant alone, results in the subscription grant's `remaining_usd` hitting 0 before the top-up grant is touched.
- Running `renewDueSubscriptions()` on a non-rollover subscription with unused balance remaining forfeits that balance (verify `BudgetGuard.getBalance()` drops by exactly the forfeited amount) and issues a fresh grant.
- Running it on a rollover-enabled subscription does *not* forfeit anything before issuing the new grant.
- A top-up grant's `expires_at` is always `NULL`.

---

## Definition of Done (whole feature)

- [ ] All 9 phases above pass their individual acceptance criteria
- [ ] Concurrency test: 20 simultaneous requests against a tenant with budget for 1 → exactly 1 succeeds, 19 return 429
- [ ] A repeated identical query returns a cached response and does not create a second ledger entry
- [ ] Killing the consumer mid-batch and replaying the same queue messages does not double-charge any tenant
- [ ] Spend always draws from expiring (subscription) grants before non-expiring (top-up) grants
- [ ] Non-rollover subscription renewal forfeits unused balance; rollover-enabled renewal does not

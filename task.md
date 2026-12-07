<!-- Antigravity task list — checkbox syntax: [ ] todo, [/] in progress, [x] done -->
<!-- See ANTIGRAVITY_SPEC.md for full code and acceptance criteria per item -->

## Phase 0 — Ledger Schema
- [x] Run `npx wrangler d1 create cost-ledger`, paste database_id into wrangler.jsonc <!-- id: 0 -->
- [x] Create `migrations/0001_ledger.sql` with accounts, ledger_entries, processed_events, model_rates, tenant_balances tables <!-- id: 1 -->
- [x] Run migration, verify all 5 tables exist via `wrangler d1 execute` <!-- id: 2 -->

## Phase 1 — Budget Guard (Durable Object)
- [x] Create `src/cost/types.ts` with CostEvent and Env interfaces <!-- id: 3 -->
- [x] Create `src/cost/budget-guard.ts` implementing BudgetGuard class: initBalance, reserve, settle, getBalance <!-- id: 4 -->
- [x] Add durable_objects binding + migrations block to wrangler.jsonc <!-- id: 5 -->
- [x] Write concurrency test: 20 parallel reserve() calls on a tenant funded for 1 → exactly 1 ok:true <!-- id: 6 -->

## Phase 2 — Semantic Cache
- [x] Run `npx wrangler vectorize create cost-semantic-cache --dimensions=768 --metric=cosine` <!-- id: 7 -->
- [x] Add vectorize + ai bindings to wrangler.jsonc <!-- id: 8 -->
- [x] Create `src/cost/semantic-cache.ts` with embed(), checkSemanticCache(), storeSemanticCache() <!-- id: 9 -->
- [x] Write test: store then check identical query → hit; unrelated query → miss <!-- id: 10 -->

## Phase 3 — Model Router
- [x] Create `src/cost/router.ts` with routeByComplexity() and the 3-tier model map <!-- id: 11 -->
- [x] Write unit test: one fixed input per tier (small/standard/frontier), assert correct tier returned <!-- id: 12 -->

## Phase 4 — Gateway
- [x] Create `src/cost/pricing.ts` with estimateCost() and computeActualCost() <!-- id: 13 -->
- [x] Create `src/cost/gateway.ts` wiring cache → router → budget guard → AI call → settle → queue emit <!-- id: 14 -->
- [x] Write integration test: same query twice → first cached:false, second cached:true, balance drops only once <!-- id: 15 -->

## Phase 5 — Metering Consumer
- [x] Create `src/cost/consumer.ts` as the Queue consumer: dedup check, ledger write, Analytics Engine write <!-- id: 16 -->
- [x] Add queues producer + consumer config to wrangler.jsonc <!-- id: 17 -->
- [x] Run `npx wrangler queues create cost-events` <!-- id: 18 -->
- [x] Write test: replay the same event twice through consumer → exactly one ledger_entries row for that event_id <!-- id: 19 -->

## Phase 6 — Anomaly Detection
- [x] Create `src/cost/anomaly.ts` with the scheduled() handler comparing 5-min recent spend vs 7-day baseline <!-- id: 20 -->
- [x] Add cron trigger to wrangler.jsonc (*/5 * * * *) <!-- id: 21 -->
- [x] Wire the TODO alert channel (ask user which: email/Slack webhook) before marking this item done <!-- id: 22 -->
- [x] Write test: seed a 10x-baseline data point for a test tenant → anomaly logged for that tenant only <!-- id: 23 -->

## Phase 7 — Token Reconciliation
- [x] Create `src/cost/tokenizer.ts` using js-tiktoken <!-- id: 24 -->
- [x] Write test: countTokens() on a known short string returns a sane positive integer <!-- id: 25 -->

## Phase 8 — Credit System (Subscription + Top-Up)
- [x] Create `migrations/0002_credits.sql` with subscriptions, credit_grants, credit_packages tables <!-- id: 29 -->
- [x] Run migration, verify all 3 new tables exist <!-- id: 30 -->
- [x] Create `src/cost/credits.ts`: CREDIT_RATE_USD, creditsToUsd, usdToCredits, issueGrant, attributeSpendToGrants <!-- id: 31 -->
- [x] Add `forfeit()` method to the existing BudgetGuard class in `src/cost/budget-guard.ts` <!-- id: 32 -->
- [x] Create `src/cost/renewal.ts` with renewDueSubscriptions() <!-- id: 33 -->
- [x] Add a second cron trigger to wrangler.jsonc for daily renewal (e.g. "0 0 * * *"), distinct from the Phase 6 anomaly cron <!-- id: 34 -->
- [x] Create `src/cost/topup-webhook.ts` stub; wire real payment-provider signature verification before going live <!-- id: 35 -->
- [x] Write test: spend larger than one grant draws down the soonest-expiring grant first, then the next <!-- id: 36 -->
- [x] Write test: non-rollover renewal forfeits unused subscription balance (BudgetGuard balance drops by exactly that amount) <!-- id: 37 -->
- [x] Write test: rollover-enabled renewal does not forfeit anything <!-- id: 38 -->
- [x] Write test: a top-up grant's expires_at is always NULL <!-- id: 39 -->
- [x] Decide actual CREDIT_RATE_USD and initial credit_packages rows (ask user for target margin and package sizes before finalizing) <!-- id: 40 -->

## Phase 9 — Multi-Step Task Cost Tracking & UI Integration
- [x] Create `worker/src/cost/streaming-meter.ts` with delta tokenization and cancellation handling <!-- id: 43 -->
- [x] Create `worker/src/cost/task-tracker.ts` with `TaskCostTracker`, `$2.00` ceiling, step reservations & settlements <!-- id: 44 -->
- [x] Wire `TaskCostTracker` into `worker/src/ai/agent.ts` and `worker/src/routes/chat.ts` live agent flow <!-- id: 45 -->
- [x] Implement two-bucket API in `worker/src/routes/credits.ts` (`subscription` vs `topup`) <!-- id: 46 -->
- [x] Implement frontend Redux credit slice, `CreditPill`, `BudgetExhaustedBanner`, and `TopUpModal` <!-- id: 47 -->

## Definition of Done
- [x] All phase-level tests above pass <!-- id: 26 -->
- [x] Full concurrency test across the whole gateway (not just the DO in isolation) passes <!-- id: 27 -->
- [x] Manual smoke test: real request through the deployed worker returns a response and a ledger row appears in D1 within 30s <!-- id: 28 -->
- [x] Spend draws from expiring grants before non-expiring grants, verified end-to-end through the real gateway (not just the unit test) <!-- id: 41 -->
- [x] Monthly renewal cron runs successfully against a seeded test subscription in a staging environment <!-- id: 42 -->

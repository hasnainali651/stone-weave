# AI Cost Metering — Project Context (StoneWeave)

This file explains **why** the cost-metering system is built the way it is. `ANTIGRAVITY_SPEC.md` and `task.md` in this same folder are the living build spec and checklist — this file is their companion, covering the reasoning and decision trail that produced them, so a new reader (human or agent) doesn't have to replay the whole conversation to understand why something is the way it is.

---

## What this system does

Real-time cost enforcement, metering, and a user-facing credit system for StoneWeave's AI app builder, running entirely on Cloudflare (Workers, Durable Objects, D1, Queues, Analytics Engine, R2, Vectorize). It prevents runaway spend before it happens, records exactly what was spent and why, and sells that capacity back to users as credits.

---

## How we got here (decision trail)

1. **Started from a generic architecture** (a 4-tier gateway → ingestion → processing → storage design using LiteLLM, Kafka, ClickHouse, Postgres) — see `ai-cost-metering-architecture-guide.md`. Useful as a reference for the general shape, but not what got built.
2. **Pivoted to Cloudflare-native** once it was clear the actual stack is Workers/R2/KV, not generic cloud — Durable Objects replace Redis (and are *better* here, since single-threaded execution gives atomicity natively instead of needing a Lua script), Queues replace Kafka, D1 replaces Postgres, Analytics Engine replaces ClickHouse. See `cloudflare-native-cost-metering-guide.md`.
3. **Upgraded to a senior-architect-level design** built on two converging industry standards instead of ad-hoc field names: OpenTelemetry's GenAI semantic conventions (`gen_ai.*` attribute naming) and the FinOps Foundation's FOCUS spec (ledger/reporting shape). Added a cost-*optimization* layer (semantic caching, model routing/cascading, prompt caching) that earlier drafts didn't have, plus anomaly detection explicitly scoped as a second line of defense, never the primary control. See `ai-cost-metering-senior-architecture.md`.
4. **Consolidated into one concrete, agent-ready spec** for Google Antigravity — every placeholder from earlier drafts filled in with real Cloudflare code (Workers AI + Vectorize for the semantic cache, real Analytics Engine SQL for anomaly baselines). This is `ANTIGRAVITY_SPEC.md`, built phase by phase with acceptance criteria per phase.
5. **Replaced flat "1 action = 1 credit" with a hybrid credit system** — monthly subscription allowance + top-up purchases — after research into how Lovable, Builder.io, RapidNative, and base44 actually price this. Credits are a display layer over the existing USD ledger, not a parallel system. This is Phase 8 of the spec.
6. **Built the user-facing credit UI** — an input-bar indicator showing the two-bucket breakdown (subscription vs top-up), styled after a Google Antigravity reference screenshot you shared, redesigned to reflect the actual two-bucket backend model rather than copying Antigravity's per-model-family split.
7. **Designed the token-deduction algorithm** for multi-step agent tasks (the "agent reads 3 files, then generates" case) — then re-verified it against production practice via web research and corrected a real performance bug (O(n²) tokenization) and three real security gaps (the "uncounted tokens" disconnect attack, trusting client-supplied tenant ID, no mid-stream budget check). This is Phase 9 of the spec.

---

## Core architecture decisions (condensed — full reasoning in `ai-cost-metering-senior-architecture.md`)

| Decision | Why |
|---|---|
| Reserve-then-settle, never check-then-bill | Check-then-bill has a race window; concurrent requests can all pass budget check before any deducts |
| Atomicity via Durable Object, not a distributed lock | Single-threaded execution per tenant gives atomicity by construction — no lock-release failure mode to worry about |
| Append-only ledger, never a mutable balance column | Auditable, safely retryable, and balance is always derivable — a mutated column can't give you any of that |
| Enforcement and metering are separate consistency models | Enforcement is synchronous/strict; metering is async/eventual — conflating them puts analytics writes on the user-facing latency path for no reason |
| Cost optimization lives in the gateway, before metering | A cache hit means a reservation was never even needed — optimization prevents spend, metering only records it |
| Anomaly detection is second line of defense, never primary | It's reactive by nature; a documented $30K runaway-agent-loop incident happened specifically because a team relied on anomaly detection alone with no hard cap underneath it |

---

## The stack

| Concern | Cloudflare tool |
|---|---|
| Model calls | Workers AI / AI Gateway |
| Atomic per-tenant budget | Durable Object (SQLite storage) — `BudgetGuard` |
| Semantic cache embeddings | Workers AI `@cf/baai/bge-base-en-v1.5` |
| Semantic cache vector store | Vectorize |
| Async ingestion | Queues |
| Ledger (ACID, billing of record) | D1 |
| Analytics / anomaly baselines | Analytics Engine |
| Archival exports | R2 |

---

## The credit system

Flat per-action credits don't reflect what a request actually costs — a one-line tweak and a full rebuild shouldn't cost the user the same when they cost *you* wildly different amounts. The replacement:

- **Two buckets per tenant**: `subscription` (monthly allowance, expires on non-rollover plans) and `topup` (purchased separately, never expires).
- **Spend draws from the soonest-expiring bucket first** — subscription credits get used before top-up credits, so a user never loses money they paid for a top-up to a monthly reset.
- **`CREDIT_RATE_USD` is a cost-basis conversion, not a retail price.** It's how much real spendable provider-cost budget one credit grants internally. The margin lives entirely in what you charge for a subscription plan or top-up package *above* that cost basis — consumption itself always happens at cost basis, so the ledger stays an honest record of real spend even though what the user paid includes margin.
- **Still open: the actual value of `CREDIT_RATE_USD` and your package sizes/pricing.** This is a business decision only you can make (target margin over real provider costs) — see Phase 8's task list item for this.

---

## The token-deduction algorithm

The part that answers "how do we bill a multi-step agent task (read file, read file, generate) correctly, fast, and safely":

- **Every individual model call is its own reserve → settle cycle** — never the whole task. Growing context (the agent having read several files before generating) isn't special-cased; each step just measures and bills whatever input size it actually has at that moment.
- **Streaming is metered via delta tokenization** (tokenize only each new chunk, sum a running total, periodically re-sync to correct tiny boundary drift) rather than re-encoding the full accumulated text every chunk — this was a real O(n²) performance bug in the first draft, fixed after checking production practice.
- **Live token counting during the stream is a security control, not just a UX nicety.** A documented attack pattern ("uncounted tokens") has a client disconnect right after the last content token but before a provider's final usage event arrives, to dodge billing. Counting continuously as data arrives — never waiting solely for that final event — closes this regardless of whether the event ever shows up.
- **A hard per-task cost ceiling, independent of total account budget**, is the actual fix for a runaway agent loop — not anomaly detection (see the ADR table above), and not the account-wide budget alone, since a loop can be well within total budget while still clearly spiraling on one task.
- **Mid-stream budget re-checking**, not just a check before the step starts — a single very long generation needs its own periodic ceiling check, since the per-step check alone only catches problems *between* steps.
- **Tenant ID must be resolved server-side from an authenticated session, never trusted from client input** — this is a real, precedented attack class (Anthropic had to add explicit server-side checks after third-party tools spoofed their official client identity specifically to bypass per-token billing).
- **A coarse request-rate limit sits in front of all of this as defense in depth** — cheap insurance in case the token-based accounting is ever bypassed or wrong.
- **Still open: whether large tool outputs (e.g. full file contents read by the agent) should be truncated or summarized before re-entering context.** Tool output size directly multiplies cost per iteration — this is a product-quality decision as much as a cost one, worth deciding deliberately rather than defaulting silently.

---

## File inventory

**Research / design docs** (read for the "why," not meant to be built from directly):
- `ai-cost-metering-architecture-guide.md` — the original generic (non-Cloudflare) architecture
- `cloudflare-native-cost-metering-guide.md` — the Cloudflare-native pivot
- `ai-cost-metering-senior-architecture.md` — the OTel/FOCUS-grounded senior design, ADRs, cost optimization layer

**Build spec (the actual source of truth for implementation)**:
- `antigravity/ANTIGRAVITY_SPEC.md` — phase-by-phase, file-by-file, with real code and acceptance criteria
- `antigravity/task.md` — the matching checklist in Antigravity's native format

**Credit UI (already built, not yet wired to a real backend endpoint)**:
- `ui-updates/src/hooks/useInferenceRequest.ts` — catches the 429 budget-exhausted response as a distinct state
- `ui-updates/src/hooks/useBudgetBalance.ts` — polls a single total-balance number
- `ui-updates/src/hooks/useCreditBalance.ts` — polls the two-bucket (subscription/top-up) breakdown
- `ui-updates/src/components/budget/BudgetExhaustedBanner.tsx`
- `ui-updates/src/components/credits/CreditUsageIndicator.tsx` — the input-bar pill + popover
- `ui-updates/src/components/chat/ChatInputBar.tsx` — ties the credit indicator and tier selector into the input bar
- `chat-ui-preview.html` — a visual, backend-free preview of the above, rendered with mock data

Not part of this thread (separate concern — chat history / project file storage, not cost metering): `kv-to-d1-r2-migration-plan.md` and the `FileTree.tsx` / `CodePreview.tsx` / `useProjectBuild.ts` / `MessageBubble.tsx` components.

---

## Open decisions needing your input before these phases can be marked done

1. **`CREDIT_RATE_USD` and initial credit package sizes/pricing** (Phase 8) — a margin/business decision.
2. **`MAX_COST_PER_TASK_USD`** (Phase 9) — currently a $2.00 placeholder; needs real task-cost data to set properly.
3. **Tool-output truncation policy** (Phase 9) — affects both cost and generation quality.
4. **Which payment provider** for the top-up webhook (Phase 8's `topup-webhook.ts` is a stub pending this).

---

## Key external references (from the research behind these decisions)

- OpenTelemetry GenAI semantic conventions, FinOps/FOCUS specification — grounding for the ledger/event schema
- Lovable, Builder.io, RapidNative, base44 credit-system writeups — grounding for the hybrid subscription+top-up model
- The documented AWS Bedrock $30K runaway-agent-loop incident — grounding for treating anomaly detection as secondary, not primary
- Production LLM billing/streaming guidance (the "uncounted tokens" attack, delta tokenization, client-identity spoofing precedent) — grounding for Phase 9's accuracy/speed/security corrections

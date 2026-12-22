# StoneWeave Agent Latency Audit (read-only)

## Key facts

| # | Item | Value |
|---|------|-------|
| 1 | Runtime that serves chat | Cloudflare Worker, Hono app — `worker/src/index.ts`. Next.js has **no** route handlers (Glob `app/**/route.*` = none). |
| 2 | Agent endpoint | `POST /api/chat/:projectId` → `worker/src/routes/chat.ts:1005` |
| 3 | Provider / model | Google, model id `gemini-3.8-flash`, display "Gemini 3.8 Flash" — `worker/src/ai/provider/index.ts:22-32` |
| 4 | Thinking setting | `thinkingConfig: { thinkingLevel: "low" }` — `worker/src/ai/agent.ts:504-509` |
| 5 | Max output tokens | 16384 per step (`worker/src/ai/agent.ts:499`); summary call 4096 (`worker/src/ai/agent.ts:1223`) |
| 6 | Timeouts | `IDLE_TIMEOUT_MS = 90_000`, `MAX_RUN_TIMEOUT_MS = 240_000` — `worker/src/routes/chat.ts:801-802`. No client-side timeout. |
| 7 | Per-chunk work | tokenizer feed, whole-accumulated-text, regex on tool-input tail, phase emit, text-splitter push — `worker/src/ai/agent.ts:1091-1115` |
| 8 | Awaited before first model call | body parse, project load, KV budget, mode/tier gates, run slot, tracker, R2 `files.json`, chat history (D1+KV), register run — `worker/src/routes/chat.ts:1008-1210` |
| 9 | Model calls per message | ≤15 steps (`isStepCount(15)`) + 1 optional post-tool summary call |
| 10 | Logs | `console.*` → Worker tail / `wrangler dev` terminal. Local file `.next/dev/logs/next-development.log` (build errors only). |
| 11 | Stream transport | SSE (`hono/streaming` `streamSSE`); client reads with `fetch` body reader, not `EventSource` |
| 12 | Heartbeat | `ping` SSE every 15s — `worker/src/routes/chat.ts:856-866`. Does **not** reset idle timer. |
| 13 | Task cost ceiling | `$2.0` (`MAX_COST_PER_TASK_USD`), reservations via `BudgetGuard` DO |
| 14 | Prompt file context | **All** project files injected, no size cap — `worker/src/ai/prompts/modes.ts` `formatExistingFilesContext` |
| 15 | Hot-path persistence | R2 puts + D1 `messages` upsert + KV `project:` summary; mid-stream snapshot KV every 3s — `worker/src/routes/chat.ts:825-845` |

---

## 1. Where the agent actually runs

**Runtimes found:**
- Cloudflare Worker — `worker/src/index.ts`. Routes registered: `/api/projects`, `/api/chat`, `/api/agent/stop/:runId`, `/api/budget`, `/api/projects/:projectId/versions`, `/api/projects/:projectId/design-spec`, `/api/billing/paddle`, `/api/migration`, `/api/cost/*`, `/webhook/paddle`, `/health` (`worker/src/index.ts:53-199`).
- Next.js app — **no** route handlers. It serves pages only.
- Pages Functions — NOT FOUND (no `functions/` dir).

**One message, browser → saved:**
1. `handleSendMessage` → `streamTurn` → `fetch(`${WORKER_URL}/api/chat/${projectId}`)`, body `{ message, model, images, mode, approvedPlan, runId }` — `app/(app)/project/[projectId]/page.tsx:1082-1100`.
2. Worker `authMiddleware` + rate-limit middleware (`worker/src/index.ts:109-135`).
3. `chatRouter.post("/:projectId")` handler (`worker/src/routes/chat.ts:1005`).
4. `streamAgentRun` (`worker/src/routes/chat.ts:720`) → `runCodingAgent` (`worker/src/ai/agent.ts:635`).
5. `createStoneWeaveAgent` → `agent.stream()` → provider stream loop.
6. Events → `writeAgentEvent` → `stream.writeSSE`; snapshots → KV; final → `persistTurnOutputs` → `saveMessage` (D1 + R2 + KV).
7. Client `consumeAgentSseStream` (`lib/chat-stream.ts:695`) → reducer `applyEventToMessage`.

**Local vs deployed:** both possible. Front end picks URL from `NEXT_PUBLIC_WORKER_URL` (env), else `http://localhost:8787` / `http://127.0.0.1:8787` — `lib/api-client.ts:10-18`. `.env.example` sets `NEXT_PUBLIC_WORKER_URL=http://localhost:8787`. Worker dev script: `"dev": "wrangler dev --env-file ../.env.local"` (`worker/package.json:7`). This matches your metrics: if the browser points at a local worker, the deployed Worker sees no chat HTTP traffic.

**Wrangler config** — `worker/wrangler.jsonc`:

```
name: stone-weave-worker  main: src/index.ts  compatibility_date: 2024-06-17
compatibility_flags: ["nodejs_compat"]
vars: FRONTEND_URL=https://stoneweave.vercel.app, PADDLE_ENVIRONMENT=live, PADDLE_BILLING_ENABLED=false
bindings: METADATA(KV), FILES+ARCHIVE_BUCKET(R2), DB(stonewaves, D1), AI, SEMANTIC_CACHE(Vectorize),
          BUDGET_GUARD(DO BudgetGuard), COST_EVENTS(Queue cost-events), ANALYTICS(dataset cost_usage)
crons: ["*/5 * * * *", "0 0 * * *"]   // 288/day == your scheduled count
```

No `routes`, no `limits`, no `cpu_ms` in this file.

**Front end URL choice:** `getWorkerUrl()` — env `NEXT_PUBLIC_WORKER_URL`, else localhost/127.0.0.1:8787. No Next.js proxy/rewrite (`next.config.ts` has headers only, no `rewrites`).

---

## 2. Model provider calls

**Provider/SDK:** Google via `@ai-sdk/google` (`createGoogleGenerativeAI`), wrapped by Vercel AI SDK v7 `ToolLoopAgent`. Registry also has Anthropic/DeepSeek/OpenAI. **No** aggregator/gateway/OpenRouter in the agent path (the AI SDK "gateway" package is present as a transitive dep but not used by chat).

**Model per mode/tier** (`worker/src/ai/provider/index.ts:21-111`): registry is flat; default `gemini-3-8-flash`. `DEFAULT_MODEL = "gemini-3-8-flash"` (`worker/src/ai/provider/index.ts:113`). Modes (ask/plan/agent) pick *prompts*, not model IDs; tier gate is `canUseModelTier`. Model ID used for your case: `gemini-3.8-flash`.

**Agent call params, exactly as built** — `worker/src/ai/agent.ts:494-511`:

```
stopWhen: isStepCount(15),
maxOutputTokens: maxOutputTokens || 16384,        // provider default if absent: N/A (set)
providerOptions: {
  anthropic: { cacheControl: { type: "ephemeral" } },
  google: { thinkingConfig: { thinkingLevel: "low" }, streamFunctionCallArguments: true },
}
```

- temperature: **absent** (provider default).
- tools: readFile, listFiles, writeFile, deleteFile, optional ask_user.
- stream flag: yes (`agent.stream`, not `generate`).
- safety settings: **absent**.
- response format: **absent**.
- thinking budget/effort number: **absent** — only `thinkingLevel: "low"`.

**Timeouts / aborts / retries:**
- `IDLE_TIMEOUT_MS = 90_000` and `MAX_RUN_TIMEOUT_MS = 240_000`, both abort with reason `"timeout"` (`worker/src/routes/chat.ts:804-823`).
- `abortSignal: controller.signal` passed into `agent.stream` (`worker/src/ai/agent.ts:977-986`).
- SDK-internal retries: not set in repo → SDK default (I did not verify the default; NOT FOUND in repo).
- Rate limit: `guard.checkRateLimit(`api:${userId}`, 120, 60_000)` (`worker/src/index.ts:118`).
- Other `AbortSignal.timeout`: paddle 10_000 & 5_000, pricing 5000 (not agent path).

**Repo search for 90 / 90000 / 1.5*60:** matches for `90` as a duration are only `worker/src/routes/chat.ts:801` `IDLE_TIMEOUT_MS = 90_000`. No `1.5 * 60`. Other hits (`10_000`, `5_000`, `5000`) are Paddle/pricing.

**"Thought for Ns":** measured **client-side** from wall-clock. On `phase_end` thinking:

```js
reasoningDuration = Math.max(1, Math.round((now - steps[i].startedAt) / 1000));
```

(`lib/chat-stream.ts:504-517`). On reload it is recomputed from persisted step timestamps: `Math.max(1, Math.round((step.endedAt - step.startedAt)/1000))` (`lib/editor/message-parts-adapter.ts:276-291`). `startedAt` is set server-side (`applyServerAgentEvent`, `now = Date.now()`) when `phase_start("thinking")` fires. Rendered at `components/editor/thought-block.tsx:39-41`.

So "Thought for 90s" = the server-side thinking phase lasted ~90s. Two identical 90s = a fixed timeout, not variable model latency.

---

## 3. Prompt size and composition

**Agent prompt order** (`worker/src/ai/prompts/compose.ts:146-165`) — static first (caching), then per-project:

1. `ROLE_DEFINITION` 2. `AGENT_TECH_STACK_V1` 3. `OUTPUT_FORMAT_RULES` 4. `CODE_QUALITY` 5. `AGENT_COMPLETENESS_V1` 6. `AGENT_MOCK_DATA_V1` 7. `RECOMMENDED_DEPENDENCIES` 8. `AGENT_EXECUTION_REMINDER_V1` 9. `FOLLOWUP_RULES` 10. `designText` (design guides) 11. `specSection` 12. `workSection` 13. `planSection` 14. `context` (existing files).

**Sizes (chars):** design-guide-v1/plan.ts=11148, agent.ts=9832, modes.ts=7814, compose.ts=7111, agent-base-v1.ts=5817. Token estimates: no per-part tokenizer count in repo (NOT FOUND); a tokenizer exists (`js-tiktoken`) but is used only for metering output, not prompt sizing.

**Files:** `formatExistingFilesContext` injects **all** project files, **no size cap** (`worker/src/ai/prompts/modes.ts`). Tool `readFile` reads one file per call, capped at 1MB; workspace capped 50MB (writeFile).

**History:** `prepareChatHistory` — `MAX_MESSAGE_PAIRS = 10`, `MAX_SUMMARY_LENGTH = 500`, `compressChatHistory` `summarizeAfter = 6`, `stripFileTagsForHistory`, `truncateMessage` (`worker/src/ai/system-prompt.ts`).

**Stability:** static blocks first (good for caching). Per-project sections follow in fixed order. Volatile items (timestamps, random ids) are NOT in the prompt — they appear in storage/messages, not the system prompt. Tool order is defined statically by `resolveTools`. No random reordering found.

---

## 4. Agent loop and tools

**Loop:** `runCodingAgent` (`worker/src/ai/agent.ts:635`) → `ToolLoopAgent` with `stopWhen: isStepCount(15)`. One user message → **≤15 model calls**, plus one optional post-tool summary call (`summaryMaxOutputTokens = Math.min(modelConfig.maxOutputTokens, 4096)`, `worker/src/ai/agent.ts:1188-1282`).

**Tools** (`worker/src/ai/agent.ts:193-482`):
- `readFile` — one file per call (uses `filterFileContent`/`compactToolOutput`).
- `listFiles` — no args.
- `writeFile` — 1MB/file, 50MB workspace.
- `deleteFile` — protected list.
- `ask_user` — optional (flag-gated), execute-less.

**Parallelism:** multiple files = one `writeFile` call **per file** (no batch). `onToolExecutionStart` counts tool calls (`worker/src/ai/agent.ts:983-985`). SDK may run independent tool calls concurrently; repo does not serialize them.

**Between model calls** (`prepareStep`, `worker/src/ai/agent.ts:811-870`): per-step `maxOutputTokens` clamp, budget `reserveStep`, `settleStep` with usage. All awaited.

**Stop:** `isStepCount(15)`; end-reason mapping `worker/src/ai/agent.ts:1327-1341`:

```js
let endReason = adapter.mapFinishReason(lastFinishReason);
if (stepsCount >= 15 && lastFinishReason === "tool-calls") { endReason = "tool_use_limit"; ... }
else if (endReason === "max_output_tokens") { endMessage = "Response was cut off at maximum output length."; retryable = true; }
else if (endReason === "content_filter") { ... }
```

On output limit it stops with `max_output_tokens` and the "cut off" message (Retry / Summarize buttons — see §5).

---

## 5. Server-side stream handling

**Read + forward:** `for await (const part of streamResult.fullStream)` (`worker/src/ai/agent.ts:991`); each part normalized by `adapter.normalizeStreamPart`; deltas go through `onChunk`/`emitPhaseDelta` → the route's `writeAgentEvent` → `stream.writeSSE` (`worker/src/routes/chat.ts:825-845`).

**Per-chunk operations** (`worker/src/ai/agent.ts:1091-1116`):
- `meter.feed(text)` — tokenizer on the new chunk (O(n) per chunk; full resync every 50 chunks, `RESYNC_EVERY_N_CHUNKS = 50`).
- `fullResponse = meter.getAccumulatedText()` — grows with response.
- `proseAfterLastTool += text` — grows.
- budget check `wouldExceedCeilingMidStream`.
- tool-input path regex on `entry.tail` (kept to last 1024 chars — `worker/src/ai/agent.ts:1056-1057`).
- `onChunk` + `textSplitter.push`.
- Per SSE event, `writeAgentEvent` also persists a snapshot when `phase_start`/`phase_end` or every 3000ms.

Work that grows with length: accumulated text, prose buffer, token counting. Not whole-text JSON.parse per chunk (files parsed at end).

**Response headers** (hono `streamSSE`, `worker/node_modules/hono/dist/helper/streaming/sse.js:57-60`):

```
Transfer-Encoding: chunked
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive
```

No `Content-Encoding`. Keepalive: `ping` every 15s (`worker/src/routes/chat.ts:856-866`) — keeps the client/tunnel alive but does **not** reset the server idle timer (only `writeAgentEvent` resets it, `worker/src/routes/chat.ts:838`).

**Handled cases:**
- provider error mid-stream: `part.type === "error"` → throw (`worker/src/ai/agent.ts:996-1001`); caught in route → `mapRunErrorToDoneEvent` (`worker/src/routes/chat.ts:949-984`).
- finish reason length/safety: `mapFinishReason` (gemini maps `MAX_TOKENS`→`max_output_tokens`, `SAFETY`/`RECITATION`→`content_filter`).
- empty responses / disconnect: `stream.onAbort` → abort `"connection_lost"` (`worker/src/routes/chat.ts:847-854`).
- "unknown" label: `const reason = mapped.reason || "unknown"` (`worker/src/routes/chat.ts:667`); fallback label in `worker/src/ai/events.ts:107` and `lib/agent-stream-reasons.ts:133-140`.

**"Response was cut off" card:** message text at `worker/src/ai/agent.ts:1335-1337`; label map `lib/agent-stream-reasons.ts:70-77`. Buttons `components/editor/message-bubble.tsx:383-406`:
- "Summarize & continue" (shown for `context_length_exceeded` or `max_output_tokens`) → sends `"Summarize our progress so far concisely and continue from where we left off."` (`app/(app)/project/[projectId]/page.tsx:1359-1366`).
- "Retry" (`retryable`) → replays stored turn params (`app/(app)/project/[projectId]/page.tsx:1322-1353`).

**Background work:** persisted snapshot via `void persistCurrentSnapshot(false)` (fire-and-forget, `worker/src/routes/chat.ts:834`). Before streaming starts, everything in §8 awaits (project load, budget, run slot, R2 files, history). No `waitUntil` found (NOT FOUND).

---

## 6. Browser-side stream handling

- Reader: `response.body.getReader()` + `TextDecoder` manual SSE frame parser (`lib/chat-stream.ts:695-838`). Not `EventSource`. `eventsource-parser@^3.1.0` is a dependency but this path hand-parses.
- Update: per event `onEvent` → `applyEventToMessage`; stream state reducer appends deltas (`content + event.text`, `reasoning + event.text`, arrays rebuilt). No throttling/batching found. On any `done`/error it may recompute the whole message parts list.
- Errors/aborts/timeouts: on read error or EOF without terminal `done`, it synthesizes `connection_lost` (or `user_stopped`/`superseded`) (`lib/chat-stream.ts:794-835`). `ping` frames ignored (`lib/chat-stream.ts:734-736`).
- Client timeouts: **none** on the fetch. Only a rate-limit auto-retry `setTimeout` (`app/(app)/project/[projectId]/page.tsx:1195`). `signal: abortController.signal` is only aborted by user stop.

---

## 7. Cost and budget controls in the request path

Order in `POST /api/chat/:projectId` (all before the first model call unless noted):
1. `getBudgetInfo` (`worker/src/routes/chat.ts:1088`) — KV + BudgetGuard DO + D1.
2. `canUseMode` / `canUseModelTier` (1089/1103).
3. `rejectIfReadOnly` (1115).
4. `enforceFreeTierGate` (1124).
5. `beginRunGate` (1175) → `acquireRunSlotOr429` (1179) — max concurrent runs.
6. `new TaskCostTracker(...)` (1189) — ceiling, `{ isFreeTier }`.
7. During stream: `reserveStep`, `settleStep`, `wouldExceedCeilingMidStream`, `BudgetExceededError`, `TaskCeilingExceededError` (`worker/src/ai/agent.ts:1044-1051`).

**Semantic cache / routing: NOT in the agent path.** They run only in `/api/cost/inference` → `handleInferenceRequest` (`worker/src/index.ts:164-193`, `worker/src/cost/gateway.ts`). The agent chat path does not call them.

**Can end a stream/loop:** `TaskCeilingExceededError` → pauses task (`pausedTask`, KV `paused-task:${taskId}` TTL 3600, `worker/src/routes/chat.ts:958-979`); `budget_exhausted` → done event + card (`worker/src/routes/chat.ts:1127-1174`); user sees "Plan limit reached" / pause card.

**Usage records:** emitted to `COST_EVENTS` queue, awaited (`worker/src/cost/task-tracker.ts:215-216`); free-tier spend written via `recordFreeTierSpendMicroUsd`.

---

## 8. Persistence on the hot path

Reads (before stream):
- KV `project:` summary (`worker/src/services/storage.ts:165`).
- R2 `${projectId}/v${version}/files.json` → `.json()` (`worker/src/routes/chat.ts:1197-1205`).
- Chat history D1 + KV (`loadProjectChatHistory`, `worker/src/routes/chat.ts:1207`).

Writes:
- KV `flags:{projectId}` reads (`worker/src/services/feature-flags.ts`).
- Mid-stream snapshot KV every 3s / phase boundary, `void` (not awaited) (`worker/src/routes/chat.ts:829-835`).
- `run-meta:${runId}` KV TTL 300 (`worker/src/ai/run-registry.ts`).
- On success: `persistTurnOutputs` → `saveMessage`: R2 puts (per file + manifest + legacy files.json) + D1 `messages` upsert + KV `project:${projectId}` (`worker/src/services/storage.ts:198-316`). Awaited.
- Paused task KV on ceiling (`worker/src/routes/chat.ts:970-974`).

---

## 9. Logging and existing evidence

- `console.error("[chat] AI generation error:", error)` (`worker/src/routes/chat.ts:950`); `console.error("[agent] Failed settling partial task on error:", ...)` (`worker/src/ai/agent.ts:1321`); `console.warn` on snapshot/summary failures.
- Finish reason IS recorded: `lastFinishReason` from `part.finishReason` (`worker/src/ai/agent.ts:1084-1088`) → `mapFinishReason`.
- Token usage IS recorded: `toUsageDetail`/`normalizeProviderUsage` → cost events; `settleStep` (`worker/src/ai/agent.ts:1124-1135`). Thinking tokens specifically: NOT FOUND as a separate field.
- Log destination: Worker tail (deployed) or `wrangler dev` terminal (local).
- Local files: `.next/dev/logs/next-development.log` — contains only build/`Module not found: Can't resolve '@/components/ui/bubble'` errors, no agent timings. No other logs/traces found (searched repo for `*.log`).

---

## 10. Configuration and dependencies

**Env var names** (values redacted). Front end: `NEXT_PUBLIC_WORKER_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL`, `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL`, `NEXT_PUBLIC_NEW_MESSAGE_UI`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`. Worker: `CLERK_JWKS_URL`, `CLERK_ISSUER`, `FRONTEND_URL`, `NEXTJS_ENV`, `PADDLE_ENVIRONMENT`, `PADDLE_BILLING_ENABLED`, `PADDLE_CLIENT_TOKEN`, `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `PADDLE_WEBHOOK_ALLOW_LOCAL_SANDBOX_WITHOUT_CF_IP`, `PADDLE_*_PRICE_ID`, `OPENAI_API_KEY`, `GOOGLE_AI_API_KEY`, `DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY`, `USE_SPLIT_STORAGE`.

**Dependencies:**
- Root: `next@16.2.9`, `react@19.2.4`, `react-dom@19.2.4`, `ai@^7.1.1`, `eventsource-parser@^3.1.0`, `streamdown@^2.8.0`, `tokenlens@^1.3.1`, `@clerk/nextjs@^7.12.2`, `typescript@^5`, `vitest@^3.2.7`.
- Worker: `ai@^7.0.16`, `@ai-sdk/google@^4.0.8`, `@ai-sdk/anthropic@^4.0.8`, `@ai-sdk/deepseek@^3.0.5`, `@ai-sdk/openai@^4.0.8`, `hono@^4.12.25`, `js-tiktoken@^1.0.21`, `jose@^6.2.3`, `wrangler@^4.73.0`, `@cloudflare/workers-types@^4.20260617.1`, `typescript@^6.0.3`.

**Cloudflare plan:** not determined from config (NOT FOUND). `compatibility_date: 2024-06-17`, `nodejs_compat`. No CPU/duration limit configured in `wrangler.jsonc`. The 288 scheduled runs/day match `*/5 * * * *`.

---

## 11. Tests and known problems

**Streaming/loop tests:** `worker/test-agent-streaming.ts` covers adapter finish-reason mapping (`MAX_TOKENS`→`max_output_tokens`, `SAFETY`→`content_filter`), SSE consumption → `connection_lost`, run registry stop/supersede, server snapshot. Root `tests/*` are UI tests. **No test asserts the 90s idle timeout.**

**Term hits:**
- `cut off` / `maximum output`: `worker/src/ai/agent.ts:1336`, `lib/agent-stream-reasons.ts:72`, `worker/src/ai/events.ts:90`.
- `timeout`: `worker/src/routes/chat.ts:801-823`, `worker/src/ai/events.ts:102`, paddle/pricing.

**Directly relevant comment** — `worker/src/ai/agent.ts:501-508`:

```
// Keep Gemini thinking lightweight & stream function call arguments so
// multi-file writeFile steps don't stall silently for 30-60s+.
```

`TODO` / `FIXME`: none in `worker/src` (NOT FOUND).

---

## 12. Your assessment

### (a) Minutes before any action appears
1. **Huge prompt / long thinking phase. All project files injected with no cap** (`worker/src/ai/prompts/modes.ts` `formatExistingFilesContext`) + `thinkingLevel: "low"` but no budget cap. Gemini can spend a long time reasoning before the first tool call. Evidence: §3, §2. Confidence: **medium**.
2. **Provider latency / model stall with `streamFunctionCallArguments`** — the code itself warns about "multi-file writeFile steps don't stall silently for 30-60s+" (`worker/src/ai/agent.ts:501-508`). Confidence: **medium**.
3. **Awaited pre-call work is serial and heavy** — project load, KV budget, DO run slot, R2 `files.json` fetch+parse, D1+KV history all await before the first model call (§8). Usually seconds, not minutes. Confidence: **low**.
4. **Prompt caching only applies to Anthropic** (`cacheControl`), not Google — each request re-sends the full static prompt; no cache hit for Gemini. Evidence: `worker/src/ai/agent.ts:504-506`. Confidence: **low**.
5. **Per-chunk tokenizer + growing `fullResponse`** adds CPU per chunk, worsening as output grows. Evidence: `worker/src/ai/agent.ts:1097-1103`. Confidence: **low**.

### (b) Streams stop after long "Thought for 90s"
1. **Idle timeout `IDLE_TIMEOUT_MS = 90_000` aborts when no model event arrives for 90s** — reset only by `writeAgentEvent` (model events), NOT by the 15s ping. Directly produces reason `"timeout"` and a thinking phase of ~90s. **Identical 90s across two turns = fixed timeout, not variable latency.** Evidence: `worker/src/routes/chat.ts:801-823`, `:838`, `:856-866`. Confidence: **high**.
2. **`MAX_RUN_TIMEOUT_MS = 240_000`** caps a whole run regardless of progress. Evidence: `worker/src/routes/chat.ts:802`. Confidence: **medium** (produces 240s, not 90s).
3. **Long reasoning with no streamed reasoning deltas** (provider emits nothing while thinking) → idle timer fires at 90s. Evidence: `worker/src/ai/agent.ts:1094-1095` requires deltas to reset. Confidence: **medium**.
4. **"Thought for 90s" computed from server-side `endedAt - startedAt`**; an abort sets `endedAt=now`, producing exactly the elapsed idle time. Evidence: `lib/editor/message-parts-adapter.ts:278-281`, events done handler. Confidence: **medium**.
5. **`max_output_tokens` at 16384** cuts long outputs ("Response was cut off"). Distinct from the 90s case. Evidence: `worker/src/ai/agent.ts:499`, `:1335-1337`. Confidence: **low** for the 90s symptom.

### Suspects (noted, not fixed)
- The 15s `ping` keeps the connection alive but does not reset the 90s idle timer — a long silent provider stretch is aborted even though the socket is healthy (`worker/src/routes/chat.ts:856-866` vs `:838`).
- All project files are injected into the prompt with no size cap (`worker/src/ai/prompts/modes.ts` `formatExistingFilesContext`).
- Prompt caching is Anthropic-only; Gemini requests pay full prompt cost every turn (`worker/src/ai/agent.ts:504-506`).
- Per-chunk `fullResponse = meter.getAccumulatedText()` and `proseAfterLastTool += text` grow unbounded within a step.
- Local dev log contains a persistent unresolved import error: `Can't resolve '@/components/ui/bubble'` (`.next/dev/logs/next-development.log`).
- `thinkingLevel: "low"` is the only thinking control; no thinking-token budget or effort value is set.

### Could not determine (and what would settle it)
- Whether the browser in the failing session points at the local or deployed Worker. Settle: the browser's Network tab (request URL) or the value of `NEXT_PUBLIC_WORKER_URL` in the running build.
- Whether the 90s stall is provider latency or the idle abort in the specific failing turns. Settle: Worker tail logs around the incident — `[chat] AI generation error:` with the abort reason, plus per-event timestamps.
- Cloudflare plan (free/paid) and any account-level CPU/duration limit. Settle: `wrangler whoami` / dashboard plan page (not in repo).
- AI SDK default retry behavior. Settle: the pinned `ai@7` docs/source (not read here).

Report produced read-only. I changed nothing — no file created, edited, deleted or renamed; no command that touched the network or a paid model was run.

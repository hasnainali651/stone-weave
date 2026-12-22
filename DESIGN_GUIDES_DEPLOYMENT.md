# Design Guides — Deployment Plan (Checkpoint F)

Rollout plan for the `designGuides` feature, per DESIGN_GUIDES_INTEGRATION.md §9.
Every claim below reflects the code as of this checkpoint. Status: **staging-ready,
not enabled anywhere.**

---

## 1. What ships

| Piece | Where | State |
|---|---|---|
| Guide modules (Plan, Agent, condensed) | `worker/src/ai/guides/design-guide-v1/` | ✅ composed, tested |
| Prompt composition (flag-gated) | `worker/src/ai/prompts/compose.ts` | ✅ flag-off byte-identical |
| Spec storage (append-only) | `worker/src/services/design-spec-store.ts`, migration `0009_design_specs.sql` | ✅ table + routes live |
| Routes: get / save-from-plan / revise / approve | `worker/src/routes/design-specs.ts`, mounted in `worker/src/index.ts` | ✅ flag-off answers 404 |
| Spec injection into Agent prompt | `worker/src/ai/agent.ts` (latest **approved** spec) | ✅ flag-and-mode gated |
| Eval harness (offline) | `worker/src/ai/evaluation/*` | ✅ in `npm test` |
| Eval paid smoke (opt-in) | `worker/design-eval-smoke.ts` → `npm run eval:smoke` | ⚠️ never fired against a live model |
| Choice cards (ask_user) | existing `ask_user` tool + cards | ✅ pre-existing, depends on flags |
| Token editor UI | — | ❌ deferred (Checkpoint E scope choice) |

## 2. Pre-flight (do before any flag-on project)

1. **Migrate D1.** `design_specs` is migration `0009`, additive (`CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` only — no risk to existing tables):
   ```
   cd worker
   npx wrangler d1 migrations apply stonewaves --remote
   ```
   Verify: `npx wrangler d1 execute stonewaves --remote --command "SELECT name FROM sqlite_master WHERE name='design_specs'"`.
2. **Fire the paid smoke once.** It composes a real flag-on Plan prompt, runs a real model, parses the spec, audits it, and meters cost with the existing pipeline. Hard cap `$2` (env-overridable):
   ```powershell
   $env:DESIGN_EVAL_SMOKE = "1"; $env:GOOGLE_AI_API_KEY = "<key>"; npm run eval:smoke
   ```
   Record: parse reason, audit findings, cost per request. Do not flip any flag until this passes with `reason: "ok"` and cost within the per-task ceiling.
3. **Budget headroom.** Flag-on prompts add ~1.8–2.3K tokens over baseline (measured, o200k_base: Agent 1631 → 3425–3779; Plan 692 → 2453). Confirm the per-task cost ceiling absorbs a first build with the longer prompt (integration note §5).
4. **Confirm precedence cache.** Static content (base rules + guide) is emitted before spec/plan/files, so provider prefix caching covers the guide. Verify one cache-read bill on the smoke run's second request.

## 3. How enablement works

- Flag = per-project KV record `flags:{projectId}` (`worker/src/services/feature-flags.ts`). Absent/malformed → all off. `askUser` depends on `designGuides` (both must be on).
- **There is no user-facing toggle yet**: `setProjectFeatureFlags` has no route caller. Enablement is operational:
  ```
  npx wrangler kv key put "flags:PROJECT_ID" '{"designGuides":true}' --binding METADATA --remote
  ```
  (Read-verify with `kv key get`. `askUser` can be added to the same JSON when choice cards are wanted.)

## 4. Staged rollout (§9 order)

| Stage | Scope | Success signal | Rollback |
|---|---|---|---|
| 0 | Migration + smoke | Table exists; smoke passes | n/a (inert) |
| 1 | **One internal/new project**, designGuides on | First build looks spec-driven; audit findings tracked | Delete the KV key → instant production behavior |
| 2 | **New projects only**, owner opt-in | Eval corpus scores ≥ baseline; no cost-anomaly alerts | Same |
| 3 | **Existing projects opt-in** (owner request) | 2-week review per §9.7 | Same |
| 4 | Token editor UI + a flags route | — | separate checkpoint |

Existing projects keep their current behavior until their owner opts in — that is the default, not a migration step. Every stage rolls back by deleting one KV key; nothing else is stateful except append-only spec rows, which are inert with the flag off.

## 5. Monitoring during rollout

- **Cost:** existing metering already covers flag-on traffic (`normalizeProviderUsage` / budget guard / anomaly detection). Watch per-project spend for the flag-on cohort vs baseline; the condensed checklist keeps small edits ~35% cheaper than full-guide edits (measured: 2221 vs 3425 tokens).
- **Quality:** run the 10-request eval corpus per guide version; track `averageByGuideVersion` so any guide edit is compared against the last (§6: diversity review every few months).
- **Spec integrity:** `design_specs` is append-only; a stuck project is debugged by `SELECT * FROM design_specs WHERE project_id = ? ORDER BY version DESC`.

## 6. Known gaps (explicit, non-blocking)

1. **Condensed checklist always sent with a stored spec on small edits** — correct per §5, but it is unmeasured against real edits until stage 1.
2. **`FOLLOWUP_RULES` dropped in flag-on Plan** — pre-existing composition decision from the guide swap; revisit before stage 2 if plan-mode follow-ups regress.
3. **Tailwind runtime gap** — `default-project.ts` has no `@tailwind` directives; preview loads Tailwind via CDN. Guides assume token CSS in `src/index.css`, which works through the CDN path, but this must be verified once on the stage-1 project.
4. **Token editor UI absent** — spec revisions go through the API only; users cannot self-serve tweaks until checkpoint/UI work resumes.
5. **Paid smoke unexecuted** — the harness is verified offline (13 checks) but has never touched a live model.

## 7. Two-week review (§9.7)

Compare, for the flag-on cohort: eval scores per criterion, audit-finding rates, cost per first build vs baseline, spec-revision frequency. Then adjust the guides (bump to `design-guide-v2`, never edit v1 in place — versions are compared, not mutated).

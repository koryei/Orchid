# Orchid

Open-source monorepo generating zero-dependency TypeScript SDKs (`< 15 KB` gzipped), semantic MCP servers with strict Zod schemas, cross-API MCP workflows, and stateful chaos mock HTTP test suites from **10,000+ validated public OpenAPI 3.x specifications**—engineered to clear **1 Trillion+ productive tokens in 50 hours** within a **3,250 RPM** ceiling across 13 SubQ `subq-savant-1.4` API keys (`SUBQ_API_KEY_1`–`SUBQ_API_KEY_13`).

## 1 Trillion+ Token Architecture (3,250 RPM Budget Split)
At 3,250 RPM over 50 hours (`9.75M` theoretical max requests), crossing **1.0T tokens** requires averaging **> 103,000 tokens per request**. Leveraging `subq-savant-1.4`'s 4M-token context window, Orchid splits its 3,250 RPM pool across two complementary zero-waste engines:

1. **Multi-Spec Sidecar Burner (`sidecar_burner.py`) — ~2,600 RPM (`~43.3 req/sec`), 900 Async Workers:**
   - Loads `SUBQ_API_KEY_1`..`SUBQ_API_KEY_13` from `keys.env` (with `.env` fallback) and round-robins across all 13 keys with adaptive per-key `429 Retry-After` exponential backoff.
   - Packs **10–15 domain-aligned OpenAPI 3.x specs (~250k–400k real input tokens/batch)** per prompt—zero dummy padding, zero filler.
   - Generates three structured, disk-persisted engineering artifacts per batch:
     1. **Cross-API Semantic MCP Workflows** (`packages/_workflows/<batch-id>/mcp.ts`): Multi-service MCP workflow tools with strict Zod schemas chaining real endpoints across the batched APIs.
     2. **Per-API Adversarial Chaos Vectors** (`packages/<api-name>/fixtures/adversarial_vectors.json`): 12 adversarial edge cases per API (`429 Retry-After` jitter, OAuth refresh mutex races, cursor/offset drift, truncated `ReadableStream` chunks, malformed JSON, timeouts, CRLF/path-traversal/prototype-pollution vectors).
     3. **Shared Primitive Deduplication Plan** (`packages/_workflows/<batch-id>/dedup_plan.json`): Concrete `@factory/core` extraction and tree-shaking actions keeping every individual SDK strictly `< 15 KB` gzipped.
   - **100% Idempotent:** Skips any batch whose outputs already exist on disk so restarts never waste tokens.
   - **Continuous Multi-Pass Coverage:** After Pass 1 completes all same-domain clusters across the 10,000 specs, Pass 2+ synthesizes deterministic cross-domain integration batches (e.g., Auth + Payments, Cloud Infra + Security/IAM) for the full 50-hour window.

2. **Atrui Autonomous Builder & QA Swarm (`atrui start --workers 60`) — ~650 RPM Headroom:**
   - Runs 60 concurrent isolated `git worktree` workers (`--max-concurrent-tests 6 --ticket-cap -1 --no-breakers --no-stage`) fed continuously by `scripts/wave_feeder.py`.
   - Builds, typechecks (`tsc --noEmit`), tests (`bun test`), verifies 100% OpenAPI endpoint parity, enforces `< 15 KB` gzipped bundles, and merges verified commits directly onto `main`.

## Live Telemetry & Shadow-Cost Receipt (`TELEMETRY.json`, `SIDECAR_LIVE.md`, `FINAL_RECEIPT.md`)
`receipt.py` runs continuously (`--watch --interval 10`) alongside `sidecar_burner.py` to combine Atrui's SQLite ledger (`.atrui/pool.db`), sidecar state (`.atrui/sidecar_state.json`), `git log` velocity, and package bundle health into `TELEMETRY.json` and `SIDECAR_LIVE.md` every 10 seconds:
- **Total Tokens Processed** (fresh input, cached input, output) + exact `% toward 1.0T` + `tokens/sec` + ETA.
- **Shadow API Cost ($USD)** at list pricing (`$0.10/1M` fresh input, `$0.01/1M` cached input, `$0.50/1M` output) vs. `$0.00` actual promo spend + **50-hour projected equivalent value**.
- **Live Git Velocity:** `commits/min` and `commits/hr`.
- **Pipeline Health:** Promoted packages (`< 15 KB` gzipped + passing `tsc --noEmit` & `bun test` + zero `TODO`s), average gzipped size, cross-API workflows, adversarial fixture suites, and quarantined broken upstream specs.
- `receipt.py --final` writes `FINAL_RECEIPT.md` summarizing total verified SDKs, average gzipped bundle size, total tokens burned, and equivalent dollar value saved.

## Non-Negotiable Quality & Anti-Slop Rules
Every worker MUST obey these rules—`scripts/verify_milestone.mjs` rejects any violation:
1. **Zero Placeholders or Stubs**: Never stop early. Zero `TODO`, `FIXME`, `XXX`, `HACK`, `not implemented`, `NotImplemented`, stub ellipsis (`...`), `: any`, `as any`, `<any>`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`, or skipped tests (`test.skip` / `it.skip` / `test.todo`).
2. **100% OpenAPI Endpoint Parity**: Every `(METHOD, path)` defined in `specs/valid/<slug>.json` MUST be implemented in BOTH:
   - The zero-dependency TypeScript SDK (`packages/<slug>/src/client.ts`) with exported `SDK_ENDPOINTS` manifest (`Array<{ method: string; path: string; operationId: string }>`) and typed methods using pure Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) with zero runtime npm dependencies.
   - The semantic MCP server (`packages/<slug>/src/mcp.ts`) with exported `MCP_TOOLS` (strict Zod input schemas, descriptions, and real handlers wired to the SDK client covering 100% of endpoints).
3. **Strict Compile, Test, and Bundle Gates**:
   - `tsc --noEmit` exits 0 under strict TypeScript (`tsconfig.base.json`).
   - `bun test` exits 0 with zero skipped tests.
   - Minified gzipped bundle of `src/client.ts` is strictly `< 15 KB` (`< 15360` bytes; `< 5 KB` / `< 5120` bytes for the `sub5kb` wave).

## Commit Integrity Rules (Mechanically Enforced)
1. **One Commit = One Complete Package Milestone**: Only merge when an entire discrete deliverable passes all checks (`feat(<slug>): ...`, `test(<slug>): ...`, `perf(<slug>): ...`, `refactor(<slug>): ...`, `fix(<slug>): ...`). Never split into per-file or per-function micro-commits.
2. **Mandatory Meaningful Diff Gate**: `verify_milestone.mjs` inspects the git diff and rejects any commit that is purely comments/formatting or fails to prove a measurable improvement (net-new verified package/test suite, strictly higher passing test count, `>= 5%` gzipped bundle reduction, `>= 50%` LOC reduction, or `>= 5x` ops/sec throughput gain).
3. **Strict Anti-Slop & Parity Check**: Every commit passes `tsc --noEmit`, `bun test`, `< 15 KB` gzipped bundle, zero `TODO`/`any`/`@ts-ignore`, and 100% OpenAPI endpoint coverage against `specs/valid/<slug>.json`.
4. **Natural Pace Over Artificial Targets**: Focus exclusively on real, auditable packages and verified optimizations.

## Package Layout (`packages/<slug>/`)
- `package.json` — `"type": "module"`, zero runtime dependencies for SDK (`zod` allowed only for MCP server schemas), workspace ref `@factory/core` allowed for shared abstractions.
- `tsconfig.json` — extends `../../tsconfig.base.json`.
- `src/client.ts` — Zero-dependency SDK client + `export const SDK_ENDPOINTS`.
- `src/mcp.ts` — Semantic MCP server + `export const MCP_TOOLS` (Zod schemas).
- `src/index.ts` — Clean re-exports of client, types, and MCP server.
- `fixtures/adversarial_vectors.json` — 12+ adversarial chaos test vectors generated by `sidecar_burner.py`.
- `test/*.test.ts` — Stateful mock HTTP, OAuth refresh race, chaos, and red-team test suites (`bun:test`).
- `bench/bench.ts` — Deterministic micro-benchmark printing JSON `{"opsPerSec": number, "iterations": number}`.
- `packages/_workflows/<batch-id>/{mcp.ts,dedup_plan.json}` — Cross-API Semantic MCP workflows and shared primitive tree-shaking plans.

## Escalating Waves & Delusional Self-Optimization
- **Wave 1 (`sdk-mcp`)**: Complete zero-dependency TS SDK + semantic MCP server + baseline mock tests with 100% OpenAPI endpoint parity and `< 15 KB` gzipped bundle.
- **Wave 2 (`chaos-tests`)**: 25+ stateful chaos mock HTTP & OAuth refresh race tests (429 backoff, 502/503 retries, timeouts, malformed JSON, concurrent token refresh lock).
- **Wave 3 (`bundle-opt`)**: Tree-shaking & bundle optimization reducing gzipped SDK size by `>= 5%` (strictly `< 15 KB`) with 100% test pass rate.
- **Escalation 1 (`loc-purge`)**: **50% LOC Purge** — extract shared HTTP/retry/Zod/MCP abstractions into `@factory/core` (`packages/core/`) while cutting package `src/` LOC by `>= 50%` and preserving 100% test pass rate & 100% endpoint parity.
- **Escalation 2 (`sub5kb`)**: **Sub-5 KB Gzipped Bundle Challenge** — shrink gzipped SDK bundle strictly below `5 KB` (`< 5120` bytes) and `>= 5%` smaller than baseline with 100% parity & tests.
- **Escalation 3 (`bench-5x`)**: **5x Benchmark Ops/Sec Hill-Climb** — achieve `>= 5.0x` ops/sec throughput vs baseline measured on the same host via `bench/bench.ts` with 100% test pass rate.
- **Escalation 4 (`redteam`)**: **Hostile Red-Team Exploit Injection** — add & fix at least 6 hostile exploit regression tests (SSRF, prototype pollution, path traversal, ReDoS, CRLF/header injection, OAuth token race/leakage).

## 24/7 Operations & Remote Access
Run `./launch.sh` on `server.local` to execute preflight checks (13-key HTTP 200 + `subq-savant-1.4` slug check + `atrui doctor --all`), launch the live Atrui dashboard over a `cloudflared` quick tunnel (`https://*.trycloudflare.com`), run the 30-minute smoke test with live receipt output, and transition seamlessly into the continuous 50-hour run inside `tmux` session `orchid`.
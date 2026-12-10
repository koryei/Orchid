# universal-mcp-factory

Open-source monorepo generating zero-dependency TypeScript SDKs (<15 KB gzipped), semantic MCP servers with strict Zod schemas, and stateful chaos mock HTTP test suites from 2,500+ public OpenAPI 3.x specifications.

## Non-Negotiable Quality & Anti-Slop Rules
Every worker MUST obey these rules — `scripts/verify_milestone.mjs` rejects any violation:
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
3. **Strict Anti-Slop & Parity Check**: Every commit passes `tsc --noEmit`, `bun test`, `<15 KB` gzipped bundle, zero `TODO`/`any`/`@ts-ignore`, and 100% OpenAPI endpoint coverage against `specs/valid/<slug>.json`.
4. **Natural Pace Over Artificial Targets**: Focus exclusively on real, auditable packages and verified optimizations.

## Package Layout (`packages/<slug>/`)
- `package.json` — `"type": "module"`, zero runtime dependencies for SDK (`zod` allowed only for MCP server schemas), workspace ref `@factory/core` allowed for shared abstractions.
- `tsconfig.json` — extends `../../tsconfig.base.json`.
- `src/client.ts` — Zero-dependency SDK client + `export const SDK_ENDPOINTS`.
- `src/mcp.ts` — Semantic MCP server + `export const MCP_TOOLS` (Zod schemas).
- `src/index.ts` — Clean re-exports of client, types, and MCP server.
- `test/*.test.ts` — Stateful mock HTTP, OAuth refresh race, chaos, and red-team test suites (`bun:test`).
- `bench/bench.ts` — Deterministic micro-benchmark printing JSON `{"opsPerSec": number, "iterations": number}`.

## Escalating Waves & Delusional Self-Optimization
- **Wave 1 (`sdk-mcp`)**: Complete zero-dependency TS SDK + semantic MCP server + baseline mock tests with 100% OpenAPI endpoint parity and `< 15 KB` gzipped bundle.
- **Wave 2 (`chaos-tests`)**: 25+ stateful chaos mock HTTP & OAuth refresh race tests (429 backoff, 502/503 retries, timeouts, malformed JSON, concurrent token refresh lock).
- **Wave 3 (`bundle-opt`)**: Tree-shaking & bundle optimization reducing gzipped SDK size by `>= 5%` (strictly `< 15 KB`) with 100% test pass rate.
- **Escalation 1 (`loc-purge`)**: **50% LOC Purge** — extract shared HTTP/retry/Zod/MCP abstractions into `@factory/core` (`packages/core/`) while cutting package `src/` LOC by `>= 50%` and preserving 100% test pass rate & 100% endpoint parity.
- **Escalation 2 (`sub5kb`)**: **Sub-5 KB Gzipped Bundle Challenge** — shrink gzipped SDK bundle strictly below `5 KB` (`< 5120` bytes) and `>= 5%` smaller than baseline with 100% parity & tests.
- **Escalation 3 (`bench-5x`)**: **5x Benchmark Ops/Sec Hill-Climb** — achieve `>= 5.0x` ops/sec throughput vs baseline measured on the same host via `bench/bench.ts` with 100% test pass rate.
- **Escalation 4 (`redteam`)**: **Hostile Red-Team Exploit Injection** — add & fix at least 6 hostile exploit regression tests (SSRF, prototype pollution, path traversal, ReDoS, CRLF/header injection, OAuth token race/leakage).

# universal-mcp-factory

Open-source monorepo generating zero-dependency TypeScript SDKs, semantic MCP servers, and stateful chaos mock HTTP test suites from 2,500+ public OpenAPI 3.x specifications.

## Architecture
- `specs/raw/` — Raw downloaded OpenAPI specs (git-ignored).
- `specs/valid/` — Validated OpenAPI 3.x specs that passed the 0-token pre-filter.
- `specs/quarantine/` — Broken or Swagger 2.0 specs isolated by the pre-filter (git-ignored).
- `packages/<service>/` — Generated per-API package containing:
  - Zero-dependency TypeScript SDK (<15 KB gzipped, pure Web Standards: `fetch`, `URL`, `Headers`, `AbortController`).
  - Semantic MCP server exposing typed tools with strict Zod schemas.
  - Stateful chaos mock HTTP test suite (rate limits, retries, timeouts, malformed payloads, auth errors).
- `scripts/` — Pre-filter, wave feeder, 3.5M-context async sidecar, and live token/shadow-cost receipt (`receipt.sh`).

## Escalating Wave Loop
1. **Wave 1 — Generation**: SDK + MCP server + baseline mock tests per valid OpenAPI 3.x spec.
2. **Wave 2 — Adversarial Red-Team Fuzzing**: Edge cases, schema violations, chaos HTTP failure injection.
3. **Wave 3 — Bundle Size Hill-Climbing**: Tree-shaking and minification to stay strictly `<15 KB` gzipped.
4. **Wave 4 — Spec Coverage & Docs Audit**: Endpoint/schema coverage audit and usage documentation.

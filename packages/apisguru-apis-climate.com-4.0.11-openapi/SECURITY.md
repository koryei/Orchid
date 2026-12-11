# Security hardening (`apisguru-apis-climate.com-4.0.11-openapi`)

Hostile-input defences live in `src/client.ts` (`assertSafeJson`, `redactSecrets`,
path/header validation, origin pinning) and `src/guard.ts`
(`assertSafeMcpInput`, `hardenTool`, `createHardenedMcpServer`, `safeRecord`).

| Vector | Defence |
| --- | --- |
| SSRF / origin override | `parseBaseUrl` rejects non-http(s), embedded credentials, query/fragment; `buildUrl` rejects `//host`, backslashes, `?`, `#`, dot segments and re-checks `url.origin`. |
| Path traversal | `assertSafePathValue` rejects `..`, encoded dots/slashes (`%2e`, `%2f`, `%5c`, double-encoded), NUL/control characters and decodes before validating; values are `encodeURIComponent`-ed into one segment. |
| Prototype pollution | `assertSafeJson` walks the payload iteratively and refuses `__proto__` / `constructor` / `prototype` keys; query keys are screened in `buildUrl`; `safeRecord` screens raw record input before Zod. |
| CRLF / header injection | `sanitizeHeaderValue` and `sanitizeHeaderName` run for every auth, custom and per-call header; invalid names are refused. |
| ReDoS / oversized / deep payloads | Iterative depth and node budgets (`MAX_JSON_DEPTH`, `MAX_JSON_NODES`, `MAX_BODY_BYTES`) plus `assertSafeMcpInput` limits; no user-supplied regular expression is ever compiled. |
| Token leakage / refresh race | Single-flight `refreshToken` lock cleared on failure, empty/CRLF tokens refused, and `redactSecrets` scrubs credentials from error bodies and messages. |

Regression coverage: `test/redteam.test.ts`.

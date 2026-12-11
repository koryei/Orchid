Design notes

- HTTP plumbing lives in `src/http.ts`: `resolveUrl` (templated paths, origin
  check, `encodeURIComponent` after rejecting `..`, `/` and `\`),
  `sanitizeHeaderValue` (CRLF rejection), `TokenSource` (single-flight bearer
  refresh) and `requestWithRetry`.
- Retries apply only to 429/502/503/504 plus timeouts and network failures;
  `Retry-After` (seconds or HTTP-date) is honoured and capped at `maxDelayMs`.
- Every attempt gets its own `AbortController` for the timeout, a caller
  `AbortSignal` is forwarded into it, and the abort is raced so a fetch that
  ignores the signal cannot hang the client.
- A 401 on a dynamic token triggers exactly one re-authentication: the cache is
  invalidated only if it still holds the token that was rejected, so concurrent
  401s collapse into a single refresh.
- `MCP_TOOLS` mirrors `SDK_ENDPOINTS` one-to-one: 21 strict Zod schemas, each with
  an executable handler delegating to the SDK method for that operation.
- `test/mock-server.ts` is a scriptable `Bun.serve` mock (429 + Retry-After,
  502/503/504, hangs, malformed JSON, empty 204); `bench/bench.ts` runs 10,000
  SDK/MCP dispatches and prints `{"opsPerSec": N, "iterations": M}`.

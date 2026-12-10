Design notes

- `OrchidClient.buildUrl` resolves `{param}` templates with `encodeURIComponent`
  after rejecting `..`, `/` and `\`, so a caller cannot escape the configured origin.
- Retries apply only to 429/502/503/504 and network failures; `Retry-After` is
  honoured (capped at 2s) before exponential fallback.
- Every request gets its own `AbortController` for the timeout, and a caller
  `AbortSignal` is forwarded into it.
- `MCP_TOOLS` mirrors `SDK_ENDPOINTS` one-to-one: 21 strict Zod schemas, each with
  an executable handler delegating to the SDK method for that operation.

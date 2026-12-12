# apisguru-apis-brex.io-2021.12-openapi

Zero-dependency TypeScript SDK and semantic MCP server generated from
`specs/valid/apisguru-apis-brex.io-2021.12-openapi.json` (Kompany KYC API 2021.12).

The OpenAPI document describes 54 operations. Every one of them appears in the SDK and
as an MCP tool.

- `src/client.ts` — `OrchidClient` over `fetch`/`URL`/`Headers`/`URLSearchParams`/`AbortController`
  with retry/backoff for 429/502/503/504, `Retry-After` support, timeouts, same-origin SSRF guard,
  CRLF header-value rejection and the `SDK_ENDPOINTS` manifest (100% OpenAPI parity).
- `src/mcp.ts` — `MCP_TOOLS` / `MCP_SERVER` with strict Zod input schemas and executable handlers
  wired to the SDK client (one tool per OpenAPI operation).
- `src/index.ts` — re-exports of the client and MCP surface.
- `test/sdk.test.ts` — mock-HTTP tests covering SDK methods, retries, aborts and MCP tool handlers.

Authentication uses the `user_key` header (`new OrchidClient({ apiKey })`).

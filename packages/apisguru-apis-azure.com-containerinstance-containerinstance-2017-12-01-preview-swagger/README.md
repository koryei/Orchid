# apisguru-apis-azure.com-containerinstance-containerinstance-2017-12-01-preview-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Azure Container
Instance Management API (`2017-12-01-preview`), generated from
`specs/valid/apisguru-apis-azure.com-containerinstance-containerinstance-2017-12-01-preview-swagger.json`.
The package covers all 8 operations in that document.

- `src/client.ts` — `OrchidClient` over pure `fetch`/`URL`/`Headers`/`AbortController`, plus `SDK_ENDPOINTS` (100% OpenAPI parity).
- `src/mcp.ts` — semantic MCP server exposing `MCP_TOOLS` with strict Zod schemas and executable handlers for every endpoint.
- `src/index.ts` — public re-exports.
- `test/sdk.test.ts` — stateful mock HTTP, retry/backoff, abort, SSRF/CRLF hardening and MCP handler tests.

Run `bun test` and `tsc --noEmit` inside this package to verify.

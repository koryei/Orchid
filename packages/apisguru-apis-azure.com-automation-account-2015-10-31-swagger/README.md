# apisguru-apis-azure.com-automation-account-2015-10-31-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Azure Automation
Account API (`2015-10-31`), generated from
`specs/valid/apisguru-apis-azure.com-automation-account-2015-10-31-swagger.json`.

- `src/client.ts` — `OrchidClient` over pure `fetch`/`URL`/`Headers`/`AbortController`, plus `SDK_ENDPOINTS` (100% OpenAPI parity).
- `src/mcp.ts` — semantic MCP server exposing `MCP_TOOLS` with strict Zod schemas and executable handlers for every endpoint.
- `src/index.ts` — public re-exports.
- `test/sdk.test.ts` — stateful mock HTTP, retry/backoff, abort, SSRF/CRLF hardening and MCP handler tests.

Run `bun test` and `tsc --noEmit` inside this package to verify.

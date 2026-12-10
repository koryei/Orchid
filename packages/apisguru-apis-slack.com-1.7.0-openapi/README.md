# apisguru-apis-slack.com-1.7.0-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the **Slack Web API**
(174 operations, 100% OpenAPI endpoint parity, < 15 KB gzipped).

## Layout

- `src/client.ts` — `OrchidClient` (pure `fetch`/`URL`/`Headers`/`AbortController`),
  `SDK_ENDPOINTS` manifest, `createClient()` factory exposing one typed method per
  operation, bearer-token auth, 429/502/503/504 retry with `Retry-After`, CRLF-safe
  headers and origin-locked URL building.
- `src/mcp.ts` — `MCP_TOOLS` (one strict Zod-schema tool with an executable handler per
  operation) plus `createMcpServer()` / `MCP_SERVER`.
- `src/index.ts` — re-exports of the client and MCP server.
- `ENDPOINTS.txt` — endpoint index (method, path, operationId, required parameters)
  verified against the OpenAPI document by `test/parity.test.ts`.
- `test/` — SDK request/error behaviour, MCP dispatch, and spec parity suites.

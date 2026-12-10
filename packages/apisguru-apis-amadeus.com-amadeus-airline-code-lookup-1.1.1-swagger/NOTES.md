# Airline Code Lookup SDK + MCP server

Generated from `specs/valid/apisguru-apis-amadeus.com-amadeus-airline-code-lookup-1.1.1-swagger.json`.

- `src/client.ts` — zero-dependency SDK (`fetch`/`URL`/`Headers`/`AbortController`) exporting `SDK_ENDPOINTS`.
- `src/mcp.ts` — semantic MCP server exporting `MCP_TOOLS` with strict Zod schemas and executable handlers.
- `src/index.ts` — public re-exports.
- `test/sdk.test.ts` — mock HTTP, retry, timeout, injection and MCP handler tests.

Endpoint parity: `GET /reference-data/airlines` (operationId `getairlines`).

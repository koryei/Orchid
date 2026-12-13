# apisguru-apis-exchangerate-api.com-4-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the ExchangeRate-API v4.

- `src/client.ts` — `OrchidClient`, `SDK_ENDPOINTS` (100% of OpenAPI operations), `ApiError`
- `src/mcp.ts` — `MCP_TOOLS`, `MCP_SERVER`, `createMcpTools`, `createMcpServer` (strict Zod schemas)
- `test/sdk.test.ts` — mock HTTP, retry, abort, SSRF and MCP handler tests

Operation: `GET /latest/{base_currency}` → `client.getLatestRates(baseCurrency)`, tool `get_latest_rates`.

**Operations:** 1

# apisguru-apis-amadeus.com-amadeus-airport-nearest-relevant-1.1.2-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Amadeus Airport Nearest Relevant API
(`GET /reference-data/locations/airports`, operation `getNearestRelevantAirports`).

- `src/client.ts` — `AirportNearestRelevantClient` built on `fetch`/`URL`/`Headers`/`AbortController`,
  exports `SDK_ENDPOINTS`, retries 429/502/503/504 with `Retry-After`, validates coordinates and radius.
- `src/mcp.ts` — `MCP_TOOLS` with strict Zod input schema and executable handler wired to the SDK client.
- `src/index.ts` — re-exports of client, types and MCP server.
- `test/sdk.test.ts` — mock HTTP tests for params, validation, retries, errors, timeout, injection and MCP handler.

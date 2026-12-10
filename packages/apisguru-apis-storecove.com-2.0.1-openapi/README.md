# apisguru-apis-storecove.com-2.0.1-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the Storecove API v2.

- `src/client.ts` — `StorecoveClient` built on `fetch`/`URL`/`Headers`/`AbortController`, exporting `SDK_ENDPOINTS` with 100% of the 29 OpenAPI operations, plus retry (429/502/503/504 with `Retry-After`), timeouts, SSRF and CRLF guards.
- `src/mcp.ts` — semantic MCP server exporting `MCP_TOOLS` with strict Zod schemas and executable handlers for every endpoint.
- `test/sdk.test.ts` — stateful mock HTTP tests for the SDK methods and MCP tool handlers.

Gzipped SDK bundle: ~2.2 KB.

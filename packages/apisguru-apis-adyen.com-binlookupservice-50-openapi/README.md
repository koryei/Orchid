# apisguru-apis-adyen.com-binlookupservice-50-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the Adyen BinLookup API v50.

- `src/client.ts` — `BinLookupClient` (pure `fetch`/`URL`/`Headers`/`AbortController`), `SDK_ENDPOINTS`, typed request/response models.
- `src/mcp.ts` — `MCP_TOOLS` with strict Zod input schemas, `callTool`, `getTool`.
- `src/index.ts` — re-exports.
- `test/sdk.test.ts` — mock HTTP tests for SDK methods, error handling, and MCP handlers.

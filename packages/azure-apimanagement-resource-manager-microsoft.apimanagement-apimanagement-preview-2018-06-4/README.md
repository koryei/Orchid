# @orchid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-4

Zero-dependency TypeScript SDK and semantic MCP server generated from the
Azure API Management Groups OpenAPI 3.0 document (`2018-06-01-preview`).

- `src/client.ts` — `GroupClient` built on `fetch`/`URL`/`Headers`/`AbortController` plus `SDK_ENDPOINTS` (10 operations, 100% parity).
- `src/mcp.ts` — `MCP_TOOLS` with strict Zod schemas and executable handlers for every operation.
- `test/sdk.test.ts` — mock HTTP, retry, abort and MCP handler tests (`bun test`).

The only runtime dependency is `zod`, used exclusively by the MCP server schemas.

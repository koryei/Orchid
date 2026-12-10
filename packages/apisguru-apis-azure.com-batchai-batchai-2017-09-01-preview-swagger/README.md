# apisguru-apis-azure.com-batchai-batchai-2017-09-01-preview-swagger

Zero-dependency TypeScript SDK and semantic MCP server generated from the Azure
Batch AI Management API OpenAPI document (2017-09-01-preview).

- `src/client.ts` - `OrchidClient` built on `fetch`/`URL`/`Headers`/`AbortController`,
  with `SDK_ENDPOINTS` covering all 21 operations, retry/backoff for 429/502/503/504,
  caller abort forwarding and path-traversal/CRLF-injection guards.
- `src/mcp.ts` - `MCP_TOOLS` with strict Zod schemas and executable handlers,
  plus `createMcpServer` for the callable tool registry.
- `src/index.ts` - public re-exports.
- `test/sdk.test.ts` - stateful mock HTTP, retry, red-team and MCP handler tests.

Base URL defaults to `https://management.azure.com` and `api-version` to
`2017-09-01-preview`.

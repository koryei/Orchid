# apisguru-apis-azure.com-servicefabric-cluster-2019-03-01-preview-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Azure Service
Fabric cluster resource provider API (`2019-03-01-preview`).

- `src/client.ts` exposes `SDK_ENDPOINTS` (11 operations) and `OrchidClient`
  built on `fetch`/`URL`/`Headers`/`AbortController` with retry, timeout,
  SSRF-guarded URL building and path-parameter sanitisation.
- `src/mcp.ts` exposes `MCP_TOOLS` with strict Zod schemas and executable
  handlers covering the same 11 operations.
- `test/sdk.test.ts` covers mock HTTP transport, retries, aborts, path safety
  and MCP tool dispatch.

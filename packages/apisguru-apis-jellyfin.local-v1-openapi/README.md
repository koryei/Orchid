# apisguru-apis-jellyfin.local-v1-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the Jellyfin API v1,
generated from `specs/valid/apisguru-apis-jellyfin.local-v1-openapi.json`
(408 operations, 100% endpoint parity).

## Layout

- `src/endpoints/part-1.ts` ... `part-4.ts` - the endpoint table, one
  `[method, path, operationId]` row per OpenAPI operation, 120 rows per file.
- `src/endpoints/parts.ts` - concatenates the parts into `ENDPOINT_ROWS`.
- `src/client.ts` - `OrchidClient` (pure `fetch`/`URL`/`Headers`/`AbortController`
  with retries, timeouts, path encoding and origin pinning) plus the
  `SDK_ENDPOINTS` manifest built from the table.
- `src/mcp.ts` - `MCP_TOOLS`, one strict Zod-schema tool per endpoint with an
  executable handler wired to the client, and `createMcpServer()` dispatcher.
- `test/` - mock HTTP server tests (`Bun.serve` on port 0), table integrity
  checks and a parity test against the OpenAPI document.

## Usage

```ts
import { createClient, createMcpServer } from "@factory/apisguru-apis-jellyfin.local-v1-openapi";

const client = createClient({ baseUrl: "http://jellyfin.local", apiKey: "..." });
const info = await client.request("GET", "/System/Info/Public");

const mcp = createMcpServer(client);
const result = await mcp.callTool("get_public_system_info", {});
```

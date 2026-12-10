# Cloud IDS API v1 SDK & MCP server

Zero-dependency TypeScript SDK and semantic MCP server for the Cloud IDS API
(`apisguru-apis-googleapis.com-ids-v1-openapi`), generated from the validated
OpenAPI 3.x document.

## Layout

- `src/client.ts` - `OrchidClient` (pure `fetch`/`URL`/`Headers`/`AbortController`) with retry,
  timeout, path-traversal and CRLF guards, plus the `SDK_ENDPOINTS` manifest (11 operations).
- `src/mcp.ts` - `MCP_TOOLS` with strict Zod input schemas and executable handlers (11 tools).
- `src/index.ts` - re-exports.
- `test/sdk.test.ts` - stateful mock HTTP tests for SDK methods, resilience and MCP handlers.

## Usage

```ts
import { createClient, createMcpServer } from "@orchid/apisguru-apis-googleapis.com-ids-v1-openapi";

const client = createClient({ bearerToken: process.env.GOOGLE_TOKEN });
const endpoints = await client.listEndpoints({ parent: "projects/demo/locations/global" });
const server = createMcpServer(client);
const result = await server.callTool("ids_list_endpoints", { parent: "projects/demo/locations/global" });
```

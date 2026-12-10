# apisguru-apis-oxforddictionaries.com-1.11.0-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the Oxford Dictionaries API (v1.11.0), generated from `specs/valid/apisguru-apis-oxforddictionaries.com-1.11.0-openapi.json`.

- `src/client.ts` — `OxfordDictionariesClient` built on `fetch`/`URL`/`Headers`/`AbortController`, plus the `SDK_ENDPOINTS` manifest covering all 26 operations.
- `src/mcp.ts` — `MCP_TOOLS` with strict Zod input schemas and executable handlers for all 26 operations.
- `src/index.ts` — re-exports of the client, types and MCP server.
- `test/sdk.test.ts` — mock HTTP tests for the SDK and MCP tool handlers.

```ts
import { createClient, createMcpServer } from "@orchid/apisguru-apis-oxforddictionaries.com-1.11.0-openapi";

const client = createClient({ appId: process.env.APP_ID, appKey: process.env.APP_KEY });
const entry = await client.getEntry("en", "ace");
const server = createMcpServer(client);
```

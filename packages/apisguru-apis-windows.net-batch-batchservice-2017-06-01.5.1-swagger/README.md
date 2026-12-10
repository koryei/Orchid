# @orchid/apisguru-apis-windows.net-batch-batchservice-2017-06-01.5.1-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Azure Batch
Service REST API (`2017-06-01.5.1`), generated from
`specs/valid/apisguru-apis-windows.net-batch-batchservice-2017-06-01.5.1-swagger.json`.

- `src/operations.ts` - operation table (75 `(METHOD, path)` pairs).
- `src/client.ts` - `BatchClient` using `fetch`/`URL`/`Headers`/`AbortController`,
  `SDK_ENDPOINTS`, retries, timeouts, traversal/CRLF guards.
- `src/mcp.ts` - `MCP_TOOLS` with strict Zod schemas and executable handlers.
- `test/sdk.test.ts` - mock HTTP, parity and MCP handler tests.

```ts
import { BatchClient } from "./src/client";

const client = new BatchClient({ baseUrl: "https://account.region.batch.azure.com" });
const pools = await client.ops.Pool_List({ query: { $select: "id,state" } });
```

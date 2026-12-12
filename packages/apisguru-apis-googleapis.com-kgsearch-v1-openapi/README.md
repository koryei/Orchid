# apisguru-apis-googleapis.com-kgsearch-v1-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the
[Google Knowledge Graph Search API](https://developers.google.com/knowledge-graph/)
(`GET /v1/entities:search`).

## Operations (1)

| Method | Path | Operation | What it does |
|---|---|---|---|
| `GET` | `/v1/entities:search` | `kgsearch.entities.search` | Searches Knowledge Graph for entities that match the constraints. |

## SDK

```ts
import { KnowledgeGraphClient } from "./src/client";

const client = new KnowledgeGraphClient({ apiKey: "YOUR_API_KEY" });
const found = await client.searchEntities({ query: "Taylor Swift", limit: 3, types: ["Person"] });
```

- Pure Web Standards: `fetch`, `URL`, `Headers`, `AbortController`; zero runtime dependencies.
- `SDK_ENDPOINTS` lists every OpenAPI operation.
- Repeated query parameters (`ids`, `languages`, `types`) are appended individually.
- Built-in retry with `Retry-After` handling for 429/502/503/504, request timeouts,
  CRLF header-injection guards, and path/query sanitisation.

## MCP server

```ts
import { createMcpServer } from "./src/mcp";
import { KnowledgeGraphClient } from "./src/client";

const server = createMcpServer(new KnowledgeGraphClient({ apiKey: "YOUR_API_KEY" }));
const result = await server.callTool("search_entities", { query: "Google", limit: 2 });
```

`MCP_TOOLS` exposes one strict-Zod tool per operation with an executable handler
wired to the SDK client.

## Scripts

- `bun test` — mock HTTP, retry, validation and MCP handler tests.
- `tsc --noEmit` — strict typecheck.

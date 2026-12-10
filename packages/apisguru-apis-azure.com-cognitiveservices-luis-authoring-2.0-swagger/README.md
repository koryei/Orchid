# apisguru-apis-azure.com-cognitiveservices-luis-authoring-2.0-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Azure LUIS Authoring API v2.0
(171 OpenAPI operations, generated from `specs/valid/apisguru-apis-azure.com-cognitiveservices-luis-authoring-2.0-swagger.json`).

## SDK (`src/client.ts`)

Pure Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) with no runtime dependencies.

```ts
import { OrchidClient } from "./src";

const client = new OrchidClient({ subscriptionKey: process.env.LUIS_KEY });
const apps = await client.call("Apps_List", { query: { skip: 0, take: 10 } });
const info = await client.call("Apps_Get", { params: { appId: "app-id" } });
```

- `SDK_ENDPOINTS` lists every `(method, path, operationId)` in the OpenAPI document.
- `call(operationId, options)` and `callEndpoint(method, path, options)` dispatch requests.
- `options` supports `params` (path placeholders), `query`, `body` (JSON), `rawBody`, `headers` and `signal`.
- Retries `429`/`502`/`503`/`504` with `Retry-After` aware exponential backoff; timeouts and caller aborts are honoured.
- Errors surface as `ApiError` with `status` and parsed `body`.

## MCP server (`src/mcp.ts`)

`MCP_TOOLS` exposes one tool per OpenAPI operation with a strict Zod `inputSchema`
(`params`, `query`, `body`, `rawBody`, `headers`) and an executable `handler` wired to the SDK.

```ts
import { createMcpServer, OrchidClient } from "./src";

const server = createMcpServer(new OrchidClient({ subscriptionKey: process.env.LUIS_KEY }));
const result = await server.callTool("apps_list_supported_cultures", {});
```

## Scripts

- `bun test` — mock HTTP, retry, abort, SSRF/CRLF and MCP handler tests.
- `tsc --noEmit` — strict typecheck.

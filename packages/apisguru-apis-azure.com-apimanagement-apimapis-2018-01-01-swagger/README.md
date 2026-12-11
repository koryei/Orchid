# SDK API reference

`@orchid/apisguru-apis-azure.com-apimanagement-apimapis-2018-01-01-swagger`

Zero-dependency TypeScript SDK and semantic MCP server for the Azure API Management
"Apis" resource provider (api-version `2018-01-01`). The package covers all 62
operations of the OpenAPI document.

## Client

```ts
import { OrchidClient } from "@orchid/apisguru-apis-azure.com-apimanagement-apimapis-2018-01-01-swagger";

const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });

const page = await client.invoke("Api_ListByService", {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  serviceName: "apim",
  top: 10,
});
```

`invoke(operationId, params, options)` is fully typed: the path parameters required by
an operation are derived from its literal path template, so a missing `apiId` is a
compile error. `OperationId` is the union of every supported operation and
`SDK_ENDPOINTS` lists the `(method, path, operationId)` triple of each one.

Helpers:

- `listAll(operationId, params, options)` follows `nextLink` until every page is collected.
- `absoluteUrl(link)` resolves a `nextLink` and rejects cross-origin targets.
- `createClient(options)` mirrors `new OrchidClient(options)`.

Client options: `baseUrl`, `apiVersion`, `subscriptionKey`, `accessToken` (string or
async provider), `headers`, `timeoutMs`, `maxRetries`, `baseDelayMs`, `fetch`.

## MCP server

```ts
import { createMcpServer, OrchidClient } from "@orchid/apisguru-apis-azure.com-apimanagement-apimapis-2018-01-01-swagger";

const server = createMcpServer(new OrchidClient({ accessToken: process.env.AZURE_TOKEN }));
const tools = server.listTools();
const result = await server.callTool("api_get", {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  serviceName: "apim",
  apiId: "echo-api",
});
```

`MCP_TOOLS` is the catalogue of the default server instance. Every tool carries a
strict Zod `inputSchema` (unknown keys are rejected) and an executable `handler`, and
each tool is bound to exactly one OpenAPI operation through its `method`, `path` and
`operationId`.

## Error handling

Non-2xx responses throw `ApiError` with `status` and the parsed `body`. The client
retries `429`, `502`, `503` and `504` responses (honouring `Retry-After`) as well as
network failures, up to `maxRetries` times.

## Safety

Path parameters containing `..`, path separators or control characters are rejected,
header values containing CRLF sequences are rejected, and resolved URLs must keep the
origin of the configured `baseUrl`.

## Tests

`bun test` runs the mock HTTP suite in `test/sdk.test.ts` covering URL construction,
request bodies, conditional headers, ETag handling, retry behaviour, pagination,
SSRF/path-traversal/CRLF rejection and MCP tool dispatch.

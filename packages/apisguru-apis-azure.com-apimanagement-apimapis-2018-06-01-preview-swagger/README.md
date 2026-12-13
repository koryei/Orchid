# apisguru-apis-azure.com-apimanagement-apimapis-2018-06-01-preview-swagger

Zero-dependency TypeScript SDK plus semantic MCP server for the Azure API
Management `apimapis` REST surface (`api-version` `2018-06-01-preview`).

## Usage

```ts
import { createClient, createMcpServer } from "./src/index";

const client = createClient({ token: "<azure bearer token>" });
const apis = await client.Api_ListByService({
  path: { subscriptionId, resourceGroupName, serviceName },
  query: { "$top": 10 },
});

const mcp = createMcpServer({ token: "<azure bearer token>" });
const tool = mcp.tools.find((t) => t.operationId === "Api_Get");
await mcp.callTool(tool.name, { path: { subscriptionId, resourceGroupName, serviceName, apiId } });
```

Every `(METHOD, path)` pair from the OpenAPI document is exposed in
`SDK_ENDPOINTS` and as one `MCP_TOOLS` entry with a strict Zod input schema.
`test/endpoints.txt` holds the extracted operation index that the parity suite
compares against.

## Client behaviour

- Pure Web Standards (`fetch`, `URL`, `Headers`, `AbortController`), zero runtime dependencies.
- `api-version` is appended automatically unless supplied explicitly.
- `429`/`502`/`503` responses are retried with `Retry-After` aware exponential backoff.
- Non-2xx responses raise `SdkError` carrying `status`, `retryAfter` and the raw body.
- A shared async token provider is resolved once per in-flight batch.
- Requests abort after `timeoutMs` (default 30s).

**Operations:** 73

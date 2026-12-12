# azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-9

Zero-dependency TypeScript SDK and semantic MCP server for the Azure API Management
`apisByTags` REST surface (api-version `2021-12-01-preview`). The OpenAPI document
defines 1 operation, and both the SDK and the MCP server cover all 1 of them.

## Layout

- `src/client.ts` — SDK built on Web Standards (`fetch`, `URL`, `Headers`, `AbortController`)
  with `SDK_ENDPOINTS` covering 100% of the OpenAPI operations, plus 429/502/503 retry
  with `Retry-After` handling, timeouts, and single-flight token resolution.
- `src/mcp.ts` — semantic MCP server exporting `MCP_TOOLS`, each with a strict Zod
  `inputSchema` and an executable handler wired to the SDK client.
- `src/index.ts` — re-exports for the client, MCP server, and public types.
- `test/sdk.test.ts` — mock HTTP tests covering SDK methods, retries, errors, timeouts,
  and MCP tool handlers.

## Endpoints

| Method | Path | Operation |
| --- | --- | --- |
| GET | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apisByTags` | `Api_ListByTags` |

## Usage

```ts
import { createClient } from "./src/index";

const client = createClient({ token: () => getAzureToken() });
const page = await client.Api_ListByTags({
  path: { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" },
  query: { "$filter": "name eq 'echo'", "$top": 10, includeNotTaggedApis: true },
});
```

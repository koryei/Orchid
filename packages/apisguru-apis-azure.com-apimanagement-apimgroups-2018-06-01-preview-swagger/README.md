# apisguru-apis-azure.com-apimanagement-apimgroups-2018-06-01-preview-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Azure API Management
Groups API (`2018-06-01-preview`), generated from the validated OpenAPI 3.0 document.

## Surface

- `SDK_ENDPOINTS` / `MCP_TOOLS` cover 100% of the OpenAPI operations (10 of 10).
- `GroupClient` uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`),
  with bearer auth, `api-version` defaulting, OData paging, ETag/`If-Match` support,
  retry with `Retry-After` backoff for 429/502/503/504, request timeouts, abort signal
  forwarding, CRLF header-injection rejection and same-origin (SSRF) URL validation.
- `createMcpTools` / `createMcpServer` expose one Zod-validated tool per operation.

## Usage

```ts
import { GroupClient } from "@orchid/apisguru-apis-azure.com-apimanagement-apimgroups-2018-06-01-preview-swagger";

const client = new GroupClient({ subscriptionId: "subid", accessToken: "..." });
const page = await client.groupListByService({
  resourceGroupName: "rg1",
  serviceName: "apimService1",
});
```

## Scripts

- `bun test` runs the mock HTTP, retry, abort and MCP handler suites.
- `tsc --noEmit` typechecks under strict TypeScript.

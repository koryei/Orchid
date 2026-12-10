# azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-25

Zero-dependency TypeScript SDK and semantic MCP server for the Azure API Management
notification / recipient APIs (`api-version=2022-09-01-preview`).

- `src/client.ts` — `NotificationClient` built on `fetch`, `URL`, `Headers` and `AbortController`, plus the `SDK_ENDPOINTS` manifest (11 operations).
- `src/mcp.ts` — `MCP_TOOLS`, one Zod-validated tool per operation, each with an executable handler wired to the SDK.
- `test/sdk.test.ts` — stateful mock HTTP tests covering transport, retries, errors and MCP handlers.

```ts
import { createClient } from "./src";

const client = createClient({ headers: { Authorization: `Bearer ${token}` } });
const notifications = await client.listNotifications({
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg",
  serviceName: "apim",
});
```

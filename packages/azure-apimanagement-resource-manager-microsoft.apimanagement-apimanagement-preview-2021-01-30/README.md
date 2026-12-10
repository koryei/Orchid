# azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-30

Zero-dependency TypeScript SDK and semantic MCP server for the Azure API
Management OpenID Connect Provider resource-manager API
(api-version `2021-01-01-preview`).

- `src/client.ts` — `OrchidClient` built on `fetch`/`URL`/`Headers`/`AbortController`, plus the
  `SDK_ENDPOINTS` manifest covering 100% of the OpenAPI operations.
- `src/mcp.ts` — `MCP_TOOLS` with strict Zod input schemas and executable handlers wired to the SDK.
- `test/sdk.test.ts` — mock-HTTP, retry, validation and MCP handler tests.

## Usage

```ts
import { createClient } from "./src/client";

const client = createClient({ accessToken: process.env.AZURE_TOKEN });
const providers = await client.listByService({
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg",
  serviceName: "svc",
});
```

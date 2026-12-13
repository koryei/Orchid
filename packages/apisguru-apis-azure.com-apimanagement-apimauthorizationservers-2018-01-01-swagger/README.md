# Authorization Servers SDK & MCP server

Zero-dependency TypeScript SDK plus a semantic MCP server for the Azure API Management
Authorization Servers API (`2018-01-01`).

| Operation | Method | Path |
| --- | --- | --- |
| `AuthorizationServer_ListByService` | GET | `.../authorizationServers` |
| `AuthorizationServer_Delete` | DELETE | `.../authorizationServers/{authsid}` |
| `AuthorizationServer_Get` | GET | `.../authorizationServers/{authsid}` |
| `AuthorizationServer_GetEntityTag` | HEAD | `.../authorizationServers/{authsid}` |
| `AuthorizationServer_Update` | PATCH | `.../authorizationServers/{authsid}` |
| `AuthorizationServer_CreateOrUpdate` | PUT | `.../authorizationServers/{authsid}` |

```ts
import { createClient } from "@orchid/apisguru-apis-azure.com-apimanagement-apimauthorizationservers-2018-01-01-swagger";

const client = createClient({ accessToken: process.env.AZURE_TOKEN });
const page = await client.listByService({
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
});
```

The MCP server is exported as `MCP_SERVER` / `MCP_TOOLS` (strict Zod schemas, one tool per
operation) and can be rebuilt over any client via `createMcpServer(client)`.

**Operations:** 6

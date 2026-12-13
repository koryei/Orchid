# NetworkManagementClient

<!-- orchid-docs: polished -->

> The Microsoft Azure Network management API provides a RESTful set of web services that interact with Microsoft Azure Networks service to manage your network resources.

This package covers one part of that API: virtual network gateways, local network gateways and the connections between them.

| | |
|---|---|
| **Package** | `apisguru-apis-azure.com-network-virtualnetworkgateway-2016-12-01-swagger` |
| **npm name** | `@orchid/apisguru-apis-azure.com-network-virtualnetworkgateway-2016-12-01-swagger` |
| **API version** | 2016-12-01 |
| **Operations** | 20 |
| **Base URL** | `https://management.azure.com` |
| **Authentication** | OAuth 2.0 (`azure_auth`), scope `user_impersonation` |

## What is in this package

- `src/client.ts` — the TypeScript SDK. It has no imports at all and uses only what every modern browser and runtime provides: `fetch`, `URL`, `Headers` and `AbortController`. It exports the `OrchidClient` class, the `createClient` factory, the `ApiError` error class, the model types and `SDK_ENDPOINTS`, which lists one entry per operation.
- `src/mcp.ts` — a Model Context Protocol (MCP) server, an interface that lets an AI assistant call the API through named tools. It exports `MCP_TOOLS` (one tool per operation), `MCP_SERVER`, `createMcpTools` and `createMcpServer`. Each tool has a strict Zod input schema, which rejects unknown or misspelled fields. Zod is the only dependency of the package, and only the MCP server uses it.
- `src/index.ts` — re-exports both modules, so one import gives you everything.
- `test/sdk.test.ts` — tests for the SDK methods and the MCP tool handlers, using a mock `fetch`. No network call is made.

## Quick start

Create a client with your Azure subscription id and an access token, then call any method. The token is an Azure Active Directory OAuth 2.0 token for the `user_impersonation` scope; how your application obtains it is up to you.

```ts
import { ApiError, OrchidClient } from "@orchid/apisguru-apis-azure.com-network-virtualnetworkgateway-2016-12-01-swagger";

const client = new OrchidClient({
  accessToken: "<azure-ad-access-token>",
  subscriptionId: "<subscription-id>",
});

try {
  // Every virtual network gateway in one resource group.
  const gateways = await client.listVirtualNetworkGateways("my-resource-group");
  for (const gateway of gateways.value ?? []) {
    console.log(gateway.name, gateway.properties.gatewayType);
  }

  // The routes the gateway is advertising to one BGP peer.
  const advertised = await client.getAdvertisedRoutes(
    { resourceGroupName: "my-resource-group", virtualNetworkGatewayName: "my-gateway" },
    "10.0.0.1"
  );
  for (const route of advertised.value ?? []) {
    console.log(route.network, "via", route.nextHop);
  }
} catch (error) {
  if (error instanceof ApiError) {
    console.error("HTTP", error.status, error.body);
  } else {
    throw error;
  }
}
```

The same client can be exposed to AI assistants as MCP tools. `createMcpServer(client)` returns a server, and `server.callTool("virtual_network_gateways_list", { subscriptionId, resourceGroupName })` runs the matching SDK call and returns the JSON response as text.

## Operations (20)

Every path starts with `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network`. The table gives the operation id from the OpenAPI document, the matching SDK method on `OrchidClient`, and a short description. The MCP tool name for each row is listed in [`SKILL.md`](SKILL.md).

| Method | Path | SDK method | Operation id | What it does |
|---|---|---|---|---|
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections` | `listConnections` | `VirtualNetworkGatewayConnections_List` | Lists the connections in a resource group. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}` | `getConnection` | `VirtualNetworkGatewayConnections_Get` | Gets one connection. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}` | `createOrUpdateConnection` | `VirtualNetworkGatewayConnections_CreateOrUpdate` | Creates or updates a connection. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}` | `deleteConnection` | `VirtualNetworkGatewayConnections_Delete` | Deletes a connection. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey` | `getSharedKey` | `VirtualNetworkGatewayConnections_GetSharedKey` | Reads the connection shared key. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey` | `setSharedKey` | `VirtualNetworkGatewayConnections_SetSharedKey` | Sets the connection shared key. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset` | `resetSharedKey` | `VirtualNetworkGatewayConnections_ResetSharedKey` | Resets the shared key to a new length (1–128). |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways` | `listLocalNetworkGateways` | `LocalNetworkGateways_List` | Lists the local network gateways in a resource group. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}` | `getLocalNetworkGateway` | `LocalNetworkGateways_Get` | Gets one local network gateway. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}` | `createOrUpdateLocalNetworkGateway` | `LocalNetworkGateways_CreateOrUpdate` | Creates or updates a local network gateway. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}` | `deleteLocalNetworkGateway` | `LocalNetworkGateways_Delete` | Deletes a local network gateway. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways` | `listVirtualNetworkGateways` | `VirtualNetworkGateways_List` | Lists the virtual network gateways in a resource group. |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}` | `getVirtualNetworkGateway` | `VirtualNetworkGateways_Get` | Gets one virtual network gateway. |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}` | `createOrUpdateVirtualNetworkGateway` | `VirtualNetworkGateways_CreateOrUpdate` | Creates or updates a virtual network gateway. |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}` | `deleteVirtualNetworkGateway` | `VirtualNetworkGateways_Delete` | Deletes a virtual network gateway. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage` | `generateVpnClientPackage` | `VirtualNetworkGateways_Generatevpnclientpackage` | Generates a VPN client package and returns its URL. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes` | `getAdvertisedRoutes` | `VirtualNetworkGateways_GetAdvertisedRoutes` | Lists the routes advertised to one peer. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus` | `getBgpPeerStatus` | `VirtualNetworkGateways_GetBgpPeerStatus` | Reports the status of every BGP peer. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes` | `getLearnedRoutes` | `VirtualNetworkGateways_GetLearnedRoutes` | Lists the routes the gateway has learned. |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/reset` | `resetVirtualNetworkGateway` | `VirtualNetworkGateways_Reset` | Resets the primary gateway instance. |

Several of these operations are long-running on the Azure side. The client sends the request and returns the response body; it does not poll the operation status.

## Errors, retries and timeouts

- A non-2xx response throws `ApiError`, which carries `status` and the parsed `body`.
- Responses with status 429, 502, 503 or 504, and network failures, are retried twice by default. A `Retry-After` header is honoured, capped at two seconds. Tune this with `maxRetries` and `baseDelayMs`.
- Each attempt times out after 15 seconds by default (`timeoutMs`), and you can cancel a call with an `AbortSignal` passed as `{ signal }`.
- Path parameters are checked before a request is built: a value containing `..`, `/` or `\` is rejected, and so is a base URL that is not `http` or `https`. Header values containing a line break are rejected too.

## Check it yourself

From this folder run `bun test` for the test suite and `bun run typecheck` for the strict TypeScript check. The same checks run for every package before Orchid accepts it.

See also: [`SKILL.md`](SKILL.md) (a short guide written for AI assistants) and the [package catalog](../../CATALOG.md).

---
name: apisguru-apis-azure-com-network-virtualnetworkgateway-2019-bc940
description: Call the Azure Network management API (version 2019-02-01, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-virtualnetworkgateway-2019-02-01-swagger. Use when a task mentions a virtual network gateway, a local network gateway or a gateway connection, or operations such as VirtualNetworkGateways_List, VirtualNetworkGatewayConnections_CreateOrUpdate, VirtualNetworkGatewayConnections_GetSharedKey.
---

# NetworkManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Azure Network management API and want a
typed, dependency-free client or ready-made MCP tools instead of writing HTTP
calls by hand.

Trigger phrases that should bring you here:

- "list the virtual network gateways in resource group `rg-network`"
- "create or update a VPN gateway" / "delete gateway `vpngw`"
- "tag this gateway connection" / "update the tags of local network gateway `lgw`"
- "get, set or reset the shared key of a connection"
- "show the BGP peer status of the gateway" / "which routes did the gateway learn?"
- "which routes is the gateway advertising to peer `10.0.0.1`?"
- "generate a VPN client package" / "download the VPN profile for a point-to-site client"
- "get or set the VPN client IPsec policy" / "reset the VPN client shared key"
- "build the VPN device configuration script for vendor `Cisco`"
- "list the connections of a gateway" / "list all gateway connections in a resource group"

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-02-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-02-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). Pass a bearer token as `accessToken`, or a `tokenProvider` function so the SDK can refresh it on a `401`.
5. Every call needs `subscriptionId` and `resourceGroupName`, plus the resource name for single-resource operations.

```ts
import { createClient } from "@orchid/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-02-01-swagger";

const client = createClient({ accessToken: "<your-bearer-token>" });
const gateways = await client.listVirtualNetworkGateways({
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-network",
});
```

## Operations (31)

| Method | Path | Operation |
|---|---|---|
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections` | `VirtualNetworkGatewayConnections_List` |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}` | `VirtualNetworkGatewayConnections_Get` |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}` | `VirtualNetworkGatewayConnections_CreateOrUpdate` |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}` | `VirtualNetworkGatewayConnections_Delete` |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}` | `VirtualNetworkGatewayConnections_UpdateTags` |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey` | `VirtualNetworkGatewayConnections_GetSharedKey` |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey` | `VirtualNetworkGatewayConnections_SetSharedKey` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset` | `VirtualNetworkGatewayConnections_ResetSharedKey` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript` | `VirtualNetworkGateways_VpnDeviceConfigurationScript` |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways` | `LocalNetworkGateways_List` |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}` | `LocalNetworkGateways_Get` |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}` | `LocalNetworkGateways_CreateOrUpdate` |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}` | `LocalNetworkGateways_Delete` |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}` | `LocalNetworkGateways_UpdateTags` |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways` | `VirtualNetworkGateways_List` |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}` | `VirtualNetworkGateways_Get` |
| `PUT` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}` | `VirtualNetworkGateways_CreateOrUpdate` |
| `DELETE` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}` | `VirtualNetworkGateways_Delete` |
| `PATCH` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}` | `VirtualNetworkGateways_UpdateTags` |
| `GET` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/connections` | `VirtualNetworkGateways_ListConnections` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage` | `VirtualNetworkGateways_Generatevpnclientpackage` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile` | `VirtualNetworkGateways_GenerateVpnProfile` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes` | `VirtualNetworkGateways_GetAdvertisedRoutes` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus` | `VirtualNetworkGateways_GetBgpPeerStatus` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes` | `VirtualNetworkGateways_GetLearnedRoutes` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnclientipsecparameters` | `VirtualNetworkGateways_GetVpnclientIpsecParameters` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl` | `VirtualNetworkGateways_GetVpnProfilePackageUrl` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/reset` | `VirtualNetworkGateways_Reset` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/resetvpnclientsharedkey` | `VirtualNetworkGateways_ResetVpnClientSharedKey` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters` | `VirtualNetworkGateways_SetVpnclientIpsecParameters` |
| `POST` | `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices` | `VirtualNetworkGateways_SupportedVpnDevices` |

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-02-01-swagger/`.

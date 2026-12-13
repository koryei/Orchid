---
name: apisguru-apis-azure-com-network-virtualnetworkgateway-2019-a9f1b
description: Call the NetworkManagementClient API (version 2019-08-01, 36 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-virtualnetworkgateway-2019-08-01-swagger. Use when a task mentions NetworkManagementClient, virtual network gateways, local network gateways, VPN connections, BGP peer status, or packet capture.
---

# NetworkManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should trigger this package:

- "List the virtual network gateways in resource group `rg1`."
- "Get the details of the VPN gateway `vpngw`."
- "Create or update a local network gateway."
- "Show the BGP peer status of the gateway." / "What routes has the gateway learned?"
- "Which routes is the gateway advertising to peer `10.0.0.1`?"
- "Generate a VPN client package for the point-to-site (P2S) clients."
- "Get or set the VPN client IPsec parameters."
- "How healthy are the connected VPN clients?" / "Reset the VPN client shared key."
- "Start or stop packet capture on the gateway or on a connection."
- "Read or reset the shared key of a site-to-site connection."
- "Which VPN devices are supported?" / "Give me the VPN device configuration script."

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and the `OrchidClient` class has one typed method per operation.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). Pass the token as `bearerToken` to `OrchidClient`; it is sent as `Authorization: Bearer <token>`.

```ts
import { OrchidClient } from "./src/index";

const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
const scope = { subscriptionId: "sub-id", resourceGroupName: "rg1" };

const gateways = await client.listVirtualNetworkGateways(scope);
const routes = await client.getAdvertisedRoutes(
  { ...scope, virtualNetworkGatewayName: "vpngw" },
  "10.0.0.1"
);
```

## Operations (36)

Every path below is relative to `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network`.

| Operation ID | Method and path | SDK method |
|---|---|---|
| `VirtualNetworkGatewayConnections_List` | `GET /connections` | `listVirtualNetworkGatewayConnections` |
| `VirtualNetworkGatewayConnections_Delete` | `DELETE /connections/{virtualNetworkGatewayConnectionName}` | `deleteVirtualNetworkGatewayConnection` |
| `VirtualNetworkGatewayConnections_Get` | `GET /connections/{virtualNetworkGatewayConnectionName}` | `getVirtualNetworkGatewayConnection` |
| `VirtualNetworkGatewayConnections_UpdateTags` | `PATCH /connections/{virtualNetworkGatewayConnectionName}` | `updateVirtualNetworkGatewayConnectionTags` |
| `VirtualNetworkGatewayConnections_CreateOrUpdate` | `PUT /connections/{virtualNetworkGatewayConnectionName}` | `createOrUpdateVirtualNetworkGatewayConnection` |
| `VirtualNetworkGatewayConnections_GetSharedKey` | `GET /connections/{virtualNetworkGatewayConnectionName}/sharedkey` | `getVirtualNetworkGatewayConnectionSharedKey` |
| `VirtualNetworkGatewayConnections_SetSharedKey` | `PUT /connections/{virtualNetworkGatewayConnectionName}/sharedkey` | `setVirtualNetworkGatewayConnectionSharedKey` |
| `VirtualNetworkGatewayConnections_ResetSharedKey` | `POST /connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset` | `resetVirtualNetworkGatewayConnectionSharedKey` |
| `VirtualNetworkGatewayConnections_StartPacketCapture` | `POST /connections/{virtualNetworkGatewayConnectionName}/startPacketCapture` | `startVirtualNetworkGatewayConnectionPacketCapture` |
| `VirtualNetworkGatewayConnections_StopPacketCapture` | `POST /connections/{virtualNetworkGatewayConnectionName}/stopPacketCapture` | `stopVirtualNetworkGatewayConnectionPacketCapture` |
| `VirtualNetworkGateways_VpnDeviceConfigurationScript` | `POST /connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript` | `vpnDeviceConfigurationScript` |
| `LocalNetworkGateways_List` | `GET /localNetworkGateways` | `listLocalNetworkGateways` |
| `LocalNetworkGateways_Delete` | `DELETE /localNetworkGateways/{localNetworkGatewayName}` | `deleteLocalNetworkGateway` |
| `LocalNetworkGateways_Get` | `GET /localNetworkGateways/{localNetworkGatewayName}` | `getLocalNetworkGateway` |
| `LocalNetworkGateways_UpdateTags` | `PATCH /localNetworkGateways/{localNetworkGatewayName}` | `updateLocalNetworkGatewayTags` |
| `LocalNetworkGateways_CreateOrUpdate` | `PUT /localNetworkGateways/{localNetworkGatewayName}` | `createOrUpdateLocalNetworkGateway` |
| `VirtualNetworkGateways_List` | `GET /virtualNetworkGateways` | `listVirtualNetworkGateways` |
| `VirtualNetworkGateways_Delete` | `DELETE /virtualNetworkGateways/{virtualNetworkGatewayName}` | `deleteVirtualNetworkGateway` |
| `VirtualNetworkGateways_Get` | `GET /virtualNetworkGateways/{virtualNetworkGatewayName}` | `getVirtualNetworkGateway` |
| `VirtualNetworkGateways_UpdateTags` | `PATCH /virtualNetworkGateways/{virtualNetworkGatewayName}` | `updateVirtualNetworkGatewayTags` |
| `VirtualNetworkGateways_CreateOrUpdate` | `PUT /virtualNetworkGateways/{virtualNetworkGatewayName}` | `createOrUpdateVirtualNetworkGateway` |
| `VirtualNetworkGateways_ListConnections` | `GET /virtualNetworkGateways/{virtualNetworkGatewayName}/connections` | `listConnectionsOfVirtualNetworkGateway` |
| `VirtualNetworkGateways_Generatevpnclientpackage` | `POST /virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage` | `generateVpnClientPackage` |
| `VirtualNetworkGateways_GenerateVpnProfile` | `POST /virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile` | `generateVpnProfile` |
| `VirtualNetworkGateways_GetAdvertisedRoutes` | `POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes` (query `peer`) | `getAdvertisedRoutes` |
| `VirtualNetworkGateways_GetBgpPeerStatus` | `POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus` (optional query `peer`) | `getBgpPeerStatus` |
| `VirtualNetworkGateways_GetLearnedRoutes` | `POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes` | `getLearnedRoutes` |
| `VirtualNetworkGateways_GetVpnclientConnectionHealth` | `POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getVpnClientConnectionHealth` | `getVpnClientConnectionHealth` |
| `VirtualNetworkGateways_GetVpnclientIpsecParameters` | `POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnclientipsecparameters` | `getVpnClientIpsecParameters` |
| `VirtualNetworkGateways_GetVpnProfilePackageUrl` | `POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl` | `getVpnProfilePackageUrl` |
| `VirtualNetworkGateways_Reset` | `POST /virtualNetworkGateways/{virtualNetworkGatewayName}/reset` (optional query `gatewayVip`) | `resetVirtualNetworkGateway` |
| `VirtualNetworkGateways_ResetVpnClientSharedKey` | `POST /virtualNetworkGateways/{virtualNetworkGatewayName}/resetvpnclientsharedkey` | `resetVpnClientSharedKey` |
| `VirtualNetworkGateways_SetVpnclientIpsecParameters` | `POST /virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters` | `setVpnClientIpsecParameters` |
| `VirtualNetworkGateways_StartPacketCapture` | `POST /virtualNetworkGateways/{virtualNetworkGatewayName}/startPacketCapture` | `startVirtualNetworkGatewayPacketCapture` |
| `VirtualNetworkGateways_StopPacketCapture` | `POST /virtualNetworkGateways/{virtualNetworkGatewayName}/stopPacketCapture` | `stopVirtualNetworkGatewayPacketCapture` |
| `VirtualNetworkGateways_SupportedVpnDevices` | `POST /virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices` | `supportedVpnDevices` |

## MCP tool names

Each operation is also an MCP tool. Names follow the pattern of the operation, for example `virtual_network_gateways_get`, `virtual_network_gateways_get_bgp_peer_status`, `local_network_gateways_create_or_update` and `virtual_network_gateway_connections_get_shared_key`. Most tools take `subscriptionId`, `resourceGroupName` and the resource name, plus an optional `apiVersion` override and a `body` where the operation sends one.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-08-01-swagger/`.

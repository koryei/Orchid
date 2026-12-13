---
name: apisguru-apis-azure-com-peering-2019-06-01-preview-swagger
description: Call the PeeringManagementClient API (version 2019-06-01-preview, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-peering-2019-06-01-preview-swagger. Use when a task mentions PeeringManagementClient or operations such as OperationsList, LegacyPeeringsList, PeerAsnsListBySubscription.
---

# PeeringManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PeeringManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-peering-2019-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-peering-2019-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (13)

- `OperationsList` — `GET /providers/Microsoft.Peering/operations`: Lists all of the available API operations for peering resources.
- `LegacyPeeringsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings`: Lists all of the legacy peerings under the given subscription matching the specified kind and…
- `PeerAsnsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns`: Lists all of the peer ASNs under the given subscription.
- `PeerAsnsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}`: Gets the peer ASN with the specified name under the given subscription.
- `PeerAsnsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}`: Creates a new peer ASN or updates an existing peer ASN with the specified name under the given…
- `PeerAsnsDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}`: Deletes an existing peer ASN with the specified name under the given subscription.
- `PeeringLocationsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations`: Lists all of the available peering locations for the specified kind of peering.
- `PeeringsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings`: Lists all of the peerings under the given subscription.
- `PeeringsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings`: Lists all of the peerings under the given subscription and resource group.
- `PeeringsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`: Gets an existing peering with the specified name under the given subscription and resource group.
- `PeeringsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`: Creates a new peering or updates an existing peering with the specified name under the given…
- `PeeringsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`: Deletes an existing peering with the specified name under the given subscription and resource group.
- `PeeringsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`: Updates tags for a peering with the specified name under the given subscription and resource group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-peering-2019-06-01-preview-swagger/`.

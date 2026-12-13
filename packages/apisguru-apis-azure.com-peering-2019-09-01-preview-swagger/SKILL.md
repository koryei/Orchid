---
name: apisguru-apis-azure-com-peering-2019-09-01-preview-swagger
description: Call the PeeringManagementClient API (version 2019-09-01-preview, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-peering-2019-09-01-preview-swagger. Use when a task mentions PeeringManagementClient or operations such as OperationsList, CheckServiceProviderAvailability, LegacyPeeringsList.
---

# PeeringManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PeeringManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-peering-2019-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-peering-2019-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 26 shown)

- `OperationsList` — `GET /providers/Microsoft.Peering/operations`: Lists all of the available API operations for peering resources.
- `CheckServiceProviderAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Peering/CheckServiceProviderAvailability`: Checks if the peering service provider is present within 1000 miles of customer's location
- `LegacyPeeringsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings`: Lists all of the legacy peerings under the given subscription matching the specified kind and…
- `PeerAsnsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns`: Lists all of the peer ASNs under the given subscription.
- `PeerAsnsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}`: Gets the peer ASN with the specified name under the given subscription.
- `PeerAsnsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}`: Creates a new peer ASN or updates an existing peer ASN with the specified name under the given…
- `PeerAsnsDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}`: Deletes an existing peer ASN with the specified name under the given subscription.
- `PeeringLocationsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations`: Lists all of the available peering locations for the specified kind of peering.
- `PeeringServiceLocationsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceLocations`: Lists all of the available locations for peering service.
- `PeeringServiceProvidersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceProviders`: Lists all of the available peering service locations for the specified kind of peering.
- `PeeringServicesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServices`: Lists all of the peerings under the given subscription.
- `PeeringsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings`: Lists all of the peerings under the given subscription.
- `PeeringServicesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices`: Lists all of the peering services under the given subscription and resource group.
- `PeeringServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}`: Gets an existing peering service with the specified name under the given subscription and resource…
- `PeeringServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}`: Creates a new peering service or updates an existing peering with the specified name under the…
- `PeeringServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}`: Deletes an existing peering service with the specified name under the given subscription and…
- `PeeringServicesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}`: Updates tags for a peering service with the specified name under the given subscription and…
- `PrefixesListByPeeringService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes`: Lists all prefixes under the given subscription, resource group and peering service.
- `PrefixesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}`: Gets an existing prefix with the specified name under the given subscription, resource group and…
- `PrefixesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}`: Creates a new prefix with the specified name under the given subscription, resource group and…
- `PrefixesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}`: Deletes an existing prefix with the specified name under the given subscription, resource group…
- `PeeringsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings`: Lists all of the peerings under the given subscription and resource group.
- `PeeringsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`: Gets an existing peering with the specified name under the given subscription and resource group.
- `PeeringsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`: Creates a new peering or updates an existing peering with the specified name under the given…
- `PeeringsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`: Deletes an existing peering with the specified name under the given subscription and resource group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-peering-2019-09-01-preview-swagger/`.

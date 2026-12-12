---
name: apisguru-apis-azure-com-privatedns-2018-09-01-swagger
description: Call the PrivateDnsManagementClient API (version 2018-09-01, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-privatedns-2018-09-01-swagger. Use when a task mentions PrivateDnsManagementClient or operations such as PrivateZonesList, PrivateZonesListByResourceGroup, PrivateZonesGet.
---

# PrivateDnsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PrivateDnsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-privatedns-2018-09-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-privatedns-2018-09-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (17)

- `PrivateZonesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/privateDnsZones`: Lists the Private DNS zones in all resource groups in a subscription.
- `PrivateZonesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones`: Lists the Private DNS zones within a resource group.
- `PrivateZonesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}`: Gets a Private DNS zone.
- `PrivateZonesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}`: Creates or updates a Private DNS zone.
- `PrivateZonesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}`: Deletes a Private DNS zone.
- `PrivateZonesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}`: Updates a Private DNS zone.
- `RecordSetsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/ALL`: Lists all record sets in a Private DNS zone.
- `VirtualNetworkLinksList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/virtualNetworkLinks`: Lists the virtual network links to the specified Private DNS zone.
- `VirtualNetworkLinksGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/virtualNetworkLinks/{virtualNetworkLinkName}`: Gets a virtual network link to the specified Private DNS zone.
- `VirtualNetworkLinksCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/virtualNetworkLinks/{virtualNetworkLinkName}`: Creates or updates a virtual network link to the specified Private DNS zone.
- `VirtualNetworkLinksDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/virtualNetworkLinks/{virtualNetworkLinkName}`: Deletes a virtual network link to the specified Private DNS zone.
- `VirtualNetworkLinksUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/virtualNetworkLinks/{virtualNetworkLinkName}`: Updates a virtual network link to the specified Private DNS zone.
- `RecordSetsListByType` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/{recordType}`: Lists the record sets of a specified type in a Private DNS zone.
- `RecordSetsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/{recordType}/{relativeRecordSetName}`: Gets a record set.
- `RecordSetsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/{recordType}/{relativeRecordSetName}`: Creates or updates a record set within a Private DNS zone.
- `RecordSetsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/{recordType}/{relativeRecordSetName}`: Deletes a record set from a Private DNS zone.
- `RecordSetsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/{recordType}/{relativeRecordSetName}`: Updates a record set within a Private DNS zone.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-privatedns-2018-09-01-swagger/`.

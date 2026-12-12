---
name: apisguru-apis-azure-com-dns-2015-05-04-preview-swagger
description: Call the DnsManagementClient API (version 2015-05-04-preview, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-dns-2015-05-04-preview-swagger. Use when a task mentions DnsManagementClient or operations such as ZonesListZonesInSubscription, ZonesListZonesInResourceGroup, ZonesGet.
---

# DnsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DnsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-dns-2015-05-04-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-dns-2015-05-04-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `ZonesListZonesInSubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones`: Lists the DNS zones within a resource group.
- `ZonesListZonesInResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones`: Lists the DNS zones within a resource group.
- `ZonesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}`: Gets a DNS zone.
- `ZonesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}`: Creates a DNS zone within a resource group.
- `ZonesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}`: Removes a DNS zone from a resource group.
- `RecordSetsListAll` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/recordsets`: Lists all RecordSets in a DNS zone.
- `RecordSetsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}`: Lists the RecordSets of a specified type in a DNS zone.
- `RecordSetsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}/{relativeRecordSetName}`: Gets a RecordSet.
- `RecordSetsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}/{relativeRecordSetName}`: Creates a RecordSet within a DNS zone.
- `RecordSetsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}/{relativeRecordSetName}`: Removes a RecordSet from a DNS zone.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-dns-2015-05-04-preview-swagger/`.

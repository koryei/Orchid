---
name: apisguru-apis-azure-com-dns-2018-05-01-swagger
description: Call the DnsManagementClient API (version 2018-05-01, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-dns-2018-05-01-swagger. Use when a task mentions DnsManagementClient or operations such as ZonesList, DnsResourceReferenceGetByTargetResources, ZonesListByResourceGroup.
---

# DnsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DnsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-dns-2018-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-dns-2018-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (14)

- `ZonesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones`: Lists the DNS zones in all resource groups in a subscription.
- `DnsResourceReferenceGetByTargetResources` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Network/getDnsResourceReference`: Returns the DNS records specified by the referencing targetResourceIds.
- `ZonesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones`: Lists the DNS zones within a resource group.
- `ZonesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}`: Gets a DNS zone.
- `ZonesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}`: Creates or updates a DNS zone.
- `ZonesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}`: Deletes a DNS zone.
- `ZonesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}`: Updates a DNS zone.
- `RecordSetsListAllByDnsZone` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/all`: Lists all record sets in a DNS zone.
- `RecordSetsListByDnsZone` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/recordsets`: Lists all record sets in a DNS zone.
- `RecordSetsListByType` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}`: Lists the record sets of a specified type in a DNS zone.
- `RecordSetsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}`: Gets a record set.
- `RecordSetsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}`: Creates or updates a record set within a DNS zone.
- `RecordSetsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}`: Deletes a record set from a DNS zone.
- `RecordSetsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}`: Updates a record set within a DNS zone.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-dns-2018-05-01-swagger/`.

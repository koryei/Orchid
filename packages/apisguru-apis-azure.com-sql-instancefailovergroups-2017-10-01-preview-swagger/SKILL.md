---
name: apisguru-apis-azure-com-sql-instancefailovergroups-2017-10-96f1a
description: Call the SqlManagementClient API (version 2017-10-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-instancefailovergroups-2017-10-01-preview-swagger. Use when a task mentions SqlManagementClient or operations such as InstanceFailoverGroupsListByLocation, InstanceFailoverGroupsGet, InstanceFailoverGroupsCreateOrUpdate.
---

# SqlManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SqlManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-instancefailovergroups-2017-10-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-instancefailovergroups-2017-10-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `InstanceFailoverGroupsListByLocation` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups`: Lists the failover groups in a location.
- `InstanceFailoverGroupsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}`: Gets a failover group.
- `InstanceFailoverGroupsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}`: Creates or updates a failover group.
- `InstanceFailoverGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}`: Deletes a failover group.
- `InstanceFailoverGroupsFailover` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}/failover`: Fails over from the current primary managed instance to this managed instance.
- `InstanceFailoverGroupsForceFailoverAllowDataLoss` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}/forceFailoverAllowDataLoss`: Fails over from the current primary managed instance to this managed instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-instancefailovergroups-2017-10-01-preview-swagger/`.

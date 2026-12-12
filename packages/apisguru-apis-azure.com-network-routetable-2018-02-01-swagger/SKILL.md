---
name: apisguru-apis-azure-com-network-routetable-2018-02-01-swagger
description: Call the NetworkManagementClient API (version 2018-02-01, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-routetable-2018-02-01-swagger. Use when a task mentions NetworkManagementClient or operations such as RouteTablesListAll, RouteTablesList, RouteTablesGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-routetable-2018-02-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-routetable-2018-02-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `RouteTablesListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables`: Gets all route tables in a subscription.
- `RouteTablesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables`: Gets all route tables in a resource group.
- `RouteTablesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}`: Gets the specified route table.
- `RouteTablesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}`: Create or updates a route table in a specified resource group.
- `RouteTablesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}`: Deletes the specified route table.
- `RouteTablesUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}`: Updates a route table tags.
- `RoutesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes`: Gets all routes in a route table.
- `RoutesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}`: Gets the specified route from a route table.
- `RoutesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}`: Creates or updates a route in the specified route table.
- `RoutesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}`: Deletes the specified route from a route table.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-routetable-2018-02-01-swagger/`.

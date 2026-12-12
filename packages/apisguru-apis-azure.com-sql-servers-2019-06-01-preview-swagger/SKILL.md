---
name: apisguru-apis-azure-com-sql-servers-2019-06-01-preview-swagger
description: Call the SqlManagementClient API (version 2019-06-01-preview, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-servers-2019-06-01-preview-swagger. Use when a task mentions SqlManagementClient or operations such as ServersCheckNameAvailability, ServersList, ServersListByResourceGroup.
---

# SqlManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SqlManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-servers-2019-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-servers-2019-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `ServersCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Sql/checkNameAvailability`: Determines whether a resource can be created with the specified name.
- `ServersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/servers`: Gets a list of all servers in the subscription.
- `ServersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers`: Gets a list of servers in a resource groups.
- `ServersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}`: Gets a server.
- `ServersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}`: Creates or updates a server.
- `ServersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}`: Deletes a server.
- `ServersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}`: Updates a server.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-servers-2019-06-01-preview-swagger/`.

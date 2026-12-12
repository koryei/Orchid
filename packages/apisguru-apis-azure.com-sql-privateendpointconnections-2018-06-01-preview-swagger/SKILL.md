---
name: apisguru-apis-azure-com-sql-privateendpointconnections-201-c36d6
description: Call the SqlManagementClient API (version 2018-06-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-privateendpointconnections-2018-06-01-preview-swagger. Use when a task mentions SqlManagementClient or operations such as PrivateEndpointConnectionsListByServer, PrivateEndpointConnectionsGet, PrivateEndpointConnectionsCreateOrUpdate.
---

# SqlManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SqlManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-privateendpointconnections-2018-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-privateendpointconnections-2018-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `PrivateEndpointConnectionsListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/privateEndpointConnections`: Gets all private endpoint connections on a server.
- `PrivateEndpointConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}`: Gets a private endpoint connection.
- `PrivateEndpointConnectionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}`: Approve or reject a private endpoint connection with a given name.
- `PrivateEndpointConnectionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}`: Deletes a private endpoint connection with a given name.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-privateendpointconnections-2018-06-01-preview-swagger/`.

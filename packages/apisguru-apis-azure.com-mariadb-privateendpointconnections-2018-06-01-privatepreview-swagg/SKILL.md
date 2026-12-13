---
name: apisguru-apis-azure-com-mariadb-privateendpointconnections-c4c79
description: Call the MariaDBManagementClient API (version 2018-06-01-privatepreview, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-mariadb-privateendpointconnections-2018-06-01-privatepreview-swagg. Use when a task mentions MariaDBManagementClient or operations such as PrivateEndpointConnectionsListByServer, PrivateEndpointConnectionsGet, PrivateEndpointConnectionsCreateOrUpdate.
---

# MariaDBManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MariaDBManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-mariadb-privateendpointconnections-2018-06-01-privatepreview-swagg/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-mariadb-privateendpointconnections-2018-06-01-privatepreview-swagg/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `PrivateEndpointConnectionsListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateEndpointConnections`: Gets all private endpoint connections on a server.
- `PrivateEndpointConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}`: Gets a private endpoint connection.
- `PrivateEndpointConnectionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}`: Approve or reject a private endpoint connection with a given name.
- `PrivateEndpointConnectionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}`: Deletes a private endpoint connection with a given name.
- `PrivateEndpointConnectionsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateEndpointConnections/{privateEndpointConnectionName}`: Updates tags on private endpoint connection.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-mariadb-privateendpointconnections-2018-06-01-privatepreview-swagg/`.

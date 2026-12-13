---
name: apisguru-apis-azure-com-mariadb-privatelinkresources-2018-3fbdb
description: Call the MariaDBManagementClient API (version 2018-06-01-privatepreview, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-mariadb-privatelinkresources-2018-06-01-privatepreview-swagger. Use when a task mentions MariaDBManagementClient or operations such as PrivateLinkResourcesListByServer, PrivateLinkResourcesGet.
---

# MariaDBManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MariaDBManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-mariadb-privatelinkresources-2018-06-01-privatepreview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-mariadb-privatelinkresources-2018-06-01-privatepreview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `PrivateLinkResourcesListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateLinkResources`: Gets the private link resources for MariaDB server.
- `PrivateLinkResourcesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateLinkResources/{groupName}`: Gets a private link resource for MariaDB server.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-mariadb-privatelinkresources-2018-06-01-privatepreview-swagger/`.

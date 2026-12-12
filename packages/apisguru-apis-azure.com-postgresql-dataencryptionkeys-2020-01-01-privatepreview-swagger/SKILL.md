---
name: apisguru-apis-azure-com-postgresql-dataencryptionkeys-2020-2c2e8
description: Call the PostgreSQLManagementClient API (version 2020-01-01-privatepreview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-postgresql-dataencryptionkeys-2020-01-01-privatepreview-swagger. Use when a task mentions PostgreSQLManagementClient or operations such as ServerKeysListByInstance, ServerKeysGet, ServerKeysCreateOrUpdate.
---

# PostgreSQLManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PostgreSQLManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-postgresql-dataencryptionkeys-2020-01-01-privatepreview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-postgresql-dataencryptionkeys-2020-01-01-privatepreview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `ServerKeysListByInstance` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/keys`: Gets a list of Server keys.
- `ServerKeysGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/keys/{keyName}`: Gets a PostgreSQL Server key.
- `ServerKeysCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/keys/{keyName}`: Creates or updates a PostgreSQL Server key.
- `ServerKeysDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/keys/{keyName}`: Deletes the PostgreSQL Server key with the given name.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-postgresql-dataencryptionkeys-2020-01-01-privatepreview-swagger/`.

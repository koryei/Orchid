---
name: apisguru-apis-azure-com-sql-replicationlinks-2014-04-01-swagger
description: Call the Azure SQL Database replication links API (version 2014-04-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-replicationlinks-2014-04-01-swagger. Use when a task mentions Azure SQL Database replication links or operations such as ReplicationLinksListByDatabase, ReplicationLinksGet, ReplicationLinksDelete.
---

# Azure SQL Database replication links

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure SQL Database replication links API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-replicationlinks-2014-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-replicationlinks-2014-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `ReplicationLinksListByDatabase` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks`: Lists a database's replication links.
- `ReplicationLinksGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks/{linkId}`: Gets a database replication link.
- `ReplicationLinksDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks/{linkId}`: Deletes a database replication link.
- `ReplicationLinksFailover` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks/{linkId}/failover`: Sets which replica database is primary by failing over from the current primary replica database.
- `ReplicationLinksFailoverAllowDataLoss` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/replicationLinks/{linkId}/forceFailoverAllowDataLoss`: Sets which replica database is primary by failing over from the current primary replica database.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-replicationlinks-2014-04-01-swagger/`.

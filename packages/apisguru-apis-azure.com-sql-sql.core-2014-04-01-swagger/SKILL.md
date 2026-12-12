---
name: apisguru-apis-azure-com-sql-sql-core-2014-04-01-swagger
description: Call the Azure SQL Database API (version 2014-04-01, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-sql.core-2014-04-01-swagger. Use when a task mentions Azure SQL Database or operations such as ServiceTierAdvisorsListByDatabase, ServiceTierAdvisorsGet, TransparentDataEncryptionsGet.
---

# Azure SQL Database

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure SQL Database API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-sql.core-2014-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-sql.core-2014-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `ServiceTierAdvisorsListByDatabase` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/serviceTierAdvisors`: Returns service tier advisors for specified database.
- `ServiceTierAdvisorsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/serviceTierAdvisors/{serviceTierAdvisorName}`: Gets a service tier advisor.
- `TransparentDataEncryptionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/transparentDataEncryption/{transparentDataEncryptionName}`: Gets a database's transparent data encryption configuration.
- `TransparentDataEncryptionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/transparentDataEncryption/{transparentDataEncryptionName}`: Creates or updates a database's transparent data encryption configuration.
- `TransparentDataEncryptionActivitiesListByConfiguration` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/transparentDataEncryption/{transparentDataEncryptionName}/operationResults`: Returns a database's transparent data encryption operation result.
- `ElasticPoolActivitiesListByElasticPool` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}/elasticPoolActivity`: Returns elastic pool activities.
- `ElasticPoolDatabaseActivitiesListByElasticPool` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}/elasticPoolDatabaseActivity`: Returns activity on databases inside of an elastic pool.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-sql.core-2014-04-01-swagger/`.

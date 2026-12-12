---
name: apisguru-apis-azure-com-sql-disasterrecoveryconfigurations-c93f2
description: Call the Azure SQL Database disaster recovery configurations API (version 2014-04-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-disasterrecoveryconfigurations-2014-04-01-swagger. Use when a task mentions Azure SQL Database disaster recovery configurations or operations such as DisasterRecoveryConfigurationsList, DisasterRecoveryConfigurationsGet, DisasterRecoveryConfigurationsCreateOrUpdate.
---

# Azure SQL Database disaster recovery configurations

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure SQL Database disaster recovery configurations API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-disasterrecoveryconfigurations-2014-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-disasterrecoveryconfigurations-2014-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `DisasterRecoveryConfigurationsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/disasterRecoveryConfiguration`: Lists a server's disaster recovery configuration.
- `DisasterRecoveryConfigurationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/disasterRecoveryConfiguration/{disasterRecoveryConfigurationName}`: Gets a disaster recovery configuration.
- `DisasterRecoveryConfigurationsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/disasterRecoveryConfiguration/{disasterRecoveryConfigurationName}`: Creates or updates a disaster recovery configuration.
- `DisasterRecoveryConfigurationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/disasterRecoveryConfiguration/{disasterRecoveryConfigurationName}`: Deletes a disaster recovery configuration.
- `DisasterRecoveryConfigurationsFailover` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/disasterRecoveryConfiguration/{disasterRecoveryConfigurationName}/failover`: Fails over from the current primary server to this server.
- `DisasterRecoveryConfigurationsFailoverAllowDataLoss` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/disasterRecoveryConfiguration/{disasterRecoveryConfigurationName}/forceFailoverAllowDataLoss`: Fails over from the current primary server to this server.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-disasterrecoveryconfigurations-2014-04-01-swagger/`.

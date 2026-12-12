---
name: apisguru-apis-azure-com-azuredata-2017-03-01-preview-swagger
description: Call the AzureDataManagementClient API (version 2017-03-01-preview, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azuredata-2017-03-01-preview-swagger. Use when a task mentions AzureDataManagementClient or operations such as OperationsList, SqlServerRegistrationsList, SqlServerRegistrationsListByResourceGroup.
---

# AzureDataManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AzureDataManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azuredata-2017-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azuredata-2017-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (11)

- `OperationsList` — `GET /providers/Microsoft.AzureData/operations`: Lists all of the available SQL Server Registration API operations.
- `SqlServerRegistrationsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AzureData/sqlServerRegistrations`: Gets all SQL Server registrations in a subscription.
- `SqlServerRegistrationsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations`: Gets all SQL Server registrations in a resource group.
- `SqlServerRegistrationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}`: Gets a SQL Server registration.
- `SqlServerRegistrationsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}`: Creates or updates a SQL Server registration.
- `SqlServerRegistrationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}`: Deletes a SQL Server registration.
- `SqlServerRegistrationsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}`: Updates SQL Server Registration tags.
- `SqlServersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}/sqlServers`: Gets all SQL Servers in a SQL Server Registration.
- `SqlServersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}/sqlServers/{sqlServerName}`: Gets a SQL Server.
- `SqlServersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}/sqlServers/{sqlServerName}`: Creates or updates a SQL Server.
- `SqlServersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}/sqlServers/{sqlServerName}`: Deletes a SQL Server.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azuredata-2017-03-01-preview-swagger/`.

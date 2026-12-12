---
name: apisguru-apis-azure-com-mysql-2017-12-01-swagger
description: Call the MySQLManagementClient API (version 2017-12-01, 46 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-mysql-2017-12-01-swagger. Use when a task mentions MySQLManagementClient or operations such as OperationsList, CheckNameAvailabilityExecute, LocationBasedPerformanceTierList.
---

# MySQLManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MySQLManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-mysql-2017-12-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-mysql-2017-12-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 46 shown)

- `OperationsList` — `GET /providers/Microsoft.DBforMySQL/operations`: Lists all of the available REST API operations.
- `CheckNameAvailabilityExecute` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/checkNameAvailability`: Check the availability of name for resource
- `LocationBasedPerformanceTierList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/performanceTiers`: List all the performance tiers at specified location in a given subscription.
- `LocationBasedRecommendedActionSessionsOperationStatusGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}`: Recommendation action session operation status.
- `LocationBasedRecommendedActionSessionsResultList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}`: Recommendation action session operation result.
- `ServersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/servers`: List all the servers in a given subscription.
- `ServersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers`: List all the servers in a given resource group.
- `ServersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}`: Gets information about a server.
- `ServersCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}`: Creates a new server or updates an existing server.
- `ServersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}`: Deletes a server.
- `ServersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}`: Updates an existing server.
- `ServerAdministratorsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/Administrators/activeDirectory`: Gets information about a AAD server administrator.
- `ServerAdministratorsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/Administrators/activeDirectory`: Creates or update active directory administrator on an existing server.
- `ServerAdministratorsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/Administrators/activeDirectory`: Deletes AAD Administrator.
- `ServerAdministratorsListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/administrators`: Returns a list of server Administrators.
- `AdvisorsListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors`: List recommendation action advisors.
- `AdvisorsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}`: Get a recommendation action advisor.
- `CreateRecommendedActionSession` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}/createRecommendedActionSession`: Create recommendation action session for the advisor.
- `RecommendedActionsListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}/recommendedActions`: Retrieve recommended actions from the advisor.
- `RecommendedActionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}/recommendedActions/{recommendedActionName}`: Retrieve recommended actions from the advisor.
- `ConfigurationsListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/configurations`: List all the configurations in a given server.
- `ConfigurationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/configurations/{configurationName}`: Gets information about a configuration of server.
- `ConfigurationsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/configurations/{configurationName}`: Updates a configuration of a server.
- `DatabasesListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/databases`: List all the databases in a given server.
- `DatabasesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/databases/{databaseName}`: Gets information about a database.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-mysql-2017-12-01-swagger/`.

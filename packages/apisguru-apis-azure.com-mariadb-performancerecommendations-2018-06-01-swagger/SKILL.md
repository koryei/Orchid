---
name: apisguru-apis-azure-com-mariadb-performancerecommendations-9e607
description: Call the MariaDBManagementClient API (version 2018-06-01, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-mariadb-performancerecommendations-2018-06-01-swagger. Use when a task mentions MariaDBManagementClient or operations such as LocationBasedRecommendedActionSessionsOperationStatusGet, LocationBasedRecommendedActionSessionsResultList, AdvisorsListByServer.
---

# MariaDBManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MariaDBManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-mariadb-performancerecommendations-2018-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-mariadb-performancerecommendations-2018-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `LocationBasedRecommendedActionSessionsOperationStatusGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}`: Recommendation action session operation status.
- `LocationBasedRecommendedActionSessionsResultList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}`: Recommendation action session operation result.
- `AdvisorsListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors`: List recommendation action advisors.
- `AdvisorsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors/{advisorName}`: Get a recommendation action advisor.
- `CreateRecommendedActionSession` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors/{advisorName}/createRecommendedActionSession`: Create recommendation action session for the advisor.
- `RecommendedActionsListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors/{advisorName}/recommendedActions`: Retrieve recommended actions from the advisor.
- `RecommendedActionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors/{advisorName}/recommendedActions/{recommendedActionName}`: Retrieve recommended actions from the advisor.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-mariadb-performancerecommendations-2018-06-01-swagger/`.

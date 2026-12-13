---
name: apisguru-apis-azure-com-advisor-2020-01-01-swagger
description: Call the AdvisorManagementClient API (version 2020-01-01, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-advisor-2020-01-01-swagger. Use when a task mentions AdvisorManagementClient or operations such as RecommendationMetadataList, RecommendationMetadataGet, OperationsList.
---

# AdvisorManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AdvisorManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-advisor-2020-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-advisor-2020-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (15)

- `RecommendationMetadataList` — `GET /providers/Microsoft.Advisor/metadata`: Gets the list of metadata entities.
- `RecommendationMetadataGet` — `GET /providers/Microsoft.Advisor/metadata/{name}`: Gets the metadata entity.
- `OperationsList` — `GET /providers/Microsoft.Advisor/operations`: Lists all the available Advisor REST API operations.
- `ConfigurationsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/configurations`: Retrieve Azure Advisor configurations.
- `ConfigurationsCreateInSubscription` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/configurations/{configurationName}`: Create/Overwrite Azure Advisor configuration.
- `RecommendationsGenerate` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations`: Initiates the recommendation generation or computation process for a subscription.
- `RecommendationsGetGenerateStatus` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations/{operationId}`: Retrieves the status of the recommendation computation or generation process.
- `RecommendationsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/recommendations`: Obtains cached recommendations for a subscription.
- `SuppressionsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Advisor/suppressions`: Retrieves the list of snoozed or dismissed suppressions for a subscription.
- `ConfigurationsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.Advisor/configurations`: Retrieve Azure Advisor configurations.
- `ConfigurationsCreateInResourceGroup` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.Advisor/configurations/{configurationName}`: Create/Overwrite Azure Advisor configuration.
- `RecommendationsGet` — `GET /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}`: Obtains details of a cached recommendation.
- `SuppressionsGet` — `GET /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}`: Obtains the details of a suppression.
- `SuppressionsCreate` — `PUT /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}`: Enables the snoozed or dismissed attribute of a recommendation.
- `SuppressionsDelete` — `DELETE /{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}`: Enables the activation of a snoozed or dismissed recommendation.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-advisor-2020-01-01-swagger/`.

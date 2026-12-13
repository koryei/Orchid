---
name: apisguru-apis-azure-com-security-iotsecuritysolutionanalyt-78570
description: Call the Security Center API (version 2017-08-01-preview, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-iotsecuritysolutionanalytics-2017-08-01-preview-swagger. Use when a task mentions Security Center or operations such as IoTSecuritySolutionsAnalyticsGetAll, IoTSecuritySolutionsAnalyticsGetDefault, IoTSecuritySolutionsAnalyticsAggregatedAlertsList.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-iotsecuritysolutionanalytics-2017-08-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-iotsecuritysolutionanalytics-2017-08-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `IoTSecuritySolutionsAnalyticsGetAll` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels`: Security Analytics of a security solution
- `IoTSecuritySolutionsAnalyticsGetDefault` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default`: Security Analytics of a security solution
- `IoTSecuritySolutionsAnalyticsAggregatedAlertsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedAlerts`: Security Analytics of a security solution
- `IoTSecuritySolutionsAnalyticsAggregatedAlertGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedAlerts/{aggregatedAlertName}`: Security Analytics of a security solution
- `IoTSecuritySolutionsAnalyticsAggregatedAlertDismiss` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedAlerts/{aggregatedAlertName}/dismiss`: Security Analytics of a security solution
- `IoTSecuritySolutionsAnalyticsRecommendationsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedRecommendations`: Security Analytics of a security solution
- `IoTSecuritySolutionsAnalyticsRecommendationGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedRecommendations/{aggregatedRecommendationName}`: Security Analytics of a security solution

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-iotsecuritysolutionanalytics-2017-08-01-preview-swagger/`.

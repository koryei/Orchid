---
name: apisguru-apis-azure-com-security-iotsecuritysolutionanalyt-dfd5a
description: Call the Security Center API (version 2019-08-01, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-iotsecuritysolutionanalytics-2019-08-01-swagger. Use when a task mentions Security Center or operations such as IotSecuritySolutionAnalyticsList, IotSecuritySolutionAnalyticsGet, IotSecuritySolutionsAnalyticsAggregatedAlertList.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-iotsecuritysolutionanalytics-2019-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-iotsecuritysolutionanalytics-2019-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `IotSecuritySolutionAnalyticsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels`: Use this method to get IoT security Analytics metrics in an array.
- `IotSecuritySolutionAnalyticsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default`: Use this method to get IoT Security Analytics metrics.
- `IotSecuritySolutionsAnalyticsAggregatedAlertList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedAlerts`: Use this method to get the aggregated alert list of yours IoT Security solution.
- `IotSecuritySolutionsAnalyticsAggregatedAlertGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedAlerts/{aggregatedAlertName}`: Use this method to get a single the aggregated alert of yours IoT Security solution.
- `IotSecuritySolutionsAnalyticsAggregatedAlertDismiss` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedAlerts/{aggregatedAlertName}/dismiss`: Use this method to dismiss an aggregated IoT Security Solution Alert.
- `IotSecuritySolutionsAnalyticsRecommendationList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedRecommendations`: Use this method to get the list of aggregated security analytics recommendations of yours IoT…
- `IotSecuritySolutionsAnalyticsRecommendationGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels/default/aggregatedRecommendations/{aggregatedRecommendationName}`: Use this method to get the aggregated security analytics recommendation of yours IoT Security…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-iotsecuritysolutionanalytics-2019-08-01-swagger/`.

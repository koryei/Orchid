---
name: apisguru-apis-azure-com-web-recommendations-2018-02-01-swagger
description: Call the Recommendations API Client API (version 2018-02-01, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-recommendations-2018-02-01-swagger. Use when a task mentions Recommendations API Client or operations such as RecommendationsList, RecommendationsResetAllFilters, RecommendationsDisableRecommendationForSubscription.
---

# Recommendations API Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Recommendations API Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-recommendations-2018-02-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-recommendations-2018-02-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (15)

- `RecommendationsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations`: List all recommendations for a subscription.
- `RecommendationsResetAllFilters` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/reset`: Reset all recommendation opt-out settings for a subscription.
- `RecommendationsDisableRecommendationForSubscription` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/{name}/disable`: Disables the specified rule so it will not apply to a subscription in the future.
- `RecommendationsListHistoryForHostingEnvironment` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendationHistory`: Get past recommendations for an app, optionally specified by the time range.
- `RecommendationsListRecommendedRulesForHostingEnvironment` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations`: Get all recommendations for an app.
- `RecommendationsDisableAllForHostingEnvironment` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/disable`: Disable all recommendations for an app.
- `RecommendationsResetAllFiltersForHostingEnvironment` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/reset`: Reset all recommendation opt-out settings for an app.
- `RecommendationsGetRuleDetailsByHostingEnvironment` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/{name}`: Get a recommendation rule for an app.
- `RecommendationsDisableRecommendationForHostingEnvironment` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/{name}/disable`: Disables the specific rule for a web site permanently.
- `RecommendationsListHistoryForWebApp` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendationHistory`: Get past recommendations for an app, optionally specified by the time range.
- `RecommendationsListRecommendedRulesForWebApp` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations`: Get all recommendations for an app.
- `RecommendationsDisableAllForWebApp` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/disable`: Disable all recommendations for an app.
- `RecommendationsResetAllFiltersForWebApp` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/reset`: Reset all recommendation opt-out settings for an app.
- `RecommendationsGetRuleDetailsByWebApp` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/{name}`: Get a recommendation rule for an app.
- `RecommendationsDisableRecommendationForSite` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/{name}/disable`: Disables the specific rule for a web site permanently.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-recommendations-2018-02-01-swagger/`.

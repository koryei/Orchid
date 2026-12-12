---
name: apisguru-apis-azure-com-applicationinsights-webtests-api-2-10904
description: Call the ApplicationInsightsManagementClient API (version 2015-05-01, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-webtestsapi-2015-05-01-swagger. Use when a task mentions ApplicationInsightsManagementClient or operations such as WebTestsList, WebTestsListByComponent, WebTestsListByResourceGroup.
---

# ApplicationInsightsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApplicationInsightsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-webtests_api-2015-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-webtests_api-2015-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `WebTestsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Insights/webtests`: Get all Application Insights web test alerts definitions within a subscription.
- `WebTestsListByComponent` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{componentName}/webtests`: Get all Application Insights web tests defined for the specified component.
- `WebTestsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests`: Get all Application Insights web tests defined within a specified resource group.
- `WebTestsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests/{webTestName}`: Get a specific Application Insights web test definition.
- `WebTestsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests/{webTestName}`: Creates or updates an Application Insights web test definition.
- `WebTestsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests/{webTestName}`: Deletes an Application Insights web test.
- `WebTestsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests/{webTestName}`: Creates or updates an Application Insights web test definition.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-webtests_api-2015-05-01-swagger/`.

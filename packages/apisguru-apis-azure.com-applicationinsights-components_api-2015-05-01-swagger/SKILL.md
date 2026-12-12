---
name: apisguru-apis-azure-com-applicationinsights-components-api-e1214
description: Call the ApplicationInsightsManagementClient API (version 2015-05-01, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-componentsapi-2015-05-01-swagger. Use when a task mentions ApplicationInsightsManagementClient or operations such as ComponentsList, ComponentsListByResourceGroup, ComponentsGet.
---

# ApplicationInsightsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApplicationInsightsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-components_api-2015-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-components_api-2015-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `ComponentsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Insights/components`: Gets a list of all Application Insights components within a subscription.
- `ComponentsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components`: Gets a list of Application Insights components within a resource group.
- `ComponentsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}`: Returns an Application Insights component.
- `ComponentsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}`: Creates (or updates) an Application Insights component.
- `ComponentsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}`: Deletes an Application Insights component.
- `ComponentsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}`: Updates an existing component's tags.
- `ComponentsGetPurgeStatus` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/operations/{purgeId}`: Get status for an ongoing purge operation.
- `ComponentsPurge` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/purge`: Purges data in an Application Insights component by a set of user-defined filters.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-components_api-2015-05-01-swagger/`.

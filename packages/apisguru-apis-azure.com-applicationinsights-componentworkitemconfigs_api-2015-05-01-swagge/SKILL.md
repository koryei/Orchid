---
name: apisguru-apis-azure-com-applicationinsights-componentworki-bfb69
description: Call the ApplicationInsightsManagementClient API (version 2015-05-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-componentworkitemconfigsapi-2015-05-01-swagge. Use when a task mentions ApplicationInsightsManagementClient or operations such as WorkItemConfigurationsGetDefault, WorkItemConfigurationsList, WorkItemConfigurationsCreate.
---

# ApplicationInsightsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApplicationInsightsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-componentworkitemconfigs_api-2015-05-01-swagge/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-componentworkitemconfigs_api-2015-05-01-swagge/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `WorkItemConfigurationsGetDefault` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/DefaultWorkItemConfig`: Gets default work item configurations that exist for the application
- `WorkItemConfigurationsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/WorkItemConfigs`: Gets the list work item configurations that exist for the application
- `WorkItemConfigurationsCreate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/WorkItemConfigs`: Create a work item configuration for an Application Insights component.
- `WorkItemConfigurationsGetItem` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/WorkItemConfigs/{workItemConfigId}`: Gets specified work item configuration for an Application Insights component.
- `WorkItemConfigurationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/WorkItemConfigs/{workItemConfigId}`: Delete a work item configuration of an Application Insights component.
- `WorkItemConfigurationsUpdateItem` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/WorkItemConfigs/{workItemConfigId}`: Update a work item configuration for an Application Insights component.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-componentworkitemconfigs_api-2015-05-01-swagge/`.

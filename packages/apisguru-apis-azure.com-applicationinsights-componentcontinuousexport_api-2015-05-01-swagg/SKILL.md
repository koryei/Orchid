---
name: apisguru-apis-azure-com-applicationinsights-componentconti-ab5ef
description: Call the ApplicationInsightsManagementClient API (version 2015-05-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-componentcontinuousexportapi-2015-05-01-swagg. Use when a task mentions ApplicationInsightsManagementClient or operations such as ExportConfigurationsList, ExportConfigurationsCreate, ExportConfigurationsGet.
---

# ApplicationInsightsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApplicationInsightsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-componentcontinuousexport_api-2015-05-01-swagg/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-componentcontinuousexport_api-2015-05-01-swagg/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `ExportConfigurationsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/exportconfiguration`: Gets a list of Continuous Export configuration of an Application Insights component.
- `ExportConfigurationsCreate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/exportconfiguration`: Create a Continuous Export configuration of an Application Insights component.
- `ExportConfigurationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/exportconfiguration/{exportId}`: Get the Continuous Export configuration for this export id.
- `ExportConfigurationsUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/exportconfiguration/{exportId}`: Update the Continuous Export configuration for this export id.
- `ExportConfigurationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/exportconfiguration/{exportId}`: Delete a Continuous Export configuration of an Application Insights component.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-componentcontinuousexport_api-2015-05-01-swagg/`.

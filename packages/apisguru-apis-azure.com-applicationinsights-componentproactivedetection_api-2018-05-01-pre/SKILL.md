---
name: apisguru-apis-azure-com-applicationinsights-componentproac-78204
description: Call the ApplicationInsightsManagementClient API (version 2018-05-01-preview, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-componentproactivedetectionapi-2018-05-01-pre. Use when a task mentions ApplicationInsightsManagementClient or operations such as ProactiveDetectionConfigurationsList, ProactiveDetectionConfigurationsGet, ProactiveDetectionConfigurationsUpdate.
---

# ApplicationInsightsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApplicationInsightsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-componentproactivedetection_api-2018-05-01-pre/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-componentproactivedetection_api-2018-05-01-pre/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `ProactiveDetectionConfigurationsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs`: Gets a list of ProactiveDetection configurations of an Application Insights component.
- `ProactiveDetectionConfigurationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs/{ConfigurationId}`: Get the ProactiveDetection configuration for this configuration id.
- `ProactiveDetectionConfigurationsUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs/{ConfigurationId}`: Update the ProactiveDetection configuration for this configuration id.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-componentproactivedetection_api-2018-05-01-pre/`.

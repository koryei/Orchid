---
name: apisguru-apis-azure-com-monitor-autoscale-api-2015-04-01-swagger
description: Call the MonitorManagementClient API (version 2015-04-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-autoscaleapi-2015-04-01-swagger. Use when a task mentions MonitorManagementClient or operations such as AutoscaleSettingsListBySubscription, AutoscaleSettingsListByResourceGroup, AutoscaleSettingsGet.
---

# MonitorManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MonitorManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-autoscale_api-2015-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-autoscale_api-2015-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `AutoscaleSettingsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/autoscalesettings`: Lists the autoscale settings for a subscription
- `AutoscaleSettingsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings`: Lists the autoscale settings for a resource group
- `AutoscaleSettingsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}`: Gets an autoscale setting
- `AutoscaleSettingsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}`: Creates or updates an autoscale setting.
- `AutoscaleSettingsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}`: Deletes and autoscale setting
- `AutoscaleSettingsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}`: Updates an existing AutoscaleSettingsResource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-autoscale_api-2015-04-01-swagger/`.

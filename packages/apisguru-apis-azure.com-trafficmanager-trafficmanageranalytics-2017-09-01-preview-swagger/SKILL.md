---
name: apisguru-apis-azure-com-trafficmanager-trafficmanageranaly-5b322
description: Call the TrafficManagerManagementClient API (version 2017-09-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-trafficmanager-trafficmanageranalytics-2017-09-01-preview-swagger. Use when a task mentions TrafficManagerManagementClient or operations such as TrafficManagerUserMetricsKeysGet, TrafficManagerUserMetricsKeysCreateOrUpdate, TrafficManagerUserMetricsKeysDelete.
---

# TrafficManagerManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TrafficManagerManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-trafficmanager-trafficmanageranalytics-2017-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-trafficmanager-trafficmanageranalytics-2017-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `TrafficManagerUserMetricsKeysGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys`: Get the subscription-level key used for Real User Metrics collection.
- `TrafficManagerUserMetricsKeysCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys`: Create or update a subscription-level key used for Real User Metrics collection.
- `TrafficManagerUserMetricsKeysDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys`: Delete a subscription-level key used for Real User Metrics collection.
- `HeatMapGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/heatMaps/{heatMapType}`: Gets latest heatmap for Traffic Manager profile.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-trafficmanager-trafficmanageranalytics-2017-09-01-preview-swagger/`.

---
name: apisguru-apis-azure-com-trafficmanager-2018-04-01-swagger
description: Call the TrafficManagerManagementClient API (version 2018-04-01, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-trafficmanager-2018-04-01-swagger. Use when a task mentions TrafficManagerManagementClient or operations such as ProfilesCheckTrafficManagerRelativeDnsNameAvailability, GeographicHierarchiesGetDefault, TrafficManagerUserMetricsKeysGet.
---

# TrafficManagerManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TrafficManagerManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-trafficmanager-2018-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-trafficmanager-2018-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (16)

- `ProfilesCheckTrafficManagerRelativeDnsNameAvailability` — `POST /providers/Microsoft.Network/checkTrafficManagerNameAvailability`: Checks the availability of a Traffic Manager Relative DNS name.
- `GeographicHierarchiesGetDefault` — `GET /providers/Microsoft.Network/trafficManagerGeographicHierarchies/default`: Gets the default Geographic Hierarchy used by the Geographic traffic routing method.
- `TrafficManagerUserMetricsKeysGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default`: Get the subscription-level key used for Real User Metrics collection.
- `TrafficManagerUserMetricsKeysCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default`: Create or update a subscription-level key used for Real User Metrics collection.
- `TrafficManagerUserMetricsKeysDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default`: Delete a subscription-level key used for Real User Metrics collection.
- `ProfilesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles`: Lists all Traffic Manager profiles within a subscription.
- `ProfilesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles`: Lists all Traffic Manager profiles within a resource group.
- `ProfilesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}`: Gets a Traffic Manager profile.
- `ProfilesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}`: Create or update a Traffic Manager profile.
- `ProfilesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}`: Deletes a Traffic Manager profile.
- `ProfilesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}`: Update a Traffic Manager profile.
- `HeatMapGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/heatMaps/{heatMapType}`: Gets latest heatmap for Traffic Manager profile.
- `EndpointsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}`: Gets a Traffic Manager endpoint.
- `EndpointsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}`: Create or update a Traffic Manager endpoint.
- `EndpointsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}`: Deletes a Traffic Manager endpoint.
- `EndpointsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}`: Update a Traffic Manager endpoint.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-trafficmanager-2018-04-01-swagger/`.

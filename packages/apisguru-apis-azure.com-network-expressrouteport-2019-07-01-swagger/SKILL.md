---
name: apisguru-apis-azure-com-network-expressrouteport-2019-07-0-1dc2f
description: Call the NetworkManagementClient API (version 2019-07-01, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-expressrouteport-2019-07-01-swagger. Use when a task mentions NetworkManagementClient or operations such as ExpressRoutePortsList, ExpressRoutePortsLocationsList, ExpressRoutePortsLocationsGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-expressrouteport-2019-07-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-expressrouteport-2019-07-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `ExpressRoutePortsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts`: List all the ExpressRoutePort resources in the specified subscription.
- `ExpressRoutePortsLocationsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations`: Retrieves all ExpressRoutePort peering locations.
- `ExpressRoutePortsLocationsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}`: Retrieves a single ExpressRoutePort peering location, including the list of available bandwidths…
- `ExpressRoutePortsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts`: List all the ExpressRoutePort resources in the specified resource group.
- `ExpressRoutePortsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}`: Retrieves the requested ExpressRoutePort resource.
- `ExpressRoutePortsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}`: Creates or updates the specified ExpressRoutePort resource.
- `ExpressRoutePortsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}`: Deletes the specified ExpressRoutePort resource.
- `ExpressRoutePortsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}`: Update ExpressRoutePort tags.
- `ExpressRouteLinksList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links`: Retrieve the ExpressRouteLink sub-resources of the specified ExpressRoutePort resource.
- `ExpressRouteLinksGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}`: Retrieves the specified ExpressRouteLink resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-expressrouteport-2019-07-01-swagger/`.

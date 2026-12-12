---
name: apisguru-apis-azure-com-network-routefilter-2018-06-01-swagger
description: Call the NetworkManagementClient API (version 2018-06-01, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-routefilter-2018-06-01-swagger. Use when a task mentions NetworkManagementClient or operations such as RouteFiltersList, RouteFiltersListByResourceGroup, RouteFiltersGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-routefilter-2018-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-routefilter-2018-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (11)

- `RouteFiltersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters`: Gets all route filters in a subscription.
- `RouteFiltersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters`: Gets all route filters in a resource group.
- `RouteFiltersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}`: Gets the specified route filter.
- `RouteFiltersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}`: Creates or updates a route filter in a specified resource group.
- `RouteFiltersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}`: Deletes the specified route filter.
- `RouteFiltersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}`: Updates a route filter in a specified resource group.
- `RouteFilterRulesListByRouteFilter` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules`: Gets all RouteFilterRules in a route filter.
- `RouteFilterRulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}`: Gets the specified rule from a route filter.
- `RouteFilterRulesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}`: Creates or updates a route in the specified route filter.
- `RouteFilterRulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}`: Deletes the specified rule from a route filter.
- `RouteFilterRulesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}`: Updates a route in the specified route filter.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-routefilter-2018-06-01-swagger/`.

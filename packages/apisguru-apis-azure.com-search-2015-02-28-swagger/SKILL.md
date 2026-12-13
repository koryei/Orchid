---
name: apisguru-apis-azure-com-search-2015-02-28-swagger
description: Call the SearchManagementClient API (version 2015-02-28, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-search-2015-02-28-swagger. Use when a task mentions SearchManagementClient or operations such as ServicesList, ServicesCreateOrUpdate, ServicesDelete.
---

# SearchManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SearchManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-search-2015-02-28-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-search-2015-02-28-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `ServicesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices`: Returns a list of all Search services in the given resource group.
- `ServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{serviceName}`: Creates or updates a Search service in the given resource group.
- `ServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{serviceName}`: Deletes a Search service in the given resource group, along with its associated resources.
- `AdminKeysList` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{serviceName}/listAdminKeys`: Returns the primary and secondary API keys for the given Azure Search service.
- `QueryKeysList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{serviceName}/listQueryKeys`: Returns the list of query API keys for the given Azure Search service.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-search-2015-02-28-swagger/`.

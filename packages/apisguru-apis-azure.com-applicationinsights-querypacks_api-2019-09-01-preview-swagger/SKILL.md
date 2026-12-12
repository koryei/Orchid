---
name: apisguru-apis-azure-com-applicationinsights-querypacks-api-57c94
description: Call the Azure Log Analytics Query Packs API (version 2019-09-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-querypacksapi-2019-09-01-preview-swagger. Use when a task mentions Azure Log Analytics Query Packs or operations such as QueryPacksList, QueryPacksListByResourceGroup, QueryPacksGet.
---

# Azure Log Analytics Query Packs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Log Analytics Query Packs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-querypacks_api-2019-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-querypacks_api-2019-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `QueryPacksList` — `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/queryPacks`: Gets a list of all Log Analytics QueryPacks within a subscription.
- `QueryPacksListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks`: Gets a list of Log Analytics QueryPacks within a resource group.
- `QueryPacksGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}`: Returns a Log Analytics QueryPack.
- `QueryPacksCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}`: Creates (or updates) a Log Analytics QueryPack.
- `QueryPacksDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}`: Deletes a Log Analytics QueryPack.
- `QueryPacksUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}`: Updates an existing QueryPack's tags.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-querypacks_api-2019-09-01-preview-swagger/`.

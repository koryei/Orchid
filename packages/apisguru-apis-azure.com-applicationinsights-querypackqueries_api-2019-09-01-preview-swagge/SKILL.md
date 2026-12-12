---
name: apisguru-apis-azure-com-applicationinsights-querypackqueri-dd304
description: Call the Azure Log Analytics Query Packs API (version 2019-09-01-preview, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-querypackqueriesapi-2019-09-01-preview-swagge. Use when a task mentions Azure Log Analytics Query Packs or operations such as QueriesList, QueriesSearch, QueriesGet.
---

# Azure Log Analytics Query Packs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Log Analytics Query Packs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-querypackqueries_api-2019-09-01-preview-swagge/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-querypackqueries_api-2019-09-01-preview-swagge/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `QueriesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries`: Gets a list of Queries defined within a Log Analytics QueryPack.
- `QueriesSearch` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries/search`: Search a list of Queries defined within a Log Analytics QueryPack according to given search…
- `QueriesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries/{queryId}`: Gets a specific Log Analytics Query defined within a Log Analytics QueryPack.
- `QueriesPut` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries/{queryId}`: Adds or Updates a specific Query within a Log Analytics QueryPack.
- `QueriesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries/{queryId}`: Deletes a specific Query defined within an Log Analytics QueryPack.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-querypackqueries_api-2019-09-01-preview-swagge/`.

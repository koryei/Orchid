---
name: apisguru-apis-azure-com-resourcegraph-graphquery-2018-09-0-67281
description: Call the Azure Resource Graph Query API (version 2018-09-01-preview, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resourcegraph-graphquery-2018-09-01-preview-swagger. Use when a task mentions Azure Resource Graph Query or operations such as GraphQueryList, GraphQueryGet, GraphQueryCreateOrUpdate.
---

# Azure Resource Graph Query

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Resource Graph Query API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resourcegraph-graphquery-2018-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resourcegraph-graphquery-2018-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `GraphQueryList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceGraph/queries`: Get all graph queries defined within a specified subscription and resource group.
- `GraphQueryGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceGraph/queries/{resourceName}`: Get a single graph query by its resourceName.
- `GraphQueryCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceGraph/queries/{resourceName}`: Create a new graph query.
- `GraphQueryDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceGraph/queries/{resourceName}`: Delete a graph query.
- `GraphQueryUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceGraph/queries/{resourceName}`: Updates a graph query that has already been added.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resourcegraph-graphquery-2018-09-01-preview-swagger/`.

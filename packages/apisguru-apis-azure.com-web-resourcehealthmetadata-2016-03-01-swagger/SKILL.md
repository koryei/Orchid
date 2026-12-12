---
name: apisguru-apis-azure-com-web-resourcehealthmetadata-2016-03-db827
description: Call the ResourceHealthMetadata API Client API (version 2016-03-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-resourcehealthmetadata-2016-03-01-swagger. Use when a task mentions ResourceHealthMetadata API Client or operations such as ResourceHealthMetadataList, ResourceHealthMetadataListByResourceGroup, ResourceHealthMetadataListBySite.
---

# ResourceHealthMetadata API Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ResourceHealthMetadata API Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-resourcehealthmetadata-2016-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-resourcehealthmetadata-2016-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `ResourceHealthMetadataList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/resourceHealthMetadata`: List all ResourceHealthMetadata for all sites in the subscription.
- `ResourceHealthMetadataListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/resourceHealthMetadata`: List all ResourceHealthMetadata for all sites in the resource group in the subscription.
- `ResourceHealthMetadataListBySite` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/resourceHealthMetadata`: Gets the category of ResourceHealthMetadata to use for the given site as a collection
- `ResourceHealthMetadataGetBySite` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/resourceHealthMetadata/default`: Gets the category of ResourceHealthMetadata to use for the given site
- `ResourceHealthMetadataListBySiteSlot` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/slots/{slot}/resourceHealthMetadata`: Gets the category of ResourceHealthMetadata to use for the given site as a collection
- `ResourceHealthMetadataGetBySiteSlot` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/slots/{slot}/resourceHealthMetadata/default`: Gets the category of ResourceHealthMetadata to use for the given site

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-resourcehealthmetadata-2016-03-01-swagger/`.

---
name: apisguru-apis-azure-com-mixedreality-spatial-anchors-2019-c1297
description: Call the Mixed Reality API (version 2019-12-02-preview, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-mixedreality-spatial-anchors-2019-12-02-preview-swagger. Use when a task mentions Mixed Reality or operations such as SpatialAnchorsAccountsListBySubscription, SpatialAnchorsAccountsListByResourceGroup, SpatialAnchorsAccountsGet.
---

# Mixed Reality

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Mixed Reality API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-mixedreality-spatial-anchors-2019-12-02-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-mixedreality-spatial-anchors-2019-12-02-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `SpatialAnchorsAccountsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/spatialAnchorsAccounts`: List Spatial Anchors Accounts by Subscription
- `SpatialAnchorsAccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts`: List Resources by Resource Group
- `SpatialAnchorsAccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}`: Retrieve a Spatial Anchors Account.
- `SpatialAnchorsAccountsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}`: Creating or Updating a Spatial Anchors Account.
- `SpatialAnchorsAccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}`: Delete a Spatial Anchors Account.
- `SpatialAnchorsAccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}`: Updating a Spatial Anchors Account
- `SpatialAnchorsAccountsGetKeys` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}/keys`: Get Both of the 2 Keys of a Spatial Anchors Account
- `SpatialAnchorsAccountsRegenerateKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}/keys`: Regenerate specified Key of a Spatial Anchors Account

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-mixedreality-spatial-anchors-2019-12-02-preview-swagger/`.

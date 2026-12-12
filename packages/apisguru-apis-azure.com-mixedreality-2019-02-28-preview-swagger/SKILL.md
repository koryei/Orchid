---
name: apisguru-apis-azure-com-mixedreality-2019-02-28-preview-swagger
description: Call the Mixed Reality API (version 2019-02-28-preview, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-mixedreality-2019-02-28-preview-swagger. Use when a task mentions Mixed Reality or operations such as OperationsList, CheckNameAvailabilityLocal, SpatialAnchorsAccountsListBySubscription.
---

# Mixed Reality

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Mixed Reality API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-mixedreality-2019-02-28-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-mixedreality-2019-02-28-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `OperationsList` — `GET /providers/Microsoft.MixedReality/operations`: Exposing Available Operations
- `CheckNameAvailabilityLocal` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/locations/{location}/checkNameAvailability`: Check Name Availability for global uniqueness
- `SpatialAnchorsAccountsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/spatialAnchorsAccounts`: List Spatial Anchors Accounts by Subscription
- `SpatialAnchorsAccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts`: List Resources by Resource Group
- `SpatialAnchorsAccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}`: Retrieve a Spatial Anchors Account.
- `SpatialAnchorsAccountsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}`: Creating or Updating a Spatial Anchors Account.
- `SpatialAnchorsAccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}`: Delete a Spatial Anchors Account.
- `SpatialAnchorsAccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}`: Updating a Spatial Anchors Account
- `SpatialAnchorsAccountsGetKeys` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}/keys`: Get Both of the 2 Keys of a Spatial Anchors Account
- `SpatialAnchorsAccountsRegenerateKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}/keys`: Regenerate 1 Key of a Spatial Anchors Account

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-mixedreality-2019-02-28-preview-swagger/`.

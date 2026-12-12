---
name: apisguru-apis-azure-com-windowsesu-2019-09-16-preview-swagger
description: Call the windowsesu API (version 2019-09-16-preview, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-windowsesu-2019-09-16-preview-swagger. Use when a task mentions windowsesu or operations such as OperationsList, MultipleActivationKeysList, MultipleActivationKeysListByResourceGroup.
---

# windowsesu

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the windowsesu API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-windowsesu-2019-09-16-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-windowsesu-2019-09-16-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `OperationsList` — `GET /providers/Microsoft.WindowsESU/operations`: List all available Windows.ESU provider operations.
- `MultipleActivationKeysList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.WindowsESU/multipleActivationKeys`: List all Multiple Activation Keys (MAK) created for a subscription.
- `MultipleActivationKeysListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys`: List all Multiple Activation Keys (MAK) in a resource group.
- `MultipleActivationKeysGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys/{multipleActivationKeyName}`: Get a MAK key.
- `MultipleActivationKeysCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys/{multipleActivationKeyName}`: Create a MAK key.
- `MultipleActivationKeysDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys/{multipleActivationKeyName}`: Delete a MAK key.
- `MultipleActivationKeysUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys/{multipleActivationKeyName}`: Update a MAK key.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-windowsesu-2019-09-16-preview-swagger/`.

---
name: apisguru-apis-azure-com-mixedreality-remote-rendering-2019-3f24d
description: Call the Mixed Reality API (version 2019-12-02-preview, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-mixedreality-remote-rendering-2019-12-02-preview-swagger. Use when a task mentions Mixed Reality or operations such as RemoteRenderingAccountsListBySubscription, RemoteRenderingAccountsListByResourceGroup, RemoteRenderingAccountsGet.
---

# Mixed Reality

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Mixed Reality API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-mixedreality-remote-rendering-2019-12-02-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-mixedreality-remote-rendering-2019-12-02-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `RemoteRenderingAccountsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/remoteRenderingAccounts`: List Remote Rendering Accounts by Subscription
- `RemoteRenderingAccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts`: List Resources by Resource Group
- `RemoteRenderingAccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts/{accountName}`: Retrieve a Remote Rendering Account.
- `RemoteRenderingAccountsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts/{accountName}`: Creating or Updating a Remote Rendering Account.
- `RemoteRenderingAccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts/{accountName}`: Delete a Remote Rendering Account.
- `RemoteRenderingAccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts/{accountName}`: Updating a Remote Rendering Account
- `RemoteRenderingAccountsGetKeys` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts/{accountName}/keys`: Get Both of the 2 Keys of a Remote Rendering Account
- `RemoteRenderingAccountsRegenerateKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts/{accountName}/keys`: Regenerate specified Key of a Remote Rendering Account

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-mixedreality-remote-rendering-2019-12-02-preview-swagger/`.

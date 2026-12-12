---
name: apisguru-apis-azure-com-engagementfabric-engagementfabric-fb868
description: Call the EngagementFabric API (version 2018-09-01-preview, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-engagementfabric-engagementfabric-2018-09-01-preview-swagger. Use when a task mentions EngagementFabric or operations such as OperationsList, AccountsList, SKUsList.
---

# EngagementFabric

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the EngagementFabric API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-engagementfabric-engagementfabric-2018-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-engagementfabric-engagementfabric-2018-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (16)

- `OperationsList` — `GET /providers/Microsoft.EngagementFabric/operations`: List operation of EngagementFabric resources
- `AccountsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.EngagementFabric/Accounts`: List the EngagementFabric accounts in given subscription
- `SKUsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.EngagementFabric/skus`: List available SKUs of EngagementFabric resource
- `AccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts`: List EngagementFabric accounts in given resource group
- `AccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}`: Get the EngagementFabric account
- `AccountsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}`: Create or Update the EngagementFabric account
- `AccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}`: Delete the EngagementFabric account
- `AccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}`: Update EngagementFabric account
- `ChannelsListByAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/Channels`: List the EngagementFabric channels
- `ChannelsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/Channels/{channelName}`: Get the EngagementFabric channel
- `ChannelsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/Channels/{channelName}`: Create or Update the EngagementFabric channel
- `ChannelsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/Channels/{channelName}`: Delete the EngagementFabric channel
- `AccountsListChannelTypes` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/listChannelTypes`: List available EngagementFabric channel types and functions
- `AccountsListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/listKeys`: List keys of the EngagementFabric account
- `AccountsRegenerateKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts/{accountName}/regenerateKey`: Regenerate key of the EngagementFabric account
- `CheckNameAvailability` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/checkNameAvailability`: Check availability of EngagementFabric resource

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-engagementfabric-engagementfabric-2018-09-01-preview-swagger/`.

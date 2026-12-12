---
name: apisguru-apis-azure-com-botservice-2018-07-12-swagger
description: Call the Azure Bot Service API (version 2018-07-12, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-botservice-2018-07-12-swagger. Use when a task mentions Azure Bot Service or operations such as EnterpriseChannelsCheckNameAvailability, BotsGetCheckNameAvailability, OperationsList.
---

# Azure Bot Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Bot Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-botservice-2018-07-12-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-botservice-2018-07-12-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 27 shown)

- `EnterpriseChannelsCheckNameAvailability` — `POST /providers/Microsoft.BotService/checkEnterpriseChannelNameAvailability`: Check whether an Enterprise Channel name is available.
- `BotsGetCheckNameAvailability` — `POST /providers/Microsoft.BotService/checkNameAvailability`: Check whether a bot name is available.
- `OperationsList` — `GET /providers/Microsoft.BotService/operations`: Lists all the available BotService operations.
- `BotsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.BotService/botServices`: Returns all the resources of a particular type belonging to a subscription.
- `BotConnectionListServiceProviders` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.BotService/listAuthServiceProviders`: Lists the available Service Providers for creating Connection Settings
- `BotsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices`: Returns all the resources of a particular type belonging to a resource group
- `BotsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}`: Returns a BotService specified by the parameters.
- `BotsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}`: Creates a Bot Service.
- `BotsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}`: Deletes a Bot Service from the resource group.
- `BotsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}`: Updates a Bot Service
- `BotConnectionGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}/Connections/{connectionName}`: Get a Connection Setting registration for a Bot Service
- `BotConnectionCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}/Connections/{connectionName}`: Register a new Auth Connection for a Bot Service
- `BotConnectionDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}/Connections/{connectionName}`: Deletes a Connection Setting registration for a Bot Service
- `BotConnectionUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}/Connections/{connectionName}`: Updates a Connection Setting registration for a Bot Service
- `BotConnectionListWithSecrets` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}/Connections/{connectionName}/listWithSecrets`: Get a Connection Setting registration for a Bot Service
- `ChannelsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}/channels`: Returns all the Channel registrations of a particular BotService resource
- `ChannelsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}/channels/{channelName}`: Returns a BotService Channel registration specified by the parameters.
- `ChannelsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}/channels/{channelName}`: Creates a Channel registration for a Bot Service
- `ChannelsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}/channels/{channelName}`: Deletes a Channel registration from a Bot Service
- `ChannelsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}/channels/{channelName}`: Updates a Channel registration for a Bot Service
- `ChannelsListWithKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}/channels/{channelName}/listChannelWithKeys`: Lists a Channel registration for a Bot Service including secrets
- `BotConnectionListByBotService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices/{resourceName}/connections`: Returns all the Connection Settings registered to a particular BotService resource
- `EnterpriseChannelsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/enterpriseChannels`: Returns all the resources of a particular type belonging to a resource group.
- `EnterpriseChannelsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/enterpriseChannels/{resourceName}`: Returns an Enterprise Channel specified by the parameters.
- `EnterpriseChannelsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/enterpriseChannels/{resourceName}`: Creates an Enterprise Channel.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-botservice-2018-07-12-swagger/`.

---
name: apisguru-apis-azure-com-monitor-actiongroups-api-2018-03-0-45c4c
description: Call the Azure Action Groups API (version 2018-03-01, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-actiongroupsapi-2018-03-01-swagger. Use when a task mentions Azure Action Groups or operations such as ActionGroupsListBySubscriptionId, ActionGroupsListByResourceGroup, ActionGroupsGet.
---

# Azure Action Groups

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Action Groups API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-actiongroups_api-2018-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-actiongroups_api-2018-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `ActionGroupsListBySubscriptionId` — `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups`: Get a list of all action groups in a subscription.
- `ActionGroupsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups`: Get a list of all action groups in a resource group.
- `ActionGroupsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}`: Get an action group.
- `ActionGroupsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}`: Create a new action group or update an existing one.
- `ActionGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}`: Delete an action group.
- `ActionGroupsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}`: Updates an existing action group's tags.
- `ActionGroupsEnableReceiver` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}/subscribe`: Enable a receiver in an action group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-actiongroups_api-2018-03-01-swagger/`.

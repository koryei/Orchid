---
name: apisguru-apis-azure-com-security-tasks-2015-06-01-preview-7caaf
description: Call the Security Center API (version 2015-06-01-preview, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-tasks-2015-06-01-preview-swagger. Use when a task mentions Security Center or operations such as TasksListByHomeRegion, TasksGetSubscriptionLevelTask, TasksUpdateSubscriptionLevelTaskState.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-tasks-2015-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-tasks-2015-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `TasksListByHomeRegion` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks`: Recommended tasks that will help improve the security of the subscription proactively
- `TasksGetSubscriptionLevelTask` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}`: Recommended tasks that will help improve the security of the subscription proactively
- `TasksUpdateSubscriptionLevelTaskState` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}`: Recommended tasks that will help improve the security of the subscription proactively
- `TasksList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/tasks`: Recommended tasks that will help improve the security of the subscription proactively
- `TasksListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks`: Recommended tasks that will help improve the security of the subscription proactively
- `TasksGetResourceGroupLevelTask` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}`: Recommended tasks that will help improve the security of the subscription proactively
- `TasksUpdateResourceGroupLevelTaskState` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}`: Recommended tasks that will help improve the security of the subscription proactively

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-tasks-2015-06-01-preview-swagger/`.

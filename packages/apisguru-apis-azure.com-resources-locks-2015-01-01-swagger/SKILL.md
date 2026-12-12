---
name: apisguru-apis-azure-com-resources-locks-2015-01-01-swagger
description: Call the ManagementLockClient API (version 2015-01-01, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-locks-2015-01-01-swagger. Use when a task mentions ManagementLockClient or operations such as ManagementLocksListAtSubscriptionLevel, ManagementLocksGet, ManagementLocksCreateOrUpdateAtSubscriptionLevel.
---

# ManagementLockClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ManagementLockClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-locks-2015-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-locks-2015-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (11)

- `ManagementLocksListAtSubscriptionLevel` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks`: Gets all the management locks of a subscription.
- `ManagementLocksGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}`: Gets the management lock of a scope.
- `ManagementLocksCreateOrUpdateAtSubscriptionLevel` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}`: Create or update a management lock at the subscription level.
- `ManagementLocksDeleteAtSubscriptionLevel` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}`: Deletes the management lock of a subscription.
- `ManagementLocksListAtResourceGroupLevel` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks`: Gets all the management locks of a resource group.
- `ManagementLocksGetAtResourceGroupLevel` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}`: Gets a management lock at the resource group level.
- `ManagementLocksCreateOrUpdateAtResourceGroupLevel` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}`: Create or update a management lock at the resource group level.
- `ManagementLocksDeleteAtResourceGroupLevel` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}`: Deletes the management lock of a resource group.
- `ManagementLocksListAtResourceLevel` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks`: Gets all the management locks of a resource or any level below resource.
- `ManagementLocksCreateOrUpdateAtResourceLevel` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}`: Create or update a management lock at the resource level or any level below resource.
- `ManagementLocksDeleteAtResourceLevel` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}`: Deletes the management lock of a resource or any level below resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-locks-2015-01-01-swagger/`.

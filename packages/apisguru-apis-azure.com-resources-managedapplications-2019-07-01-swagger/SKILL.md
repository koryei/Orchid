---
name: apisguru-apis-azure-com-resources-managedapplications-2019-7bbe4
description: Call the ApplicationClient API (version 2019-07-01, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-managedapplications-2019-07-01-swagger. Use when a task mentions ApplicationClient or operations such as ListOperations, ApplicationsListBySubscription, jitRequestsListBySubscription.
---

# ApplicationClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApplicationClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-managedapplications-2019-07-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-managedapplications-2019-07-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (22)

- `ListOperations` — `GET /providers/Microsoft.Solutions/operations`: Lists all of the available Microsoft.Solutions REST API operations.
- `ApplicationsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Solutions/applications`: Gets all the applications within a subscription.
- `jitRequestsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Solutions/jitRequests`: Retrieves all JIT requests within the subscription.
- `ApplicationDefinitionsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions`: Lists the managed application definitions in a resource group.
- `ApplicationDefinitionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions/{applicationDefinitionName}`: Gets the managed application definition.
- `ApplicationDefinitionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions/{applicationDefinitionName}`: Creates a new managed application definition.
- `ApplicationDefinitionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions/{applicationDefinitionName}`: Deletes the managed application definition.
- `ApplicationsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications`: Gets all the applications within a resource group.
- `ApplicationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}`: Gets the managed application.
- `ApplicationsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}`: Creates a new managed application.
- `ApplicationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}`: Deletes the managed application.
- `ApplicationsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}`: Updates an existing managed application.
- `ApplicationsRefreshPermissions` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}/refreshPermissions`: Refresh Permissions for application.
- `jitRequestsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/jitRequests`: Retrieves all JIT requests within the resource group.
- `JitRequestsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/jitRequests/{jitRequestName}`: Gets the JIT request.
- `jitRequestsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/jitRequests/{jitRequestName}`: Creates or updates the JIT request.
- `jitRequestsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/jitRequests/{jitRequestName}`: Deletes the JIT request.
- `JitRequestsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/jitRequests/{jitRequestName}`: Updates the JIT request.
- `ApplicationsGetById` — `GET /{applicationId}`: Gets the managed application.
- `ApplicationsCreateOrUpdateById` — `PUT /{applicationId}`: Creates a new managed application.
- `ApplicationsDeleteById` — `DELETE /{applicationId}`: Deletes the managed application.
- `ApplicationsUpdateById` — `PATCH /{applicationId}`: Updates an existing managed application.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-managedapplications-2019-07-01-swagger/`.

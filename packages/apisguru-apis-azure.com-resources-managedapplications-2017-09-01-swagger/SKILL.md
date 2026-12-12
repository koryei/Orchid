---
name: apisguru-apis-azure-com-resources-managedapplications-2017-7b803
description: Call the ApplicationClient API (version 2017-09-01, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-managedapplications-2017-09-01-swagger. Use when a task mentions ApplicationClient or operations such as ApplicationsListBySubscription, ApplicationDefinitionsListByResourceGroup, ApplicationDefinitionsGet.
---

# ApplicationClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApplicationClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-managedapplications-2017-09-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-managedapplications-2017-09-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (17)

- `ApplicationsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Solutions/applications`: Gets all the applications within a subscription.
- `ApplicationDefinitionsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions`: Lists the managed application definitions in a resource group.
- `ApplicationDefinitionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions/{applicationDefinitionName}`: Gets the managed application definition.
- `ApplicationDefinitionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions/{applicationDefinitionName}`: Creates a new managed application definition.
- `ApplicationDefinitionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions/{applicationDefinitionName}`: Deletes the managed application definition.
- `ApplicationsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications`: Gets all the applications within a resource group.
- `ApplicationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}`: Gets the managed application.
- `ApplicationsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}`: Creates a new managed application.
- `ApplicationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}`: Deletes the managed application.
- `ApplicationsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications/{applicationName}`: Updates an existing managed application.
- `ApplicationDefinitionsGetById` — `GET /{applicationDefinitionId}`: Gets the managed application definition.
- `ApplicationDefinitionsCreateOrUpdateById` — `PUT /{applicationDefinitionId}`: Creates a new managed application definition.
- `ApplicationDefinitionsDeleteById` — `DELETE /{applicationDefinitionId}`: Deletes the managed application definition.
- `ApplicationsGetById` — `GET /{applicationId}`: Gets the managed application.
- `ApplicationsCreateOrUpdateById` — `PUT /{applicationId}`: Creates a new managed application.
- `ApplicationsDeleteById` — `DELETE /{applicationId}`: Deletes the managed application.
- `ApplicationsUpdateById` — `PATCH /{applicationId}`: Updates an existing managed application.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-managedapplications-2017-09-01-swagger/`.

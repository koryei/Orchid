---
name: apisguru-apis-azure-com-visualstudio-csm-2014-04-01-previe-f1acd
description: Call the Visual Studio Resource Provider Client API (version 2014-04-01-preview, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-visualstudio-csm-2014-04-01-preview-swagger. Use when a task mentions Visual Studio Resource Provider Client or operations such as OperationsList, AccountsCheckNameAvailability, ProjectsListByResourceGroup.
---

# Visual Studio Resource Provider Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Visual Studio Resource Provider Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-visualstudio-csm-2014-04-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-visualstudio-csm-2014-04-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (17)

- `OperationsList` — `GET /providers/microsoft.visualstudio/operations`: OperationsList
- `AccountsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/microsoft.visualstudio/checkNameAvailability`: AccountsCheckNameAvailability
- `ProjectsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project`: ProjectsListByResourceGroup
- `ProjectsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}`: ProjectsGet
- `ProjectsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}`: ProjectsCreate
- `ProjectsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}`: ProjectsUpdate
- `ProjectsGetJobStatus` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}/subContainers/{subContainerName}/status`: ProjectsGetJobStatus
- `AccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account`: AccountsListByResourceGroup
- `ExtensionsListByAccount` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension`: ExtensionsListByAccount
- `ExtensionsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}`: ExtensionsGet
- `ExtensionsCreate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}`: ExtensionsCreate
- `ExtensionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}`: ExtensionsDelete
- `ExtensionsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}`: ExtensionsUpdate
- `AccountsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}`: AccountsGet
- `AccountsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}`: AccountsCreateOrUpdate
- `AccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}`: AccountsDelete
- `AccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}`: AccountsUpdate

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-visualstudio-csm-2014-04-01-preview-swagger/`.

---
name: apisguru-apis-azure-com-visualstudio-csm-2017-11-01-previe-1191e
description: Call the Visual Studio Resource Provider Client API (version 2017-11-01-preview, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-visualstudio-csm-2017-11-01-preview-swagger. Use when a task mentions Visual Studio Resource Provider Client or operations such as OperationsList, AccountsCheckNameAvailability, ProjectListByAccountResource.
---

# Visual Studio Resource Provider Client

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Visual Studio Resource Provider Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should bring you here:

- "List the operations the Microsoft.VisualStudio resource provider supports" → `operations_list`.
- "Is the Team Services account name `ExampleAccount` still free?" → `accounts_check_name_availability`.
- "Show every Team Services account in resource group `VS-Example-Group`" → `accounts_list_by_resource_group`.
- "Get (or create, update, delete) the account resource `ExampleAccount`" → `accounts_get`, `accounts_create_or_update`, `accounts_delete`.
- "List the projects under account `ExampleAccount`" → `projects_list_by_account_resource`.
- "Create project `ExampleProject` in account `ExampleAccount`" → `projects_create` (add `validating: ""`; the service ignores the value).
- "Read or change the tags of project `ExampleProject`" → `projects_get`, `projects_update`.
- "Which extensions are registered on account `ExampleAccount`?" → `extensions_list_by_account`.
- "Register extension `ms.example` on the account, then read or remove it" → `extensions_create`, `extensions_get`, `extensions_update`, `extensions_delete`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-visualstudio-csm-2017-11-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-visualstudio-csm-2017-11-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). Pass a bearer token as `accessToken` to `OrchidClient`.
5. Subscription: most paths contain `{subscriptionId}`. Set it once in the constructor or pass it per call.

## Operations (15)

- `OperationsList` — `GET /providers/microsoft.visualstudio/operations`: OperationsList
- `AccountsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/microsoft.visualstudio/checkNameAvailability`: AccountsCheckNameAvailability
- `ProjectListByAccountResource` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project`: ProjectsListByAccountResource
- `ProjectsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}`: ProjectsGet
- `ProjectsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}`: ProjectsCreate
- `ProjectsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}`: ProjectsUpdate
- `AccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account`: AccountsListByResourceGroup
- `ExtensionsListByAccount` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension`: ExtensionsListByAccount
- `ExtensionsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}`: ExtensionsGet
- `ExtensionsCreate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}`: ExtensionsCreate
- `ExtensionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}`: ExtensionsDelete
- `ExtensionsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}`: ExtensionsUpdate
- `AccountsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}`: AccountsGet
- `AccountsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}`: AccountsCreateOrUpdate
- `AccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}`: AccountsDelete

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-visualstudio-csm-2017-11-01-preview-swagger/`.

---
name: apisguru-apis-azure-com-authorization-authorization-rolede-c0568
description: Call the AuthorizationManagementClient API (version 2015-07-01, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-authorization-authorization-roledefinitionscalls-2015-07-01-swagge. Use when a task mentions AuthorizationManagementClient or operations such as PermissionsListForResourceGroup, PermissionsListForResource, RoleDefinitionsGetById.
---

# AuthorizationManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AuthorizationManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-authorization-authorization-roledefinitionscalls-2015-07-01-swagge/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-authorization-authorization-roledefinitionscalls-2015-07-01-swagge/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `PermissionsListForResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions`: Gets all permissions the caller has for a resource group.
- `PermissionsListForResource` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/permissions`: Gets all permissions the caller has for a resource.
- `RoleDefinitionsGetById` — `GET /{roleDefinitionId}`: Gets a role definition by ID.
- `RoleDefinitionsList` — `GET /{scope}/providers/Microsoft.Authorization/roleDefinitions`: Get all role definitions that are applicable at scope and above.
- `RoleDefinitionsGet` — `GET /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}`: Get role definition by name (GUID).
- `RoleDefinitionsCreateOrUpdate` — `PUT /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}`: Creates or updates a role definition.
- `RoleDefinitionsDelete` — `DELETE /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}`: Deletes a role definition.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-authorization-authorization-roledefinitionscalls-2015-07-01-swagge/`.

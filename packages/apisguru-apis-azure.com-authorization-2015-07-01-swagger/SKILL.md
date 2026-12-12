---
name: apisguru-apis-azure-com-authorization-2015-07-01-swagger
description: Call the AuthorizationManagementClient API (version 2015-07-01, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-authorization-2015-07-01-swagger. Use when a task mentions AuthorizationManagementClient or operations such as ElevateAccessPost, ProviderOperationsMetadataList, ProviderOperationsMetadataGet.
---

# AuthorizationManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AuthorizationManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-authorization-2015-07-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-authorization-2015-07-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (19)

- `ElevateAccessPost` — `POST /providers/Microsoft.Authorization/elevateAccess`: Elevates access for a Global Administrator.
- `ProviderOperationsMetadataList` — `GET /providers/Microsoft.Authorization/providerOperations`: Gets provider operations metadata for all resource providers.
- `ProviderOperationsMetadataGet` — `GET /providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}`: Gets provider operations metadata for the specified resource provider.
- `RoleAssignmentsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments`: Gets all role assignments for the subscription.
- `RoleAssignmentsListForResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments`: Gets role assignments for a resource group.
- `PermissionsListForResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions`: Gets all permissions the caller has for a resource group.
- `PermissionsListForResource` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/permissions`: Gets all permissions the caller has for a resource.
- `RoleAssignmentsListForResource` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments`: Gets role assignments for a resource.
- `RoleAssignmentsGetById` — `GET /{roleAssignmentId}`: Gets a role assignment by ID.
- `RoleAssignmentsCreateById` — `PUT /{roleAssignmentId}`: Creates a role assignment by ID.
- `RoleAssignmentsDeleteById` — `DELETE /{roleAssignmentId}`: Deletes a role assignment.
- `RoleAssignmentsListForScope` — `GET /{scope}/providers/Microsoft.Authorization/roleAssignments`: Gets role assignments for a scope.
- `RoleAssignmentsGet` — `GET /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}`: Get the specified role assignment.
- `RoleAssignmentsCreate` — `PUT /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}`: Creates a role assignment.
- `RoleAssignmentsDelete` — `DELETE /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}`: Deletes a role assignment.
- `RoleDefinitionsList` — `GET /{scope}/providers/Microsoft.Authorization/roleDefinitions`: Get all role definitions that are applicable at scope and above.
- `RoleDefinitionsGet` — `GET /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}`: Get role definition by name (GUID).
- `RoleDefinitionsCreateOrUpdate` — `PUT /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}`: Creates or updates a role definition.
- `RoleDefinitionsDelete` — `DELETE /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}`: Deletes a role definition.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-authorization-2015-07-01-swagger/`.

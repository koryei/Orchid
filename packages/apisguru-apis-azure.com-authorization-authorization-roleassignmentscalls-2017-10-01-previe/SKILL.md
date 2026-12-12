---
name: apisguru-apis-azure-com-authorization-authorization-roleas-a3cc5
description: Call the AuthorizationManagementClient API (version 2017-10-01-preview, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-authorization-authorization-roleassignmentscalls-2017-10-01-previe. Use when a task mentions AuthorizationManagementClient or operations such as RoleAssignmentsList, RoleAssignmentsListForResourceGroup, RoleAssignmentsListForResource.
---

# AuthorizationManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AuthorizationManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-authorization-authorization-roleassignmentscalls-2017-10-01-previe/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-authorization-authorization-roleassignmentscalls-2017-10-01-previe/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `RoleAssignmentsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments`: Gets all role assignments for the subscription.
- `RoleAssignmentsListForResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments`: Gets role assignments for a resource group.
- `RoleAssignmentsListForResource` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments`: Gets role assignments for a resource.
- `RoleAssignmentsGetById` — `GET /{roleAssignmentId}`: Gets a role assignment by ID.
- `RoleAssignmentsCreateById` — `PUT /{roleAssignmentId}`: Creates a role assignment by ID.
- `RoleAssignmentsDeleteById` — `DELETE /{roleAssignmentId}`: Deletes a role assignment.
- `RoleAssignmentsListForScope` — `GET /{scope}/providers/Microsoft.Authorization/roleAssignments`: Gets role assignments for a scope.
- `RoleAssignmentsGet` — `GET /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}`: Get the specified role assignment.
- `RoleAssignmentsCreate` — `PUT /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}`: Creates a role assignment.
- `RoleAssignmentsDelete` — `DELETE /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}`: Deletes a role assignment.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-authorization-authorization-roleassignmentscalls-2017-10-01-previe/`.

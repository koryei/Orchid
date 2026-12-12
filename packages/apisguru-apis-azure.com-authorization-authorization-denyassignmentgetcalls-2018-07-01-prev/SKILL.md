---
name: apisguru-apis-azure-com-authorization-authorization-denyas-92c6d
description: Call the AuthorizationManagementClient API (version 2018-07-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-authorization-authorization-denyassignmentgetcalls-2018-07-01-prev. Use when a task mentions AuthorizationManagementClient or operations such as DenyAssignmentsList, DenyAssignmentsListForResourceGroup, DenyAssignmentsListForResource.
---

# AuthorizationManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AuthorizationManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-authorization-authorization-denyassignmentgetcalls-2018-07-01-prev/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-authorization-authorization-denyassignmentgetcalls-2018-07-01-prev/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `DenyAssignmentsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/denyAssignments`: Gets all deny assignments for the subscription.
- `DenyAssignmentsListForResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/denyAssignments`: Gets deny assignments for a resource group.
- `DenyAssignmentsListForResource` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/denyAssignments`: Gets deny assignments for a resource.
- `DenyAssignmentsGetById` — `GET /{denyAssignmentId}`: Gets a deny assignment by ID.
- `DenyAssignmentsListForScope` — `GET /{scope}/providers/Microsoft.Authorization/denyAssignments`: Gets deny assignments for a scope.
- `DenyAssignmentsGet` — `GET /{scope}/providers/Microsoft.Authorization/denyAssignments/{denyAssignmentId}`: Get the specified deny assignment.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-authorization-authorization-denyassignmentgetcalls-2018-07-01-prev/`.

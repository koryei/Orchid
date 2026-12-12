---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-eb8d2
description: Call the ApiManagementClient API (version 2017-03-01, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimgroups. Use when a task mentions ApiManagementClient or operations such as GroupList, GroupGet, GroupCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimgroups/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimgroups/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (8)

- `GroupList` — `GET /groups`: Lists a collection of groups defined within a service instance.
- `GroupGet` — `GET /groups/{groupId}`: Gets the details of the group specified by its identifier.
- `GroupCreateOrUpdate` — `PUT /groups/{groupId}`: Creates or Updates a group.
- `GroupDelete` — `DELETE /groups/{groupId}`: Deletes specific group of the API Management service instance.
- `GroupUpdate` — `PATCH /groups/{groupId}`: Updates the details of the group specified by its identifier.
- `GroupUserList` — `GET /groups/{groupId}/users`: Lists a collection of the members of the group, specified by its identifier.
- `GroupUserCreate` — `PUT /groups/{groupId}/users/{uid}`: Adds a user to the specified group.
- `GroupUserDelete` — `DELETE /groups/{groupId}/users/{uid}`: Remove existing user from existing group.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimgroups/`.

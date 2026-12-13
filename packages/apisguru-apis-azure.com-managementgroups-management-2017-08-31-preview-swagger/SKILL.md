---
name: apisguru-apis-azure-com-managementgroups-management-2017-0-fd3b4
description: Call the Management Groups API (version 2017-08-31-preview, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-managementgroups-management-2017-08-31-preview-swagger. Use when a task mentions Management Groups or operations such as ManagementGroupsList, ManagementGroupsGet, OperationsList.
---

# Management Groups

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Management Groups API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-managementgroups-management-2017-08-31-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-managementgroups-management-2017-08-31-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `ManagementGroupsList` — `GET /providers/Microsoft.Management/managementGroups`: List management groups for the authenticated user.
- `ManagementGroupsGet` — `GET /providers/Microsoft.Management/managementGroups/{groupId}`: Get the details of the management group.
- `OperationsList` — `GET /providers/Microsoft.Management/operations`: Lists all of the available management REST API operations.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-managementgroups-management-2017-08-31-preview-swagger/`.

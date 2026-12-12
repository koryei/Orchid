---
name: apisguru-apis-azure-com-azsadmin-directorytenant-2015-11-0-04705
description: Call the SubscriptionsManagementClient API (version 2015-11-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-directorytenant-2015-11-01-swagger. Use when a task mentions SubscriptionsManagementClient or operations such as DirectoryTenantsList, DirectoryTenantsGet, DirectoryTenantsCreateOrUpdate.
---

# SubscriptionsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SubscriptionsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-directorytenant-2015-11-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-directorytenant-2015-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `DirectoryTenantsList` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants`: Lists all the directory tenants under the current subscription and given resource group name.
- `DirectoryTenantsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants/{tenant}`: Get a directory tenant by name.
- `DirectoryTenantsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants/{tenant}`: Create or updates a directory tenant.
- `DirectoryTenantsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/directoryTenants/{tenant}`: Delete a directory tenant under a resource group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-directorytenant-2015-11-01-swagger/`.

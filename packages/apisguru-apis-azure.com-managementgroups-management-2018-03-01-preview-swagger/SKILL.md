---
name: apisguru-apis-azure-com-managementgroups-management-2018-0-98761
description: Call the Management Groups API (version 2018-03-01-preview, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-managementgroups-management-2018-03-01-preview-swagger. Use when a task mentions Management Groups or operations such as CheckNameAvailability, EntitiesList, ManagementGroupsList.
---

# Management Groups

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Management Groups API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-managementgroups-management-2018-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-managementgroups-management-2018-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (13)

- `CheckNameAvailability` — `POST /providers/Microsoft.Management/checkNameAvailability`: Checks if the specified management group name is valid and unique
- `EntitiesList` — `POST /providers/Microsoft.Management/getEntities`: List all entities (Management Groups, Subscriptions, etc.) for the authenticated user.
- `ManagementGroupsList` — `GET /providers/Microsoft.Management/managementGroups`: List management groups for the authenticated user.
- `ManagementGroupsGet` — `GET /providers/Microsoft.Management/managementGroups/{groupId}`: Get the details of the management group.
- `ManagementGroupsCreateOrUpdate` — `PUT /providers/Microsoft.Management/managementGroups/{groupId}`: Create or update a management group.
- `ManagementGroupsDelete` — `DELETE /providers/Microsoft.Management/managementGroups/{groupId}`: Delete management group.
- `ManagementGroupsUpdate` — `PATCH /providers/Microsoft.Management/managementGroups/{groupId}`: Update a management group.
- `ManagementGroupsGetDescendants` — `GET /providers/Microsoft.Management/managementGroups/{groupId}/descendants`: List all entities that descend from a management group.
- `ManagementGroupSubscriptionsCreate` — `PUT /providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}`: Associates existing subscription with the management group.
- `ManagementGroupSubscriptionsDelete` — `DELETE /providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}`: De-associates subscription from the management group.
- `OperationsList` — `GET /providers/Microsoft.Management/operations`: Lists all of the available Management REST API operations.
- `StartTenantBackfill` — `POST /providers/Microsoft.Management/startTenantBackfill`: Starts backfilling subscriptions for the Tenant.
- `TenantBackfillStatus` — `POST /providers/Microsoft.Management/tenantBackfillStatus`: Gets tenant backfill status

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-managementgroups-management-2018-03-01-preview-swagger/`.

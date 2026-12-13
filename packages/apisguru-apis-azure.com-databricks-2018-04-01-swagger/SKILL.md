---
name: apisguru-apis-azure-com-databricks-2018-04-01-swagger
description: Call the DatabricksClient API (version 2018-04-01, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-databricks-2018-04-01-swagger. Use when a task mentions DatabricksClient or operations such as OperationsList, WorkspacesListBySubscription, WorkspacesListByResourceGroup.
---

# DatabricksClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DatabricksClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-databricks-2018-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-databricks-2018-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `OperationsList` — `GET /providers/Microsoft.Databricks/operations`: Lists all of the available RP operations.
- `WorkspacesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Databricks/workspaces`: Gets all the workspaces within a subscription.
- `WorkspacesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces`: Gets all the workspaces within a resource group.
- `WorkspacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}`: Gets the workspace.
- `WorkspacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}`: Creates a new workspace.
- `WorkspacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}`: Deletes the workspace.
- `WorkspacesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}`: Updates a workspace.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-databricks-2018-04-01-swagger/`.

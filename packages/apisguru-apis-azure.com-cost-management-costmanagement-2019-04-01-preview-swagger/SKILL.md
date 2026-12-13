---
name: apisguru-apis-azure-com-cost-management-costmanagement-201-6c5e1
description: Call the CostManagementClient API (version 2019-04-01-preview, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cost-management-costmanagement-2019-04-01-preview-swagger. Use when a task mentions CostManagementClient or operations such as OperationsList, ViewsList, ViewsGet.
---

# CostManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CostManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cost-management-costmanagement-2019-04-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cost-management-costmanagement-2019-04-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (13)

- `OperationsList` — `GET /providers/Microsoft.CostManagement/operations`: Lists all of the available consumption REST API operations.
- `ViewsList` — `GET /providers/Microsoft.CostManagement/views`: Lists all views by tenant and object.
- `ViewsGet` — `GET /providers/Microsoft.CostManagement/views/{viewName}`: Gets the view by view name.
- `ViewsCreateOrUpdate` — `PUT /providers/Microsoft.CostManagement/views/{viewName}`: The operation to create or update a view.
- `ViewsDelete` — `DELETE /providers/Microsoft.CostManagement/views/{viewName}`: The operation to delete a view.
- `BudgetsList` — `GET /{scope}/providers/Microsoft.CostManagement/budgets`: Lists all budgets for the defined scope.
- `BudgetGet` — `GET /{scope}/providers/Microsoft.CostManagement/budgets/{budgetName}`: Gets the budget for the scope by budget name.
- `BudgetCreateOrUpdate` — `PUT /{scope}/providers/Microsoft.CostManagement/budgets/{budgetName}`: The operation to create or update a budget.
- `BudgetDelete` — `DELETE /{scope}/providers/Microsoft.CostManagement/budgets/{budgetName}`: The operation to delete a budget.
- `ViewsListByScope` — `GET /{scope}/providers/Microsoft.CostManagement/views`: Lists all views at the given scope.
- `ViewsGetByScope` — `GET /{scope}/providers/Microsoft.CostManagement/views/{viewName}`: Gets the view for the defined scope by view name.
- `ViewsCreateOrUpdateByScope` — `PUT /{scope}/providers/Microsoft.CostManagement/views/{viewName}`: The operation to create or update a view.
- `ViewsDeleteByScope` — `DELETE /{scope}/providers/Microsoft.CostManagement/views/{viewName}`: The operation to delete a view.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cost-management-costmanagement-2019-04-01-preview-swagger/`.

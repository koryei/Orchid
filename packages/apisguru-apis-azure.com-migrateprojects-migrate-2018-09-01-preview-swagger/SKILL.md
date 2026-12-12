---
name: apisguru-apis-azure-com-migrateprojects-migrate-2018-09-01-3027c
description: Call the Azure Migrate Hub API (version 2018-09-01-preview, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-migrateprojects-migrate-2018-09-01-preview-swagger. Use when a task mentions Azure Migrate Hub or operations such as OperationsList, MigrateProjectsGetMigrateProject, MigrateProjectsPutMigrateProject.
---

# Azure Migrate Hub

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Migrate Hub API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-migrateprojects-migrate-2018-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-migrateprojects-migrate-2018-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (23)

- `OperationsList` — `GET /providers/Microsoft.Migrate/operations`: Get list of operations supported in the API.
- `MigrateProjectsGetMigrateProject` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}`: Method to get a migrate project.
- `MigrateProjectsPutMigrateProject` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}`: Method to create or update a migrate project.
- `MigrateProjectsDeleteMigrateProject` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}`: Delete the migrate project
- `MigrateProjectsPatchMigrateProject` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}`: Update migrate project.
- `DatabaseInstancesEnumerateDatabaseInstances` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/databaseInstances`: Gets a list of database instances in the migrate project.
- `DatabaseInstancesGetDatabaseInstance` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/databaseInstances/{databaseInstanceName}`: Gets a database instance in the migrate project.
- `DatabasesEnumerateDatabases` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/databases`: Gets a list of databases in the migrate project.
- `DatabasesGetDatabase` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/databases/{databaseName}`: Gets a database in the migrate project.
- `MachinesEnumerateMachines` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/machines`: Gets a list of machines in the migrate project.
- `MachinesGetMachine` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/machines/{machineName}`: Gets a machine in the migrate project.
- `EventsEnumerateEvents` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/migrateEvents`: Gets a list of events in the migrate project.
- `EventsGetEvent` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/migrateEvents/{eventName}`: Gets an event in the migrate project.
- `EventsDeleteEvent` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/migrateEvents/{eventName}`: Delete the migrate event
- `MigrateProjectsRefreshMigrateProjectSummary` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/refreshSummary`: Refresh the summary of the migrate project.
- `MigrateProjectsRegisterTool` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/registerTool`: Registers a tool with the migrate project.
- `SolutionsEnumerateSolutions` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/solutions`: Gets the list of solutions in the migrate project.
- `SolutionsGetSolution` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/solutions/{solutionName}`: Gets a solution in the migrate project.
- `SolutionsPutSolution` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/solutions/{solutionName}`: Creates a solution in the migrate project.
- `SolutionsDeleteSolution` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/solutions/{solutionName}`: Delete the solution
- `SolutionsPatchSolution` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/solutions/{solutionName}`: Update solution.
- `SolutionsCleanupSolutionData` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/solutions/{solutionName}/cleanupData`: Cleanup the solution data in the migrate project.
- `SolutionsGetConfig` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}/solutions/{solutionName}/getConfig`: Gets the config for the solution in the migrate project.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-migrateprojects-migrate-2018-09-01-preview-swagger/`.

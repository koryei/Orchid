---
name: apisguru-apis-azure-com-migrateprojects-migrate-2018-09-01-3027c
description: Call the Azure Migrate Hub API (version 2018-09-01-preview, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-migrateprojects-migrate-2018-09-01-preview-swagger. Use when a task mentions Azure Migrate Hub, migrate projects, solutions, discovered machines, databases or database instances.
---

# Azure Migrate Hub

<!-- orchid-docs: polished -->

## When to use this

Use this package when you need to talk to the Azure Migrate Hub REST API and want a typed client or ready-made MCP tools instead of writing HTTP calls by hand.
Azure Migrate Hub is the Azure service that tracks the machines and databases a customer wants to move to Azure, together with the tools and solutions that assess and migrate them.

## Trigger phrases

Reach for it when a request sounds like one of these:

- "Show me migrate project `project01` in resource group `myResourceGroup`" → `migrate_projects_get`.
- "Create, tag or delete a migrate project" → `migrate_projects_put`, `migrate_projects_patch`, `migrate_projects_delete`.
- "Which machines have been discovered in this migrate project?" → `machines_enumerate`.
- "Show the details of machine `vm1`" → `machines_get`.
- "List the databases and database instances the project knows about" → `databases_enumerate`, `database_instances_enumerate`.
- "Show database `mydb` or database instance `myinstance`" → `databases_get`, `database_instances_get`.
- "Which solutions are registered in the project, and what are they doing?" → `solutions_enumerate`, `solutions_get`.
- "Create, update or remove a solution" → `solutions_put`, `solutions_patch`, `solutions_delete`.
- "Register the Server Migration tool with the project" → `migrate_projects_register_tool`.
- "Refresh the project summary for databases" → `migrate_projects_refresh_summary`.
- "Get the configuration of the `smssolution` solution" → `solutions_get_config`.
- "Clean up the data of a solution" → `solutions_cleanup_data`.
- "Any errors reported by the project?" → `events_enumerate`, `events_get`, `events_delete`.
- "Which operations does the Microsoft.Migrate provider expose?" → `operations_list`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-migrateprojects-migrate-2018-09-01-preview-swagger/src/client.ts`. Create it with `new OrchidClient({ accessToken })` or `createClient(...)`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-migrateprojects-migrate-2018-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; `createMcpServer(client)` turns them into a server with `listTools()` and `callTool(name, input)`.
3. Every tool call needs `subscriptionId`, `resourceGroupName` and `migrateProjectName`. Operations on a single resource also need its name: `machineName`, `databaseName`, `databaseInstanceName`, `eventName` or `solutionName`.
4. Base URL: `https://management.azure.com`.
5. Authentication: OAuth 2.0 (`azure_auth`). Pass a bearer token as `accessToken`, or a function that returns a fresh one.
6. Paging: the enumerate tools accept `continuationToken` and `pageSize`; send the token of the previous page to get the next one.

## Operations (23)

- `operations_list` — `GET /providers/Microsoft.Migrate/operations`: lists the operations the Microsoft.Migrate provider supports.
- `migrate_projects_get` — `GET {project}`: gets a migrate project.
- `migrate_projects_put` — `PUT {project}`: creates or updates a migrate project.
- `migrate_projects_patch` — `PATCH {project}`: partially updates a migrate project.
- `migrate_projects_delete` — `DELETE {project}`: deletes a migrate project.
- `database_instances_enumerate` — `GET {project}/databaseInstances`: lists database instances.
- `database_instances_get` — `GET {project}/databaseInstances/{databaseInstanceName}`: gets one database instance.
- `databases_enumerate` — `GET {project}/databases`: lists databases.
- `databases_get` — `GET {project}/databases/{databaseName}`: gets one database.
- `machines_enumerate` — `GET {project}/machines`: lists machines.
- `machines_get` — `GET {project}/machines/{machineName}`: gets one machine.
- `events_enumerate` — `GET {project}/migrateEvents`: lists migrate events.
- `events_get` — `GET {project}/migrateEvents/{eventName}`: gets one migrate event.
- `events_delete` — `DELETE {project}/migrateEvents/{eventName}`: deletes a migrate event.
- `migrate_projects_refresh_summary` — `POST {project}/refreshSummary`: refreshes the project summary.
- `migrate_projects_register_tool` — `POST {project}/registerTool`: registers a tool.
- `solutions_enumerate` — `GET {project}/solutions`: lists solutions.
- `solutions_get` — `GET {project}/solutions/{solutionName}`: gets one solution.
- `solutions_put` — `PUT {project}/solutions/{solutionName}`: creates or updates a solution.
- `solutions_patch` — `PATCH {project}/solutions/{solutionName}`: partially updates a solution.
- `solutions_delete` — `DELETE {project}/solutions/{solutionName}`: deletes a solution.
- `solutions_cleanup_data` — `POST {project}/solutions/{solutionName}/cleanupData`: cleans up solution data.
- `solutions_get_config` — `POST {project}/solutions/{solutionName}/getConfig`: gets the solution config.

`{project}` stands for `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/migrateProjects/{migrateProjectName}`.
`api-version=2018-09-01-preview` is sent with every request.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-migrateprojects-migrate-2018-09-01-preview-swagger/`.

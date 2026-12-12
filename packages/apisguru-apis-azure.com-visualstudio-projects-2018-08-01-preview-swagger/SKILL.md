---
name: apisguru-apis-azure-com-visualstudio-projects-2018-08-01-p-e6f9f
description: Call the Visual Studio Projects Resource Provider Client API (version 2018-08-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-visualstudio-projects-2018-08-01-preview-swagger. Use when a task mentions Visual Studio Projects Resource Provider Client or operations such as ProjectsListByAccountResource, ProjectsGet, ProjectsCreateOrUpdate.
---

# Visual Studio Projects Resource Provider Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Visual Studio Projects Resource Provider Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-visualstudio-projects-2018-08-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-visualstudio-projects-2018-08-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `ProjectsListByAccountResource` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project`: ProjectsListByAccountResource
- `ProjectsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}`: ProjectsGet
- `ProjectsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}`: ProjectsCreateOrUpdate
- `ProjectsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}`: ProjectsUpdate

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-visualstudio-projects-2018-08-01-preview-swagger/`.

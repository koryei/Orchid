---
name: apisguru-apis-azure-com-devspaces-2019-01-01-preview-swagger
description: Call the DevSpacesManagement API (version 2019-01-01-preview, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-devspaces-2019-01-01-preview-swagger. Use when a task mentions DevSpacesManagement or operations such as OperationsList, ControllersList, ControllersListByResourceGroup.
---

# DevSpacesManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DevSpacesManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-devspaces-2019-01-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-devspaces-2019-01-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (9)

- `OperationsList` — `GET /providers/Microsoft.DevSpaces/operations`: Lists operations for the resource provider.
- `ControllersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DevSpaces/controllers`: Lists the Azure Dev Spaces Controllers in a subscription.
- `ControllersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers`: Lists the Azure Dev Spaces Controllers in a resource group.
- `ControllersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}`: Gets an Azure Dev Spaces Controller.
- `ControllersCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}`: Creates an Azure Dev Spaces Controller.
- `ControllersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}`: Deletes an Azure Dev Spaces Controller.
- `ControllersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}`: Updates an Azure Dev Spaces Controller.
- `ControllersListConnectionDetails` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/controllers/{name}/listConnectionDetails`: Lists connection details for an Azure Dev Spaces Controller.
- `ContainerHostMappingsGetContainerHostMapping` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevSpaces/locations/{location}/checkContainerHostMapping`: Returns container host mapping object for a container host resource ID if an associated controller…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-devspaces-2019-01-01-preview-swagger/`.
